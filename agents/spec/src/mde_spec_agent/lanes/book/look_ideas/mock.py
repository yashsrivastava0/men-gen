"""The answer without a model: ideas that only repeat what the lines say, each from another line."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.character.lines import pick_of, rows_of
from mde_spec_agent.lanes.book.character.schema import QUESTIONS
from mde_spec_agent.lanes.book.look_ideas.schema import IdeaRow, LookIdeasIn, LookIdeasOut

_LINES = {
    "world": ("LOOK.style", "LOOK.thought", "LOOK.pictures", "world", "risk"),
    "moment": ("LOOK.main_screen", "LOOK.must_work_for", "pace", "who_and_where", "how_often"),
}
_NEAR = ("inside", "read_differently", "bolder")


def _said(given: LookIdeasIn, where: str) -> tuple[str, str]:
    """Name and sentence of a line about the look, or of an answer about the character."""
    if where in QUESTIONS:
        start = next(
            (x for x in given.character.splitlines() if x.startswith(QUESTIONS[where])), ""
        )
        text = start.removeprefix(QUESTIONS[where]).partition(" It pulls towards: ")[0].strip()
        return _name(text), text
    row = next((r for r in rows_of(given.chosen) if r.id == where or r.id.startswith(f"{where}.")), None)  # fmt: skip
    if row is None:
        return "", ""
    pick = pick_of([row], row.id)
    if where in ("LOOK.style", "LOOK.main_screen"):
        return (pick.name, pick.description or pick.name) if pick.given else ("", "")
    return _name(row.text), row.text


def _name(text: str) -> str:
    return " ".join(re.split(r"[,.;:]", text)[0].split()[:6])


def handle(given: LookIdeasIn) -> LookIdeasOut:
    old = f"{given.rejected}\n{given.kept}"
    found: dict[str, str] = {}
    for where in _LINES[given.start]:
        name, text = _said(given, where)
        if name and f"“{name}”" not in old:
            found.setdefault(name, text)
    for n in range(given.want):  # nothing said: a number is honest, an invented name is not
        found.setdefault(f"Idea {given.start} {n + 1}", f"Nothing is said that leads here: {given.start}, number {n + 1}")  # fmt: skip
    out: list[IdeaRow] = []
    for n, (name, text) in enumerate(list(found.items())[: given.want]):
        near = "inside" if given.rule else _NEAR[n % 3]
        out.append(IdeaRow(grows_from=text, name=name, idea=text, shows_in=name, elsewhere="", colours="as the person chose them", letters="", nearness=near))  # type: ignore[arg-type]  # fmt: skip
    return LookIdeasOut(special=list(found.values())[: given.want], ideas=out)
