"""Steps 4, 5, 7 and 8 (section 4): anchors, waves, deepening, family check."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun, book_step
from mde_spec_agent.lanes.book.screen_critic import first_look, second_look
from mde_spec_agent.lanes.book.screen_family import check_families
from mde_spec_agent.lanes.book.screen_keep import Keep
from mde_spec_agent.lanes.book.screen_layout_write import layouts, layouts_of_wave
from mde_spec_agent.lanes.book.screen_write import (
    AGAIN,
    DEEPER,
    FIRST,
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

FRESH = (2, 3)  # the checks of a sheet that do not depend on the steps beside this one


def anchors_of(run: BookRun) -> list[str]:
    """One screen for each family, the biggest family first: the one of the finished book before this one, else the main
    screen with most package lines."""
    old = run.previous.briefs if run.previous and Keep(run).finished else []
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
    again = {
        s: [*found.get(s, []), *w.open(w.book.work(s))] for s in screens if careful or w.thin(s)
    }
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
    found = {s: [*holes.get(s, []), *w.open(w.book.work(s))] for s in todo}
    critic = await first_look(w, screens, found)
    questions = {s: [*critic.get(s, []), *found[s]] for s in todo}
    orders = with_questions(portions(run, screens), questions)
    for n, wave in enumerate(chunks(orders, run.limits.wave_orders), 1):
        await w.works(wave, round=DEEPER, wave=f"deepening {n}", questions=questions)
    for s in (s for o in orders for s in o):
        w.book.work(s).written = 2
    await _places(w, todo, DEEPER)
    left = await second_look(w, critic)
    for s in (s for s in todo if critic.get(s)):
        works = w.book.work(s)
        works.still_open = [*w.open(works), *left.get(s, [])]
        run.note("critic", f"before {len(critic[s])}, after {len(left.get(s, []))}", [s])
        for q in left.get(s, []):
            run.flag("critic", s, f"Still open after the second writing: {q}", f"screen_works:{s}")


async def _places(
    w: Writer, screens: Sequence[str], round: int, checks: Sequence[int] = STRUCTURE
) -> None:
    """What the free half still lacks: places for new parts, holes between zones, layouts that are too alike."""
    found = w.holes("screen_layouts", checks, screens)
    small = {x.id: x.model_copy(deep=True) for s in screens for x in w.book.looks_of(s).layouts if x.mend}  # fmt: skip
    for x in small.values():  # what the judge would mend in a layout it kept
        found.setdefault(x.id[:7], []).append(f"{x.id} “{x.name}” stays as it is. Mend only this: {x.mend}")  # fmt: skip
    orders = with_questions(portions(w.run, w.written()), found)
    if orders:
        await layouts(w, orders, round=round, wave=f"layouts, round {round}", questions=found)
        for s in screens:
            for x in w.book.looks_of(s).layouts:
                x.mend = x.mend if x == small.get(x.id) else ""  # written again: mended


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


async def repair_works(run: BookRun, findings: list[Finding]) -> None:
    """The rows a check found wrong are written again; what comes new gets its place in the layouts."""
    w = Writer(run)
    asked = {s: q for s, q in _asked(findings).items() if s in w.written()}
    orders = with_questions(portions(run, w.written()), asked)
    if not orders:
        return
    await w.works(orders, round=REPAIR, wave="repair", questions=asked)
    await _places(w, list(asked), PLACES, checks=(10,))


async def repair_layouts(run: BookRun, findings: list[Finding]) -> None:
    w = Writer(run)
    asked = {s: q for s, q in _asked(findings).items() if s in w.written()}
    orders = with_questions(portions(run, w.written()), asked)
    if orders:
        await layouts(w, orders, round=REPAIR, wave="repair of layouts", questions=asked)


REPAIRS: dict[str, Any] = {"screen_works": repair_works, "screen_layouts": repair_layouts}
