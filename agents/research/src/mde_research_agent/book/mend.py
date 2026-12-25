"""Single lines of finished sheets are put right: the model names the words, code changes them.

A sheet that says one thing wrong does not have to be written again: a whole new writing costs eight times as much, and every
one of its hundred lines could turn out differently. So the model answers with changes only (``calls/book/mend.py``), and a
change counts only if its words really stand in that line and the sheet keeps every rule it kept before.
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterable, Mapping
from typing import Any, TypeVar

from pydantic import ValidationError

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import sheet_problems
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_input import about_app, find_row
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.calls.book.mend import SPEC, ChangeRec, MendIn, MendSheet
from mde_research_agent.domain.book import Sheet
from mde_research_agent.domain.book_lines import lines_of

S = TypeVar("S", bound=Sheet)
_SPACES = re.compile(" {2,}")
_BETWEEN = "; "
"""How ``sheet_text`` prints the entries of a list in a line."""
NO_WORDS = frozenset({"mark", "rests_on", "id", "app", "state", "kind", "language", "screen"})
"""Fields of a line that hold no sentence: a change of words never touches them."""


async def mend(
    ctx: BookContext,
    ev: Evidence,
    known: Known,
    sheets: Mapping[str, Sheet],
    wrong: Mapping[str, list[str]],
) -> dict[str, Sheet]:
    """The sheets with the changes that could be made. A sheet nothing was changed on comes back as it was."""
    rows = [_row(ctx, ev, sheets[i], wrong[i]) for i in sheets if wrong.get(i)]
    about = about_app(ctx)
    groups = _groups(rows)
    results = await ctx.ask.all(
        ctx.ask.ask(
            SPEC,
            MendIn(about=about, sheets=group),
            orders=[s.id for s in group],
            takes=f"{sum(len(s.wrong) for s in group)} things to put right",
        )
        for group in groups
    )
    out = dict(sheets)
    for group, result in zip(groups, results, strict=True):
        there = {s.id for s in group}
        for change in _in_order(result.output.changes):
            i = change.line.strip().partition(".")[0]
            if i not in there:
                _told(ctx, change, "no such sheet in this call", i)
                continue
            new, why = apply(known, out[i], change)
            out[i] = new
            _told(ctx, change, why, i)
    return out


def _row(ctx: BookContext, ev: Evidence, sheet: Sheet, wrong: list[str]) -> MendSheet:
    order = ctx.work.order(sheet.id)
    named = {w.partition(": ")[0] for w in wrong}
    behind = {k for a, line in lines_of(sheet, sheet.id) if a in named for k in line.rests_on}
    return MendSheet(
        id=sheet.id,
        name=sheet.name,
        kind=order.kind if order else "",
        says="\n".join(x for x in (order.text, order.named) if x) if order else "",
        sheet=sheet_text(sheet),
        wrong=wrong,
        finds=[find_row(ev, n.find) for n in ev.finds if n.find.id in behind],
    )


def _groups(rows: Iterable[MendSheet]) -> list[list[MendSheet]]:
    """Several sheets share a call as far as they fit; one that is longer than that stands alone."""
    out: list[list[MendSheet]] = []
    room = 0
    for row in rows:
        size = len(MendIn(about="", sheets=[row]).text)
        if not out or size > room:
            out.append([])
            room = writing().mend_chars
        out[-1].append(row)
        room -= size
    return out


def _in_order(changes: Iterable[ChangeRec]) -> list[ChangeRec]:
    """New words first, then the lines that go, from the last one up: so every address still means the same line."""
    rows = list(changes)
    # two notes about one line bring its end twice: the second one would hit the line that moved up into its place
    gone = list({c.line.strip(): c for c in rows if _goes(c)}.values())
    return [c for c in rows if not _goes(c)] + sorted(gone, key=_place, reverse=True)


def _goes(change: ChangeRec) -> bool:
    return not change.old.strip() and not change.new.strip()


def _place(change: ChangeRec) -> list[tuple[int, str]]:
    return [(int(p), "") if p.isdigit() else (0, p) for p in change.line.strip().split(".")]


def _told(ctx: BookContext, change: ChangeRec, why: str, sheet: str) -> None:
    said = f"{change.line}: “{change.old}” -> “{change.new}”"
    ctx.trace.note(
        "not changed" if why else "changed", f"{why}; {said}" if why else said, orders=[sheet]
    )


# ------------------------------------------------------------------------------------------------------- one change
def apply(known: Known, sheet: S, change: ChangeRec) -> tuple[S, str]:
    """``(sheet, why not)``: the sheet with one change made, or as it was with the reason."""
    data = sheet.model_dump(mode="json")
    parts = [p for p in change.line.strip().split(".") if p][1:]
    if parts == ["left_open"] and "left_open" in data:
        if not change.new.strip():
            return sheet, "an open question without words"
        data["left_open"].append(
            {
                "text": change.new.strip(),
                "mark": change.mark or "advice",
                "rests_on": ids(change.rests_on) or [sheet.id],
            }
        )
    else:
        above, line = _find(data, parts)
        if line is None:
            return sheet, "there is no such line"
        if why := _changed(above, line, change):
            return sheet, why
    try:
        new = type(sheet).model_validate(data)
    except ValidationError:
        return sheet, "it would leave the line without something it needs"
    worse = _rules(known, new) - _rules(known, sheet)
    return (sheet, f"it would break a rule: {', '.join(sorted(worse))}") if worse else (new, "")


def _find(data: Any, parts: list[str]) -> tuple[Any, dict[str, Any] | None]:
    """``(what holds the line, the line)`` in the plain form of a sheet."""
    above, node = None, data
    for part in parts:
        above = node
        if isinstance(node, list):
            if not part.isdigit() or not 1 <= int(part) <= len(node):
                return None, None
            node = node[int(part) - 1]
        elif isinstance(node, dict) and part in node:
            node = node[part]
        else:
            return None, None
    return above, node if isinstance(node, dict) and "rests_on" in node else None


def _changed(above: Any, line: dict[str, Any], change: ChangeRec) -> str:
    """Make the change in place; the reason when it cannot be made."""
    old, new = change.old.strip(), change.new.strip()
    if _goes(change) and not change.rests_on and not change.mark:
        if not isinstance(above, list):
            return "a sheet cannot be without this line"
        above.remove(line)
        return ""
    if old:  # a space at the edge of the words belongs to them: "day" -> "day when" must not become "daywhen"
        ways = [(change.old, change.new), (old, new)]
        if not any(_replace(line, rx, w[1]) for w in ways for rx in _patterns(w[0])):
            return "these words do not stand in this line"
    elif new:
        line["text"] = new
    if numbers := ids(change.rests_on):
        line["rests_on"] = numbers
    if change.mark:
        line["mark"] = change.mark
        if change.mark == "usual":  # what everybody does rests on nothing
            line["rests_on"] = []
    return ""


def _patterns(words: str) -> list[re.Pattern[str]]:
    """The words as whole words first: "4 " must not hit "24 ". Then inside a word too, but never inside a number."""
    exact = re.escape(words)
    edges = [r"(?<!\w)" if words[:1].isalnum() else "", r"(?!\w)" if words[-1:].isalnum() else ""]
    digits = [r"(?<!\d)" if words[:1].isdigit() else "", r"(?!\d)" if words[-1:].isdigit() else ""]
    return [re.compile(a + exact + b) for a, b in (edges, digits)]


def _replace(node: Any, old: re.Pattern[str], new: str) -> bool:
    """Exchange the words everywhere in a line: in its text, the words on its button, its zones and touches."""
    hit = False
    if isinstance(node, list) and node and all(isinstance(x, str) for x in node):
        whole = _BETWEEN.join(
            node
        )  # printed like this, so the words may go over the border of two entries
        if old.search(whole) and not any(old.search(x) for x in node):
            node[:] = [
                x.strip() for x in old.sub(lambda _: new, whole).split(_BETWEEN) if x.strip()
            ]
            return True
    for key, value in list(node.items() if isinstance(node, dict) else enumerate(node)):
        if key in NO_WORDS:
            continue
        if isinstance(value, str) and old.search(value):
            node[key] = _SPACES.sub(" ", old.sub(lambda _: new, value)).strip()
            hit = True
        elif isinstance(value, (dict, list)):
            hit = _replace(value, old, new) or hit
    return hit


def _rules(known: Known, sheet: Sheet) -> Counter[str]:
    return Counter(p.rule for p in sheet_problems(known, sheet))
