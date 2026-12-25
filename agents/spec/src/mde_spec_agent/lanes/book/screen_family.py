"""Step 8: the screens of one kind side by side. Code takes over single texts only: a change that touches a figure, a
placeholder, a name, a rule or the user's own words is left out and written into the trail."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterator, Sequence
from typing import Any

from pydantic import BaseModel

from mde_spec_agent.lanes.book.engine import side_by_side
from mde_spec_agent.lanes.book.family_check.schema import FamilyCheckIn
from mde_spec_agent.lanes.book.family_check.spec import CALL as FAMILY
from mde_spec_agent.lanes.book.screen_write import Writer
from mde_spec_agent.lanes.book.sorting import families
from mde_spec_core.book.depth import anchors
from mde_spec_core.book.screens import ScreenWorks

SHEET = ("job", "first_question")
TEXTS = {
    "parts": ("says", "missing", "longest"),
    "inputs": ("limits", "when_wrong", "kept"),
    "actions": ("label", "second_press", "locked", "danger", "says", "no_internet", "answer_lost"),
    "moments": ("happens", "says", "can_do"),
    "for_everybody": ("text",),
}
FAILURE = ("kept", "says", "next")
_FIXED = re.compile(r"\{\w+\}|\d+|\b[A-Z]{2,4}-\d+\b|\b[a-z]+[A-Z]\w*|\b\w+_\w+\b")


def _rows(works: ScreenWorks) -> Iterator[tuple[str, str, Any]]:
    """``(number, field, record)`` of every text that may change."""
    for name in SHEET:
        yield works.id, name, works
    for table, names in TEXTS.items():
        for rec in getattr(works, table):
            for name in names:
                yield rec.id, name, rec
            for f in getattr(rec, "failures", []):
                for name in FAILURE:
                    yield f.id, name, f


def side_by_side_text(works: Sequence[ScreenWorks]) -> str:
    out: list[str] = []
    for w in works:
        out += [f"{n} | {name} | {text}" for n, name, rec in _rows(w) if (text := " ".join(getattr(rec, name).split()))]  # fmt: skip
    return "\n".join(out)


def refusal(w: Writer, rec: BaseModel, field: str, new: str) -> str:
    """Why this change is not taken; "" when it only changes words."""
    old = getattr(rec, field)
    if not new or new == old:
        return "nothing new"
    if getattr(rec, "origin", "") == "said":
        return "the user said it so"
    if Counter(_FIXED.findall(new)) != Counter(_FIXED.findall(old)):
        return "a figure, a placeholder or a name would change"
    if field in ("label", "says"):
        behind = {x.case.casefold() for x in w.book.lines if x.id in getattr(rec, "from_lines", [])}
        if old.casefold() in behind:
            return "the approved package words it so"
    if len(new) > 3 * len(old) + 40:
        return "it says more than the old text"
    return ""


def _take(works: ScreenWorks, w: Writer, rec: Any, field: str, new: str) -> None:
    """The new text, also where the same words stand in the layouts and the tests of the screen."""
    old = getattr(rec, field)
    setattr(rec, field, new)
    if field not in ("label", "says"):
        return
    for look in (x for x in w.book.screen_looks if x.id == works.id):
        for p in (p for x in look.layouts for z in x.zones for p in z.parts):
            p.content = new if p.content == old else p.content
    works.reader_order = [new if x == old else x for x in works.reader_order]
    for t in works.tests:
        for name in ("given", "when", "then"):
            setattr(t, name, getattr(t, name).replace(f"“{old}”", f"“{new}”"))


async def check_family(w: Writer, name: str, screens: Sequence[str], first: str) -> None:
    def make(batch: list[str]) -> FamilyCheckIn:
        shown = list(dict.fromkeys([first, *batch]))  # the anchor sets the level in every part
        return FamilyCheckIn(
            family=f"{name}: {', '.join(shown)}",
            screens=shown,
            side_by_side=side_by_side_text([w.book.work(s) for s in shown]),
        )

    pairs = await w.run.ask_all(FAMILY, list(screens), make, size=len(screens))
    for _, got in pairs:
        made: list[str] = []
        for r in got.output.changes:
            screen, number, field = r.number.strip().split(".")[0], r.number.strip(), r.field.strip()  # fmt: skip
            if screen not in screens or w.keep.settled(screen):
                continue
            works = w.book.work(screen)
            rec = next((x for n, f, x in _rows(works) if (n, f) == (number, field)), None)
            new = " ".join(r.text.split())
            no = refusal(w, rec, field, new) if rec is not None else "there is no such text"
            if no or rec is None:
                w.run.note("family", f"{number} {field} stays: {no}", [screen])
                continue
            _take(works, w, rec, field, new)
            made.append(number)
        if made:
            w.run.made(got, dict.fromkeys(made))


async def check_families(w: Writer) -> None:
    written, level = set(w.written()), anchors(w.book)
    work: list[Any] = []
    for name, briefs in families(w.run.screens()).items():
        screens = [b.id for b in briefs if b.id in written]
        if len(screens) < 2 or all(w.keep.settled(s) for s in screens):
            continue
        work.append(check_family(w, name, screens, level.get(name, screens[0])))
    await side_by_side(work)
