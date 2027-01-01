"""The zero-cost estimate of a run that writes a build book: calls per step from the package, tokens from
``data/estimate.yaml`` (section ``book``; every number there is a judgement until it is measured), prices from the writer
profile. Same shape as ``views.preview.preview``, so the price check before a live run sees every call of the lane."""

from __future__ import annotations

from collections.abc import Collection, Mapping
from typing import Any

from mde_compass_intake.book_package import Package
from mde_spec_agent.lanes.book.builder_check.spec import CALL as BUILDER_CHECK
from mde_spec_agent.lanes.book.character.spec import CALL as CHARACTER
from mde_spec_agent.lanes.book.family_check.spec import CALL as FAMILY_CHECK
from mde_spec_agent.lanes.book.judge.spec import CALL as JUDGE
from mde_spec_agent.lanes.book.look.spec import CALL as LOOK
from mde_spec_agent.lanes.book.look_ideas.spec import CALL as LOOK_IDEAS
from mde_spec_agent.lanes.book.loosen.spec import CALL as LOOSEN
from mde_spec_agent.lanes.book.messages.spec import CALL as MESSAGES
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.paths.spec import CALL as PATHS
from mde_spec_agent.lanes.book.patterns.spec import CALL as PATTERNS
from mde_spec_agent.lanes.book.pretend_data.spec import CALL as PRETEND_DATA
from mde_spec_agent.lanes.book.screen_layouts.spec import CALL as SCREEN_LAYOUTS
from mde_spec_agent.lanes.book.screen_works.spec import CALL as SCREEN_WORKS
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_agent.lanes.book.settle_join.spec import CALL as SETTLE_JOIN
from mde_spec_agent.lanes.book.sorting import main_screen
from mde_spec_agent.lanes.book.things.spec import CALL as THINGS
from mde_spec_agent.lanes.book.user_page.spec import CALL as USER_PAGE
from mde_spec_agent.lanes.book.ways.spec import CALL as WAYS
from mde_spec_agent.lanes.book.words.spec import CALL as WORDS
from mde_spec_agent.spend.worst_case import Prices, price_key, worst_case_micros
from mde_spec_core.book import limits
from mde_spec_core.profiles import ConsumerProfile
from mde_spec_core.verify_port import load_book_verifier

from ._data import estimate_table
from .estimate import prices_from_profile
from .names import usd_text

PROFILES = {"small": "compact", "medium": "standard", "large": "deep"}
_VERIFIER = load_book_verifier()  # agent 4: counted only when it is installed
VERIFY_READS = ("verify_same", "verify_clash", "verify_thin", "verify_enrich")
# the call behind each kind of the estimate: its route says which price it has
KIND_CALLS = {
    "loosen": LOOSEN,
    "settle": SETTLE,
    "settle_join": SETTLE_JOIN,
    "things": THINGS,
    "ways": WAYS,
    "operations": OPERATIONS,
    "name_requests": OPERATIONS,
    "shared_repaired": OPERATIONS,
    "character": CHARACTER,
    "look_ideas": LOOK_IDEAS,
    "look": LOOK,
    "looks_again": LOOK,
    "patterns": PATTERNS,
    "judge": JUDGE,
    "screen_works": SCREEN_WORKS,
    "works_again": SCREEN_WORKS,
    "works_deepened": SCREEN_WORKS,
    "works_repaired": SCREEN_WORKS,
    "reasks": SCREEN_WORKS,
    "screen_layouts": SCREEN_LAYOUTS,
    "layouts_again": SCREEN_LAYOUTS,
    "layouts_repaired": SCREEN_LAYOUTS,
    "builder_check": BUILDER_CHECK,
    "family_check": FAMILY_CHECK,
    "paths": PATHS,
    "messages": MESSAGES,
    "words": WORDS,
    "pretend_data": PRETEND_DATA,
    "user_page": USER_PAGE,
    "works_verified": SCREEN_WORKS,
    "layouts_verified": SCREEN_LAYOUTS,
    **{f"verify_{c.spec.id.rsplit('.', 1)[-1]}": c for c in (_VERIFIER.calls if _VERIFIER else ())},
}


def _up(a: int, b: int) -> int:
    return -(-a // max(1, b))


def _share(n: int, percent: int) -> int:
    return _up(n * percent, 100)


def book_calls(
    package: Package, *, screens: int | None = None, only: Collection[str] = ()
) -> dict[str, int]:
    """How many calls each kind makes. ``screens`` asks "what if it had so many", with the same share of main ones;
    ``only`` counts the sheets of these screens alone (the backbone and the looks are still those of the whole app)."""
    t, lim = estimate_table()["book"], limits()
    p = lim.portions
    have = len(package.screens)
    n = have if screens is None else screens
    main = sum(1 for s in package.screens if main_screen(package, s)[0])
    main = main if screens is None or not have else _up(main * n, have)
    scale = 1.0 if screens is None or not have else n / have

    def part(count: int, size: int) -> int:
        return _up(round(count * scale), size)

    whole = n
    if only:
        n = len(only)
        main = sum(1 for s in package.screens if s.id in only and main_screen(package, s)[0])
    orders = _up(main, p.main_screens) + _up(max(0, n - main), p.ordinary_screens)
    things = len(package.things)
    settle = part(len(package.features), p.settle_features)
    backbone = {
        "loosen": _up(whole, p.loosen_screens),
        "settle": settle,
        "settle_join": int(settle > 1),
        "things": part(things, p.things),
        "ways": 1,
        # a call for the app as a whole; more screens than one area holds are split into more
        "operations": part(things, p.operations_things) + _up(whole, lim.area_screens_max) - 1,
    }
    looks = {
        "character": 1,
        "look_ideas": 2,
        "look": lim.looks.looks,
        "looks_again": lim.looks.looks,
        "patterns": 1,
    }
    side = {
        "paths": part(len(package.paths), p.paths),
        "messages": 1,
        "words": _up(n * t["texts_per_screen"], p.words),
        "pretend_data": part(things, p.pretend_things),
    }
    calls = {**backbone, **looks, **_sheets(orders, main, n), **side, "user_page": 1}
    calls.update(_verify(orders, n))
    # looks: the ideas, the looks, the looks once more
    calls["judge"] += 3
    return _with_repairs(calls)


def _sheets(orders: int, main: int, n: int) -> dict[str, int]:
    """The calls that write and check the sheets of ``n`` screens, ``main`` of them main ones, in so many orders."""
    t, p = estimate_table()["book"], limits().portions
    waves = _up(orders, limits().wave_orders)
    anchors = min(n, max(t["families_min"], _share(n, t["families_percent"])))
    # layouts and touches of the anchors first, then of the other main screens
    judged = 2 + _up(max(0, main - 1), t["judge_screens"])
    return {
        # the names asked for: twice by the anchors, once a wave, after the deepening and after the repair
        "name_requests": 4 + waves,
        "screen_works": orders,
        "works_again": _share(orders, t["works_again_percent"]),
        "works_deepened": _share(orders, t["works_deepened_percent"]),
        "works_repaired": _share(orders, t["works_repaired_percent"]),
        "screen_layouts": orders,
        "layouts_again": _share(orders, t["layouts_again_percent"]),
        "layouts_repaired": _share(orders, t["layouts_repaired_percent"]),
        "judge": judged + _share(judged, t["judge_again_percent"]),
        # asked once, and once more whether the questions are answered now
        "builder_check": 2 * _up(n, p.critic_screens),
        "family_check": anchors,
    }


def _verify(orders: int, n: int) -> dict[str, int]:
    """Agent 4: what it reads across the ``n`` screens, and the writings it sends back."""
    if _VERIFIER is None or not n:
        return {}
    t = estimate_table()["book"]
    return {
        "verify_same": _up(n, t["verify_screens_per_same"]),
        "verify_clash": _up(n, t["verify_screens_per_clash"]),
        "verify_thin": _up(n, t["verify_screens_per_read"]),
        "verify_enrich": 1,
        "works_verified": _share(orders, t["verify_works_percent"]),
        "layouts_verified": _share(orders, t["verify_layouts_percent"]),
    }


_SHARED = ("things", "ways", "operations", "patterns", "paths", "messages", "words", "pretend_data")


def _with_repairs(calls: dict[str, int]) -> dict[str, int]:
    t = estimate_table()
    shared = sum(calls.get(k, 0) for k in _SHARED)
    calls["shared_repaired"] = _share(shared, t["book"]["shared_repaired_percent"])
    calls["reasks"] = _share(sum(calls.values()), t["reasks_share_percent"])
    return calls


def change_calls(package: Package, screens: Collection[str], *, looks: bool = False) -> dict[str, int]:  # fmt: skip
    """The calls a change can make again: what is shared by all screens, and the sheets of the screens it is about. The
    saved answers bring back the rest. An order is written again as a whole, so every such screen may cost one."""
    all_of = book_calls(package)
    main = sum(1 for s in package.screens if s.id in screens and main_screen(package, s)[0])
    orders = min(len(screens), all_of["screen_works"])
    sheets = _sheets(orders, main, len(screens)) if screens else {}
    shared = ("things", "ways", "operations", "paths", "messages", "pretend_data", "user_page")
    texts = max(1, len(screens)) * estimate_table()["book"]["texts_per_screen"]
    calls = {
        "settle": min(2, all_of["settle"]),
        "settle_join": all_of["settle_join"],
        **{k: all_of[k] for k in shared},
        "words": _up(texts, limits().portions.words),
        **{k: min(v, all_of[k]) for k, v in sheets.items()},
    }
    if screens:  # agent 4 reads the whole book again, and writes back only what the change reached
        calls.update({k: all_of[k] for k in VERIFY_READS if k in all_of})
        back = _verify(orders, len(screens))
        calls.update({k: n for k, n in back.items() if k.endswith("_verified")})
    if looks:
        again = ("character", "look_ideas", "look", "looks_again", "patterns")
        calls.update({k: all_of[k] for k in again})
        calls["judge"] = calls.get("judge", 0) + 3
    return _with_repairs(calls)


def _tokens(kind: str) -> tuple[int, int]:
    table = estimate_table()["book"]
    row = table[table[kind].get("like", kind)]
    return int(row["in"]), int(row["out"])


def price(
    calls: Mapping[str, int],
    writer: ConsumerProfile,
    by_route: Mapping[str, Prices] | None = None,
) -> dict[str, Any]:
    """What so many calls cost and how long they take: ``low`` as expected, ``high`` with more read and twice written.
    Each kind is priced at its call's route (``by_route``); without that, at the writer profile's price."""
    t = estimate_table()
    worst, tm = t["worst_case"], t["book_time"]
    default = prices_from_profile(writer)
    calls = {k: n for k, n in calls.items() if n > 0}
    low = high = total_in = total_out = 0
    for kind, n in calls.items():
        tin, tout = _tokens(kind)
        total_in, total_out = total_in + n * tin, total_out + n * tout
        call = KIND_CALLS.get(kind)
        prices = (by_route or {}).get(price_key(call.spec.id, call.spec.route)) if call else None
        prices = prices or default
        if prices is None:
            continue
        lo = worst_case_micros(tin, tout, prices)
        hi = worst_case_micros(
            _share(tin, worst["input_factor_percent"]),
            _share(tout, worst["max_output_factor_percent"]),
            prices,
        )
        low, high = low + n * lo, high + n * max(lo, hi)
    n_calls = sum(calls.values())

    def minutes(seconds: int, width: int) -> int:
        return _up(_up(n_calls, width) * seconds + tm["serial_tail_seconds"], 60)

    return {
        "low_micros": int(low),
        "high_micros": int(high),
        "minutes_low": minutes(tm["call_seconds_low"], tm["workers_cap_low"]),
        "minutes_high": minutes(tm["call_seconds_high"], 3),
        "priced": default is not None or bool(by_route),
        "calls_by_step": calls,
        "total_calls": n_calls,
        "tokens_in": total_in,
        "tokens_out": total_out,
    }


def book_estimate(
    package: Package,
    writer: ConsumerProfile,
    *,
    screens: int | None = None,
    only: Collection[str] = (),
    by_route: Mapping[str, Prices] | None = None,
) -> dict[str, Any]:
    return price(book_calls(package, screens=screens, only=only), writer, by_route)


def _shown(est: Mapping[str, Any]) -> dict[str, Any]:
    keys = ("low_micros", "high_micros", "minutes_low", "minutes_high", "priced")
    return {k: est[k] for k in keys}


def book_preview(
    package: Package,
    writer: ConsumerProfile,
    remaining_micros: int | None,
    *,
    only: Collection[str] = (),
    by_route: Mapping[str, Prices] | None = None,
) -> dict[str, Any]:
    est = book_estimate(package, writer, only=only, by_route=by_route)
    n = len(only) or len(package.screens)
    band = package.size_band or "small"
    out: dict[str, Any] = {
        "book": True,
        "profile": {
            "id": PROFILES.get(band, "standard"),
            "label": f"{band.capitalize()} app",
            "why": f"The package has {len(package.features)} features and {n} screens.",
        },
        "inventory_count": n,
        "phases": [{"name": "First version", "screens": n, "note": "everything you approved"}],
        "estimate": _shown(est),
        "calls_by_step": est["calls_by_step"],
        "release_screens": n,
        "consent_required": False,
        "consents": [],
        "thin_input": False,
        "refused": remaining_micros is not None and est["high_micros"] > remaining_micros,
    }
    if out["refused"]:
        out["refusal_message"] = (
            f"This run could cost up to {usd_text(est['high_micros'], up=True)}, but only "
            f"{usd_text(max(0, remaining_micros or 0))} is left of the money cap. "
            "Choose a smaller app, or run it offline, which costs nothing."
        )
    return out


def change_preview(
    package: Package,
    writer: ConsumerProfile,
    remaining_micros: int,
    named: Collection[str],
    reached: Collection[str],
    *,
    looks: bool = False,
    by_route: Mapping[str, Prices] | None = None,
) -> dict[str, Any]:
    """The same for a change of a book that waits for the yes: only what it can write again is counted. ``named`` are the
    screens it is about, ``reached`` also those that show a thing it is about. The low end is the named ones; the high
    end the dearer of two bad cases: the named ones at worst, or every screen it can reach as expected. Both at once is
    next to a whole run and would refuse changes that cost a quarter of it."""
    few = price(change_calls(package, named, looks=looks), writer, by_route)
    many = price(change_calls(package, reached, looks=looks), writer, by_route)
    est = {
        **many,
        "low_micros": few["low_micros"],
        "high_micros": max(few["high_micros"], many["low_micros"]),
        "minutes_low": few["minutes_low"],
    }
    out: dict[str, Any] = {
        "screens": sorted(reached),
        "estimate": _shown(est),
        "calls_by_step": est["calls_by_step"],
        "refused": est["high_micros"] > remaining_micros,
    }
    if out["refused"]:
        out["refusal_message"] = (
            f"This change could cost up to {usd_text(est['high_micros'], up=True)}, but only "
            f"{usd_text(remaining_micros)} is left for this run. Nothing was changed: the book still waits for your yes."
        )
        out["refusal_fix"] = "Change less at once, or approve the book as it is."
    return out
