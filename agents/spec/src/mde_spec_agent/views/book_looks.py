"""The page of the second yes (``GET /api/runs/{id}/views/looks``), from the records: three looks with the drawn main
screen, what will be built, offers, open points with ready answers, what differs, and the holes in plain words."""

from __future__ import annotations

import re
from typing import Any

from mde_spec_agent.views.book_holes import holes
from mde_spec_core.book import Book, limits
from mde_spec_core.book.alike import screen_of_the_choice
from mde_spec_core.book.drawing import draw_layout
from mde_spec_core.book.print_looks import chosen_number, drawing_name, look_of
from mde_spec_core.book.screens import Layout

DRAWING = re.compile(r"^(SCR-\d+)\.([A-Z])\.svg$")
_NUMBER = re.compile(r"^DEC-\d+: ")  # the page is for a person
_ID = re.compile(r"\b(SCR-\d+)(?:\.[\w.]+)?")


def names_of_screens(book: Book) -> dict[str, str]:
    return {b.id: b.name for b in book.briefs}


def plain_text(book: Book, text: str) -> str:
    """Screen numbers as screen names, for a person."""
    names = names_of_screens(book)
    return _ID.sub(lambda m: f"“{names[m[1]]}”" if m[1] in names else m[0], text)


def main_screen(book: Book) -> str:
    """The screen the looks are shown on: the drawn main screen the person's choice speaks about."""
    drawn = [s.id for s in book.screen_looks if s.layouts]
    main = [b.id for b in book.briefs if b.main and b.id in drawn]
    return screen_of_the_choice(book, main or drawn)


def recommended_layout(layouts: list[Layout]) -> Layout | None:
    return next((x for x in layouts if x.recommended), layouts[0] if layouts else None)


def looks_view(book: Book, run_id: str) -> dict[str, Any]:
    screen = main_screen(book)
    layout = None
    if screen:
        layout = recommended_layout(book.looks_of(screen).layouts)
    looks = []
    for i, look in enumerate(sorted(book.looks, key=lambda x: x.number)):
        sentence = book.page.looks[i] if i < len(book.page.looks) else ""
        looks.append(
            {
                "number": look.number,
                "name": look.name,
                "idea": look.idea,
                "recommended": look.recommended,
                "relation": look.relation,
                "sentence": sentence.removeprefix(f"{look.name}: ") or look.idea,
                "colours": [
                    {"role": c.role, "light": c.light, "dark": c.dark, "yours": c.said}
                    for c in look.colours
                ],
                "typefaces": [
                    {
                        "name": pair.name,
                        "families": list(dict.fromkeys(u.family for u in pair.uses)),
                    }
                    for pair in look.fonts
                ],
                "spoilers": [
                    {"would_spoil": s.would_spoil, "better": s.better} for s in look.spoilers
                ],
                "drawing": f"/api/runs/{run_id}/drawings/{drawing_name(screen, layout)}?look={look.number}"
                if layout
                else "",
            }
        )
    top = limits().page
    points = sorted(
        (p for p in book.open_points if not p.answer), key=lambda p: (not p.expensive, p.id)
    )[: top.points_max]
    names = names_of_screens(book)
    built = book.page.will_be_built or [b.name for b in book.briefs if book.in_scope(b.id)]
    differs = [_NUMBER.sub("", x) for x in book.page.differs] or [
        f"{d.question} {d.decision}" for d in book.decisions if d.show
    ]
    return {
        "main_screen": {"id": screen, "name": names.get(screen, "")},
        "looks": looks,
        "recommended_look": next(
            (x.number for x in book.looks if x.recommended), chosen_number(book)
        ),
        "chosen_look": book.meta.chosen_look,
        "look_chosen_by": book.meta.look_chosen_by,
        "in_short": book.page.in_short,
        "will_be_built": built,
        "offers": [
            {
                "id": o.id,
                "title": o.title,
                "what": o.what,
                "why": o.why,
                "costs": o.costs,
                "taken": o.taken,
            }
            for o in book.offers[: top.offers_max]
        ],
        "open_points": [
            {
                "id": p.id,
                "question": p.question,
                "options": [{"text": x.text, "changes": x.changes} for x in p.options],
                "stand_in": p.stand_in,
                "expensive": p.expensive,
                "answer": p.answer,
            }
            for p in points
        ],
        "answered": [
            {"id": p.id, "question": p.question, "answer": p.answer}
            for p in book.open_points
            if p.answer
        ],
        "differs": [plain_text(book, x) for x in differs],
        "holes": holes(book, lambda text: plain_text(book, text)),
        "research_note": book.page.research_note,
        "label": book.meta.label,
        "partial": list(book.meta.only),
    }


def second_read(book: Book, state: dict[str, Any]) -> list[str]:
    """What agent 4 found, changed and left (``verify-state.json``), in plain words. Empty: nobody read the book."""
    if not state:
        return []
    names = names_of_screens(book)
    found = [x for x in state.get("found", []) if x["source"] != "checklist"]
    changed = [str(names.get(s, s)) for s in state.get("rewrote", [])]
    added = state.get("added", [])
    kept = [*state.get("held", []), *state.get("refused", [])]
    left = [d for d in state.get("open", []) if d.get("severity") == "warning"]
    out = [f"Every screen was read a second time: {len(found) + len(added)} things to mend or add, {len(changed)} screens changed."]  # fmt: skip
    out += [f"Changed: {', '.join(changed)}."] if changed else []
    out += [f"Your choice was put back: {plain_text(book, x)}" for x in kept]
    out += [plain_text(book, f"{a['screen']}: {a['text']}") for a in added]
    out += [plain_text(book, f"Left open, {d['node']}: {d['reason']}")[:300] for d in left]
    out += [f"Not checked: {x}." for x in state.get("not_checked", [])]
    return out


def drawing(book: Book, name: str, look: int = 0, dark: bool = False) -> str:
    """The drawing of one layout in one look. ``KeyError`` when the book has no such layout or look."""
    m = DRAWING.match(name)
    if not m:
        raise KeyError(name)
    screen, letter = m[1], m[2]
    layout = next((x for x in book.looks_of(screen).layouts if x.id.endswith(f".{letter}")), None)
    if layout is None:
        raise KeyError(name)
    chosen = look_of(book, look or chosen_number(book))
    if look and chosen is None:
        raise KeyError(f"look {look}")
    return draw_layout(book, screen, layout, chosen, dark=dark)
