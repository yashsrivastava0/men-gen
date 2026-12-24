"""The answer without a model: two or three plain, complete layouts of what the sheet holds (a list, one large thing, one
sentence). Every part, input and button has a place; the content is the sheet's own words."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from mde_spec_agent.lanes.book.screen_layouts.schema import (
    ClosedRow,
    LayoutRow,
    MomentRow,
    MotionRow,
    PlaceRow,
    ScreenLayoutsIn,
    ScreenLayoutsOut,
    ScreenRow,
    ZoneRow,
)

_WANTED = {
    "button": ("button", "action"),
    "input": ("field", "input", "form", "entry"),
    "part": ("row", "line", "item", "text", "card", "title"),
}
_PLAIN = {"button": "Button", "input": "InputField", "part": "TextLine"}


@dataclass(frozen=True)
class Piece:
    number: str
    sort: str  # part, input, button
    words: str


def pieces_of(blocks: Sequence[str]) -> dict[str, list[Piece]]:
    """``SCR-003.total | part | the total | says “Total”`` for each screen, in the order of importance."""
    out: dict[str, list[Piece]] = {}
    for raw in "\n".join(blocks).splitlines():
        bits = [b.strip() for b in raw.split(" | ")]
        if len(bits) < 3 or bits[1] not in _WANTED:
            continue
        says = next((b[6:-1] for b in bits[3:] if b.startswith("says “")), "")
        out.setdefault(bits[0].partition(".")[0], []).append(Piece(bits[0], bits[1], says or bits[2]))  # fmt: skip
    return out


def handle(given: ScreenLayoutsIn) -> ScreenLayoutsOut:
    out = ScreenLayoutsOut()
    if given.asked:  # the second writing: nothing better without a model
        out.closed = [ClosedRow(question=q, how="not answered without a model") for q in given.asked]  # fmt: skip
        return out
    known = [x.partition(":") for x in given.components.splitlines() if ":" in x]

    def component(sort: str) -> str:
        named = (n for w in _WANTED[sort] for n, _, _ in known if w in n.lower())
        fits = (n for w in _WANTED[sort] for n, _, job in known if w in job.lower())
        return next(named, "") or next(fits, _PLAIN[sort])

    pieces = pieces_of(given.pieces)
    for screen, count in zip(given.screens, given.counts or [2] * len(given.screens), strict=False):
        own = pieces.get(screen, [])
        first = own[0].words if own else ""
        chief = next((p for p in own if p.sort == "button"), None)
        out.screens.append(ScreenRow(screen=screen, came_for=first))
        for letter, make in list(zip("ABC", (_list, _focus, _sentence), strict=True))[: max(2, count)]:  # fmt: skip
            row, zones = make(own)
            out.layouts.append(LayoutRow(screen=screen, layout=letter, recommended=letter == "A", **row))  # fmt: skip
            at = 0
            for name, end, stays, inside, role in zones:
                out.zones.append(ZoneRow(screen=screen, layout=letter, name=name, from_percent=at, to_percent=end, stays=stays))  # fmt: skip
                at = end
                for p in inside:
                    touched = p.sort != "part"
                    out.places.append(
                        PlaceRow(
                            screen=screen,
                            layout=letter,
                            zone=name,
                            piece=p.number,
                            component=component(p.sort),
                            place="one below the other",
                            width_percent=90,
                            height_points=max(48, given.touch) if touched else 0,
                            text_role="label" if touched else role,
                            colour_role="main" if p is chief else "text",
                            content=p.words,
                        )
                    )
            out.moments.append(MomentRow(screen=screen, layout=letter, moment="failed", looks="the words stand directly above the main button until the next touch"))  # fmt: skip
            out.motions.append(MotionRow(screen=screen, layout=letter, what="nothing moves by itself", why="nothing distracts", without_motion="the same"))  # fmt: skip
    return out


# a zone: name, where it ends, whether it stays, what is in it, the letters of its parts
Zone = tuple[str, int, bool, list[Piece], str]
_SAME: dict[str, Any] = {
    "takes_from": [],
    "not_taken": "",
    "bar": "the way back at the head; the main places at the foot if this is one of them",
    "thumb": "the main button",
    "opens": "like every other screen",
    "small_phone": "the middle scrolls, nothing gets lost",
    "large_text": "each thing takes a line of its own",
    "only_a_phone": "",
}


def _sorted(own: list[Piece]) -> tuple[list[Piece], list[Piece], list[Piece]]:
    buttons = [p for p in own if p.sort == "button"]
    return [p for p in own if p.sort != "button"], buttons[:1], buttons[1:]


def _list(own: list[Piece]) -> tuple[dict[str, Any], list[Zone]]:
    shown, main, others = _sorted(own)
    row = {
        "name": "One below the other",
        "idea": "Everything can be read from top to bottom, in the order of its importance.",
        "leads": "the list of everything that is there",
        "grouping": "flat, line below line",
        "action_place": "fixed at the foot",
        "open_or_folded": "all of it visible at once",
        "good_when": "one wants to check everything in order",
        "weak_when": "only one thing matters: then B",
        "remembered_for": "nothing is hidden",
        **_SAME,
    }
    if not main:
        return row, [("list", 100, False, shown, "body")]
    return row, [("list", 82, False, [*shown, *others], "body"), ("foot", 100, True, main, "label")]


def _focus(own: list[Piece]) -> tuple[dict[str, Any], list[Zone]]:
    shown, main, others = _sorted(own)
    row = {
        "name": "One large thing",
        "idea": "The most important thing fills the first view; the rest waits below it.",
        "leads": "the most important thing alone, very large",
        "grouping": "two blocks, the second one much smaller",
        "action_place": "directly under the large thing",
        "open_or_folded": "the second block opens on a touch",
        "good_when": "one comes for a single answer",
        "weak_when": "several things matter alike: then A",
        "remembered_for": "the answer is there before one has read anything",
        **_SAME,
    }
    return row, [
        ("first", 45, False, shown[:1], "display"),
        ("act", 62, False, main, "label"),
        ("rest", 100, False, [*shown[1:], *others], "body"),
    ]


def _sentence(own: list[Piece]) -> tuple[dict[str, Any], list[Zone]]:
    shown, main, others = _sorted(own)
    row = {
        "name": "One sentence",
        "idea": "The screen speaks: what is there stands in one running text.",
        "leads": "a sentence in large letters",
        "grouping": "running text",
        "action_place": "at the end of the text",
        "open_or_folded": "single values open where they stand in the text",
        "good_when": "there is little to show and it is read calmly",
        "weak_when": "there are many things: then A",
        "remembered_for": "it talks like a person",
        **_SAME,
    }
    return row, [("text", 70, False, shown, "display"), ("after", 100, True, [*main, *others], "label")]  # fmt: skip
