"""Steps 4, 5, 7 and 8 (section 4): anchors, waves, deepening, family check."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun, book_step
from mde_spec_agent.lanes.book.screen_critic import first_look, second_look
from mde_spec_agent.lanes.book.screen_family import check_families
from mde_spec_agent.lanes.book.screen_keep import Keep, find
from mde_spec_agent.lanes.book.screen_layout_write import (
    layouts,
    layouts_of_wave,
    mended,
    mends,
    standing,
)
from mde_spec_agent.lanes.book.screen_write import (
    AGAIN,
    DEEPER,
    FIRST,
    LAST,
    PLACES,
    REPAIR,
    Orders,
    Writer,
    portions,
    with_questions,
)
from mde_spec_agent.lanes.book.sorting import chunks, families
from mde_spec_core.book import Finding
from mde_spec_core.book.checks import STRUCTURE

STILL = "Still open after the second writing: "
FRESH = (2, 3)  # the checks of a sheet that do not depend on the steps beside this one


def anchors_of(run: BookRun) -> list[str]:
    """One screen for each family, the biggest family first: the one of the finished book before this one, else the main
    screen with most package lines."""
    old = run.final.briefs if run.final and Keep(run).finished else []
    before = {b.family or b.kind or "other": b.id for b in old if b.wave == 0}
    out: list[str] = []
    for name, briefs in families(run.screens()).items():
        best = min(briefs, key=lambda b: (not b.main, -len(b.lines), b.id)).id
        out.append(before[name] if before.get(name) in {b.id for b in briefs} else best)
    return out


async def _wave(w: Writer, orders: Orders, name: str, *, careful: bool) -> None:
    """Sheets, their names, layouts. ``careful`` (the anchors): what is open is asked at once, because the others learn from
    these; elsewhere only a sheet that is much thinner than its anchor comes back at once."""
    await w.works(orders, round=FIRST, wave=name)
    screens = [s for o in orders for s in o if not w.keep.settled(s)]
    found = w.holes("screen_works", STRUCTURE if careful else FRESH, screens)
    again = {s: w.all_open(s, found.get(s, [])) for s in screens if careful or w.thin(s)}
    for s in (s for s in screens if not careful and again.get(s)):
        w.run.note("thin", "clearly fewer answers than its anchor: written once more", [s])
    if any(again.values()):
        await w.works(with_questions(orders, again), round=AGAIN, wave=f"{name}, again", questions=again)  # fmt: skip
    await layouts_of_wave(w, orders, wave=name, careful=careful)


@book_step("book_anchors")
async def anchors_step(run: BookRun) -> None:
    """One finished, checked screen per family, the biggest families first; the first one alone, the others learn from it."""
    anchors = anchors_of(run)
    rest = [b.id for b in run.screens() if b.id not in anchors]
    for b in run.book.briefs:
        b.wave = 0
    for n, wave in enumerate(chunks(portions(run, rest), run.limits.wave_orders), 1):
        for s in (s for o in wave for s in o):
            run.book.brief(s).wave = n
    if not anchors:
        return
    w = Writer(run)
    waves = [anchors[:1], *chunks(anchors[1:], run.limits.wave_orders)]
    for n, wave in enumerate(waves, 1):
        await _wave(w, [[s] for s in wave], f"anchors {n}", careful=True)


@book_step("book_screens")
async def screens_step(run: BookRun) -> None:
    """All other screens in waves, with finished ones as examples."""
    w = Writer(run)
    rest = [b.id for b in run.screens() if b.wave > 0]
    for n, wave in enumerate(chunks(portions(run, rest), run.limits.wave_orders), 1):
        await _wave(w, wave, f"wave {n}", careful=False)


@book_step("book_deepen")
async def deepen_step(run: BookRun) -> None:
    """The critic, then the second writing."""
    w = Writer(run)
    screens = w.written()
    if not screens or run.limits.deepen.rounds < 1:
        return
    todo = [s for s in screens if not w.keep.settled(s)]
    holes = w.holes("screen_works", STRUCTURE, todo)
    found = {s: w.all_open(s, holes.get(s, [])) for s in todo}
    critic = await first_look(w, screens, found)
    questions = {s: [*critic.get(s, []), *found[s]] for s in todo}
    orders = with_questions(portions(run, screens), questions)
    for n, wave in enumerate(chunks(orders, run.limits.wave_orders), 1):
        await w.works(wave, round=DEEPER, wave=f"deepening {n}", questions=questions)
    for s in (s for o in orders for s in o):
        w.book.work(s).written = 2
    await _places(w, todo, DEEPER)
    left, against = await second_look(w, critic)
    for s in (s for s in todo if critic.get(s)):
        works = w.book.work(s)
        works.still_open = [*w.open(works), *left.get(s, []), *against.get(s, [])]
        two = f", sheets against each other {len(against[s])}" if against.get(s) else ""
        run.note(CRITIC, f"before {len(critic[s])}, after {len(left.get(s, []))}{two}", [s])
        for q in (*left.get(s, []), *against.get(s, [])):
            run.flag(CRITIC, s, STILL + q, f"screen_works:{s}")


async def _places(
    w: Writer, screens: Sequence[str], round: int, checks: Sequence[int] = STRUCTURE
) -> None:
    """What the free half still lacks: places for new parts, holes between zones, layouts that are too alike."""
    found = w.holes("screen_layouts", checks, screens)
    for s, rows in mends(w, screens).items():
        found.setdefault(s, []).extend(rows)
    before = standing(w, screens)
    orders = with_questions(portions(w.run, w.written()), found)
    if orders:
        await layouts(w, orders, round=round, wave=f"layouts, round {round}", questions=found)
        mended(w, before)


@book_step("book_family")
async def family_step(run: BookRun) -> None:
    """The same behaviour and the same words inside a family."""
    w = Writer(run)
    await check_families(w)
    w.keep.sweep()


def _asked(findings: Sequence[Finding]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for f in findings:
        out.setdefault(f.order.partition(":")[2], []).append(f"{f.where}: {f.what} {f.fix}".strip())
    return out


CRITIC = "critic"  # the code of a flag that holds a question of the critic


def told_by_others(run: BookRun) -> list[Finding]:
    """What no check of a book can see, for the last writing of a sheet: a decision that another writer made for this
    screen too, and what the critic still misses after the second writing."""
    written = {w.id for w in run.book.works}
    keep = Keep(run)
    old = {d.id for d in keep.before.decisions} if keep.finished else set()
    out: list[Finding] = []
    for d in run.book.decisions:
        for s in d.holds_on if d.decided_in == "screens" and d.id not in old else ():
            if s in written and keep.untouched(
                s
            ):  # a change does not write it again: it is said there
                run.flag("decided_elsewhere", s, f"{d.id}, decided with {d.about[0]}, is not yet followed here.")  # fmt: skip
            elif s in written:
                said = f"{d.id} was decided with {d.about[0]} and holds on this screen too: “{d.decision}”"
                fix = "Bring every row of this sheet in line with it; if it is in line already, say in closed where."  # fmt: skip
                out.append(Finding(check=7, where=s, what=said, fix=fix, order=f"screen_works:{s}"))
    left = {f.text.removeprefix(STILL): f.where for f in run.book.flags if f.code == CRITIC}
    for text, s in left.items():
        if s in written and not keep.untouched(s):
            where, _, what = text.partition(": ")
            out.append(Finding(check=7, where=where, what=what, fix="", order=_to_mend(run, where, s)))  # fmt: skip
    return out


def _head(where: str) -> str:
    """The record a question is about: ``order_change`` of ``order_change.kept``; a line about every screen is its own."""
    return where if where.startswith("EVW.") else where.partition(".")[0]


def _to_mend(run: BookRun, where: str, screen: str) -> str:
    """Who writes the thing the critic calls wrong: a row of the name book goes to the call that made it, a decision to
    the sheet it was made with, everything else to the sheet itself."""
    head = _head(where)
    if head.startswith("EVW.") or any(head in (s.id, s.name) for s in run.book.shared):
        return f"ways:{head}"
    if any(head in (o.id, o.name) for o in run.book.operations):
        return f"operations:{head}"
    route = next((r.id for r in run.book.routes if r.name and r.name == head), "")
    if route:
        return f"ways:{route}"
    d = find(run.book.decisions, head)
    if d is not None and d.decided_in == "screens" and d.about and find(run.book.works, d.about[0]):
        return f"screen_works:{d.about[0]}"
    return f"screen_works:{screen}"


def in_name_book(run: BookRun, findings: Sequence[Finding]) -> dict[str, str]:
    """The rows of the name book that these findings are about, as they stand."""
    heads = {_head(f.where) for f in findings if f.order.startswith(("ways:", "operations:"))}  # fmt: skip
    rows = [*run.book.shared, *run.book.operations, *run.book.everywhere]
    out = {n: x.model_dump_json() for x in rows for n in (x.id, getattr(x, "name", "")) if n in heads}  # fmt: skip
    # the number of a route is that of its screen, and most questions are about the sheet of a screen
    return {r.name: r.model_dump_json() for r in run.book.routes if r.name in heads} | out


def mended_names(run: BookRun, before: dict[str, str]) -> None:
    """A question of the critic about the name book is open no more once its row was written anew."""
    now = in_name_book(run, [Finding(check=7, where=n, what="", order="ways:") for n in before])
    changed = {n for n, text in before.items() if now.get(n) != text}
    texts = [f.text.removeprefix(STILL) for f in run.book.flags if f.code == CRITIC]
    _closed(run, [t for t in texts if _head(t.partition(": ")[0]) in changed])


def _closed(run: BookRun, texts: Sequence[str]) -> None:
    """A question of the critic that the last writing closed is open no more; the note says that nobody looked again."""
    done = [f for f in run.book.flags if f.code == CRITIC and f.text.removeprefix(STILL) in texts]
    for s in dict.fromkeys(f.where for f in done):
        mine = [f for f in done if f.where == s]
        if mine:
            run.book.flags = [f for f in run.book.flags if f not in mine]
            works = run.book.work(s)
            works.still_open = [q for q in works.still_open if q not in texts]
            run.note(CRITIC, f"{len(mine)} closed in the last writing, not looked at again", [s])


async def repair_works(run: BookRun, findings: list[Finding], round: int = REPAIR) -> None:
    """The rows a check found wrong are written again; what comes new gets its place in the layouts."""
    w = Writer(run)
    asked = {s: q for s, q in _asked(findings).items() if s in w.written()}
    orders = with_questions(portions(run, w.written()), asked)
    if not orders:
        return
    before = {d.id: d.decision for d in run.book.decisions}
    closed = await w.works(orders, round=round, wave="repair", questions=asked)
    _closed(run, [t for texts in closed.values() for t in texts])
    for d in run.book.decisions:  # there is no writing after this one: what is not compared is said
        for s in d.holds_on if before.get(d.id) != d.decision else ():
            if s in w.written():
                run.flag("decided_elsewhere", s, f"{d.id}, decided with {d.about[0]} in the last writing, was not compared with this sheet.")  # fmt: skip
    await _places(w, list(asked), LAST if round == LAST else PLACES, checks=(10,))


async def repair_layouts(run: BookRun, findings: list[Finding]) -> None:
    w = Writer(run)
    asked = {s: q for s, q in _asked(findings).items() if s in w.written()}
    orders = with_questions(portions(run, w.written()), asked)
    if orders:
        await layouts(w, orders, round=REPAIR, wave="repair of layouts", questions=asked)


REPAIRS: dict[str, Any] = {"screen_works": repair_works, "screen_layouts": repair_layouts}
