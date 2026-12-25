"""The zero-cost estimate of a run that writes a build book: calls per step from the package, tokens from
``data/estimate.yaml`` (section ``book``; every number there is a judgement until it is measured), prices from the writer
profile. Same shape as ``views.preview.preview``, so the price check before a live run sees every call of the lane."""

from __future__ import annotations

from collections.abc import Collection
from typing import Any

from mde_compass_intake.package import Package
from mde_spec_agent.lanes.book.sorting import main_screen
from mde_spec_agent.spend.worst_case import worst_case_micros
from mde_spec_core.book import limits
from mde_spec_core.profiles import ConsumerProfile

from ._data import estimate_table
from .estimate import prices_from_profile
from .names import usd_text

PROFILES = {"small": "compact", "medium": "standard", "large": "deep"}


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
    ordinary = max(0, n - main)
    screen_calls = _up(main, p.main_screens) + _up(ordinary, p.ordinary_screens)
    families = max(1, _share(n, t["families_percent"]))
    things = len(package.things)
    ideas = 2
    return {
        "loosen": _up(whole, p.loosen_screens),
        "settle": part(len(package.features), p.settle_features),
        "settle_join": 1,
        "things": part(things, p.things),
        "ways": 1,
        "operations": part(things, p.operations_things),
        "name_requests": t["waves"],
        "character": 1,
        "look_ideas": ideas,
        "look": lim.looks.looks,
        "patterns": 1,
        "judge": 2 + main,
        "screen_works": screen_calls,
        "screen_layouts": screen_calls + _share(main, t["layouts_again_percent"]),
        "second_writing": _share(screen_calls, t["second_writing_percent"]),
        "builder_check": _up(n, p.critic_screens),
        "family_check": families,
        "paths": part(len(package.paths), p.paths),
        "messages": 1,
        "words": _up(n * t["texts_per_screen"], p.words),
        "pretend_data": part(things, p.pretend_things),
        "user_page": 1,
    }


def book_estimate(
    package: Package,
    writer: ConsumerProfile,
    *,
    screens: int | None = None,
    only: Collection[str] = (),
) -> dict[str, Any]:
    t = estimate_table()
    worst, tokens, tm = t["worst_case"], t["book"], t["time"]
    prices = prices_from_profile(writer)
    calls = {k: n for k, n in book_calls(package, screens=screens, only=only).items() if n > 0}
    low = high = total_in = total_out = 0
    for kind, n in calls.items():
        tin, tout = int(tokens[kind]["in"]), int(tokens[kind]["out"])
        total_in, total_out = total_in + n * tin, total_out + n * tout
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
        "priced": prices is not None,
        "calls_by_step": calls,
        "total_calls": n_calls,
        "tokens_in": total_in,
        "tokens_out": total_out,
    }


def book_preview(
    package: Package,
    writer: ConsumerProfile,
    remaining_micros: int | None,
    *,
    only: Collection[str] = (),
) -> dict[str, Any]:
    est = book_estimate(package, writer, only=only)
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
        "estimate": {
            k: est[k]
            for k in ("low_micros", "high_micros", "minutes_low", "minutes_high", "priced")
        },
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
