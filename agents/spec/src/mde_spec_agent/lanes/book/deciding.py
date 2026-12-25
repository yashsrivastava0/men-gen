"""Decisions: who made one, which number it has, and what of it stays.

Every part of the work numbers its decisions in a range of its own (DEC-701 ...: what the user took), so that a number does not depend on which step was
faster, and a question about the same things keeps the number it had in the earlier book."""

from __future__ import annotations

from collections.abc import Callable, Sequence

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book.works import Decision

FIRST = {"settle": 1, "ways": 401, "paths": 501, "messages": 601, "screens": 801}
BEFORE_SCREENS = ("settle", "ways", "user")  # what a writer of a screen is told
Same = Callable[[Decision, Decision], bool]


def about_the_same(a: Decision, b: Decision) -> bool:
    return a.question == b.question and a.about == b.about


def earlier(run: BookRun, part: str) -> list[Decision]:
    """What this part decided in the earlier book. Books made before the parts were written down count for every part."""
    rows = run.final.decisions if run.final else []
    return [d for d in rows if d.decided_in in (part, "")]


def decided(run: BookRun, part: str) -> list[Decision]:
    return [d for d in run.book.decisions if d.decided_in == part]


def decide(run: BookRun, part: str, new: Sequence[Decision], *, same: Same = about_the_same, instead: bool = False) -> list[str]:  # fmt: skip
    """These decisions of one part go into the book; ``instead``: in the place of all that this part has there. One that
    asks the same as one that stands takes its place and its number. The numbers, in the order of ``new``."""
    book = run.book
    mine = [] if instead else decided(run, part)
    others = [d for d in book.decisions if d.decided_in != part]
    before = [d for d in earlier(run, part) if d.id not in {x.id for x in (*mine, *new)}]
    used = {d.id for d in (*book.decisions, *new, *(run.final.decisions if run.final else []))}
    for d in new:
        d.decided_in = part
        if d.id:
            continue
        if old := next((x for x in mine if same(x, d)), None):
            d.id = old.id
        elif old := next((x for x in before if same(x, d)), None):
            before.remove(old)
            d.id = old.id
        else:
            d.id = next(
                f"DEC-{n:03d}" for n in range(FIRST[part], 10_000) if f"DEC-{n:03d}" not in used
            )
        used.add(d.id)
        mine = [x for x in mine if x.id != d.id] + [d]
    rows = {d.id: d for d in (*others, *mine, *new)}
    book.decisions = sorted(rows.values(), key=lambda d: (int(d.id[4:]), d.id))
    return [d.id for d in new]


def bring_back(run: BookRun, part: str, about: str) -> None:
    """What this part had decided about a record that stays as it was."""
    have = {d.id for d in run.book.decisions}
    asked = {(d.question, *d.about) for d in run.book.decisions}
    rows = [d for d in earlier(run, part) if about in d.about and d.id not in have]
    rows = [d.model_copy(deep=True) for d in rows if (d.question, *d.about) not in asked]
    old = [d for d in rows if not d.decided_in and d.kind not in ("gap", "cannot_work")]
    decide(run, part, [d for d in rows if d not in old])
