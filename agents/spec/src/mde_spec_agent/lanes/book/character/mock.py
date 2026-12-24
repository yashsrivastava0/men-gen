"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.character.lines import (
    Row,
    palette_of,
    pick_of,
    rows_of,
    smallest_points,
    typed,
)
from mde_spec_agent.lanes.book.character.schema import (
    QUESTIONS,
    AnswerRow,
    CharacterIn,
    CharacterOut,
    HoldRow,
    WishRow,
)

_NOT = re.compile(r"(no|not|never|without)\b", re.I)
# the lines that speak most about a question, the first one that exists
_WHERE = {
    "pace": ("NICHE.situation", "LOOK.shape"),
    "carrier": ("LOOK.pictures", "LOOK.main_screen", "APP.sentence"),
    "how_often": ("APP.measure", "NICHE.follows", "NICHE.situation"),
    "risk": ("NICHE.wrong_today", "APP.problem", "APP.money"),
    "who_and_where": ("NICHE.who", "LOOK.must_work_for", "APP.sentence"),
    "world": ("LOOK.thought", "APP.place", "APP.sentence"),
}


def _first(rows: list[Row], starts: tuple[str, ...]) -> Row | None:
    return next((r for s in starts for r in rows if r.id == s or r.id.startswith(f"{s}.")), None)


def _bare(row: Row) -> str:
    """Without what was not chosen: that belongs to nobody any more."""
    return re.sub(r"\s*\((?:wish|rule)\).*$", "", row.text)


def _wish(row: Row) -> WishRow:
    return WishRow(line=row.id, asks=_bare(row), binds=row.mark == "said" or "(rule)" in row.text)


def handle(given: CharacterIn) -> CharacterOut:
    look, about = rows_of(given.look), rows_of(given.about)
    answers = []
    for question in QUESTIONS:
        row = _first([*look, *about], _WHERE[question])
        said = _bare(row) if row else "The package does not say it."
        why = "" if row else "nothing in the package answers this question"
        answers.append(AnswerRow(question=question, answer=said, pulls_towards=f"What serves this: {said}" if row else "Nothing special.", from_lines=[row.id] if row else [], origin="" if row else "decided", reason=why))  # type: ignore[arg-type]  # fmt: skip
    colours, palette = pick_of(look, "LOOK.colours"), palette_of(look)
    refused = _NOT.match(colours.description)
    hold = [
        HoldRow(text=_bare(r), from_lines=[r.id], colour_role="", colour="")
        for r in look
        if r.id not in ("LOOK.colours", "LOOK.palette", "LOOK.shape")
        and not r.id.startswith("LOOK.must_not")
        and (r.mark == "said" or "(rule)" in r.text)
    ]
    if (typed(colours) and not refused) or colours.strength == "rule":
        named = palette.get("main", "")
        hold.insert(0, HoldRow(text=f"{colours.name}: {colours.description}", from_lines=["LOOK.colours"], colour_role="main" if named else "", colour=named))  # fmt: skip
    not_so = [r.text for r in look if r.id.startswith("LOOK.must_not")]
    sentence = _first(about, ("APP.sentence",))
    return CharacterOut(
        answers=answers,
        world=[t for t in dict.fromkeys(x.strip() for x in given.things.split(",")) if t],
        wishes=[_wish(r) for r in look],
        must_hold=hold,
        must_not=[*([colours.description] if refused else []), *not_so],
        smallest_text_points=smallest_points(f"{given.rules}\n{given.look}"),
        in_short=sentence.text if sentence else "",
        not_needed=[],
    )
