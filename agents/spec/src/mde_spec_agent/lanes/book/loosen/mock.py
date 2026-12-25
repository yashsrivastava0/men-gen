"""The answer without a model: each line stays whole as a fact, nothing is split and nothing is lost."""

from __future__ import annotations

from mde_spec_agent.lanes.book.backbone_text import given_lines
from mde_spec_agent.lanes.book.loosen.schema import FactRow, KindRow, LoosenIn, LoosenOut, Topic

TOPICS: dict[str, Topic] = {
    "purpose": "job",
    "shows": "shows",
    "action": "action",
    "special": "moment",
}
_ORDER = ("job", "shows", "action", "moment", "rule")


def handle(given: LoosenIn) -> LoosenOut:
    facts: list[FactRow] = []
    for part in ("\n" + given.screens).split("\n== ")[1:]:
        screen = part.split(" ", 1)[0]
        rows = [
            FactRow(
                screen=screen,
                topic=TOPICS.get(x.kind, "rule"),
                text=x.whole,
                from_lines=[x.id, *x.words],
            )
            for x in given_lines(part)
            if x.record == screen or x.id.startswith("OFF-")
        ]
        facts += sorted(rows, key=lambda r: _ORDER.index(r.topic))
    kinds = [
        KindRow(screen=s, kind=_kind(f), because="read off the lines without a model")
        for s, f in _by_screen(facts).items()
    ]
    return LoosenOut(kinds=kinds, facts=facts)


def _by_screen(facts: list[FactRow]) -> dict[str, list[FactRow]]:
    out: dict[str, list[FactRow]] = {}
    for f in facts:
        out.setdefault(f.screen, []).append(f)
    return out


def _kind(facts: list[FactRow]) -> str:
    """Only what the lines show without understanding them: something to type is a form, "each" is a list."""
    text = " ".join(f.text.lower() for f in facts if f.topic == "shows")
    if any(w in text for w in ("field", "to type", "types ")):
        return "form"
    return "list" if any(w in text for w in ("each ", "every ", "all ")) else "detail"
