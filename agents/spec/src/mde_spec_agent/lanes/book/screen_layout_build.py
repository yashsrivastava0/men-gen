"""Flat rows into layouts and touches. What is only bookkeeping (a gap of a few percent, a role that does not exist) is
repaired here; everything else is found by check 10 and written once more."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.screen_layouts.schema import LayoutRow, SameRow, ScreenLayoutsOut
from mde_spec_core.book.looks import COLOUR_ROLES, TEXT_ROLES
from mde_spec_core.book.screens import (
    Layout,
    LayoutMoment,
    Motion,
    Placed,
    ScreenLooks,
    Touch,
    Zone,
)

SMALL_GAP = 3  # percent: a slip of the pen, no hole
_PLAIN = ("name", "idea", "recommended", "not_taken", "leads", "grouping", "action_place", "open_or_folded", "bar", "thumb", "opens", "small_phone", "large_text", "good_when", "weak_when", "remembered_for", "only_a_phone")  # fmt: skip


_IN_BRACKETS = re.compile(r"\[([^\[\]]+)\]")
_SCREEN = re.compile(r"SCR-\d+")


def _role(text: str, known: Sequence[str]) -> str:
    name = text.strip().lower().replace(" ", "_").replace("-", "_")
    return name if name in known else ""


def _percent(n: int) -> int:
    return max(0, min(100, n))


def _named(content: str, names: Mapping[str, str]) -> str:
    """The name of a screen is known: “[name of SCR-010]” and “[My orders]” both read My orders."""

    def name(m: re.Match[str]) -> str:
        number = _SCREEN.search(m[1])
        return names.get(number[0], m[0]) if number else m[1] if m[1] in names.values() else m[0]

    return _IN_BRACKETS.sub(name, content)


def _placed(row: Any, names: Mapping[str, str]) -> Placed:
    return Placed(
        part=row.piece.strip(),
        component=row.component.strip(),
        place=row.place,
        width_percent=_percent(row.width_percent),
        height_points=max(0, row.height_points),
        text_role=_role(row.text_role, TEXT_ROLES),
        colour_role=_role(row.colour_role, COLOUR_ROLES),
        content=_named(row.content, names),
        touch=row.touch,
        drawn_as=row.drawn_as,
        only_when=row.only_when.strip(),
    )


def _zones(rows: Sequence[Any]) -> list[Zone]:
    """In the order of the screen, last what lies below the first view; a slip of a few percent is closed."""
    every = [
        Zone(
            name=r.name,
            from_percent=_percent(r.from_percent),
            to_percent=_percent(r.to_percent),
            stays=r.stays,
        )
        for r in sorted(rows, key=lambda r: (r.from_percent, r.to_percent))
    ]
    out, below = [z for z in every if not z.below], [z for z in every if z.below]
    for z in below:
        z.to_percent, z.stays = 100, False
    at = 0
    for z in out:
        if 0 < abs(z.from_percent - at) <= SMALL_GAP:
            z.from_percent = at
        at = z.to_percent
    if out and 0 < 100 - out[-1].to_percent <= SMALL_GAP:
        out[-1].to_percent = 100
    return [*out, *below]


OF_COURSE = "As a matter of course, in every layout:"  # a touch that is useful but nothing special


def _put_places(layout: Layout, rows: Sequence[tuple[Zone, Placed]]) -> None:
    """Single places into a layout that stands. A piece that is placed again leaves all its old places and comes back
    where the rows say, in a zone it was in at its old position; what only looks is known by what it is and where, and a
    row of it without a width takes it away."""

    def key(p: Placed) -> tuple[str, ...]:
        return (p.part,) if p.part else ("", p.component, p.place)

    given = {key(p) for _, p in rows}
    new: dict[tuple[str, tuple[str, ...]], list[Placed]] = {}
    for zone, p in rows:
        new.setdefault((zone.name, key(p)), []).append(p)
    for zone in layout.zones:
        parts: list[Placed] = []
        for p in zone.parts:
            here = (zone.name, key(p))
            if here in new:
                parts += [n for n in new.pop(here) if n.part or n.width_percent]
            elif key(p) not in given or not p.part:
                parts.append(p)
        zone.parts = parts
    for (name, _), late in new.items():
        zone = next(z for z in layout.zones if z.name == name)
        zone.parts.extend(n for n in late if n.part or n.width_percent)


def _put_lines(lines: Sequence[str], rows: Sequence[SameRow]) -> list[str]:
    """Single lines of what is the same in all layouts: replaced, taken away (no text), or new at the end."""
    out = list(lines)
    for r in rows:
        first = " ".join(r.instead_of.split()).casefold()
        at = next((n for n, x in enumerate(out) if first and " ".join(x.split()).casefold().startswith(first)), None)  # fmt: skip
        if at is not None:
            out[at] = r.text.strip()
        else:
            out.append(r.text.strip())
    return list(dict.fromkeys(x for x in out if x))


def _fields(run: BookRun, row: LayoutRow) -> dict[str, Any]:
    known = [y for y in row.takes_from if run.research.source_of(y)]
    return {**{f: getattr(row, f) for f in _PLAIN}, "takes_from": known}


def build_looks(run: BookRun, screen: str, out: ScreenLayoutsOut, base: ScreenLooks | None = None) -> ScreenLooks:  # fmt: skip
    """The free half of one screen. With ``base`` (a second writing): a layout that comes with zones replaces the one with
    its letter, single places go into the zones that stand, the rest stays byte for byte."""
    looks = base.model_copy(deep=True) if base else ScreenLooks(id=screen)
    for r in out.screens:
        if r.screen == screen and r.came_for.strip():
            looks.came_for = r.came_for.strip()
    by_letter = {x.id.rpartition(".")[2]: x for x in looks.layouts}
    names = {b.id: b.name for b in run.book.briefs}

    def rows(table: Sequence[Any], letter: str) -> list[Any]:
        return [r for r in table if r.screen == screen and r.layout.strip().upper() == letter]

    for letter in ("A", "B", "C"):
        row = next(iter(rows(out.layouts, letter)), None)
        zones = _zones(rows(out.zones, letter))
        layout = by_letter.get(letter)
        if row is not None and zones:
            layout = Layout(id=f"{screen}.layout.{letter}", zones=zones, **_fields(run, row))
        elif layout is None:
            continue
        elif row is not None:
            layout = layout.model_copy(update=_fields(run, row))
        by_name = {z.name: z for z in layout.zones}
        placed = [
            (z, _placed(p, names)) for p in rows(out.places, letter) if (z := by_name.get(p.zone))
        ]
        if zones:
            for zone, p in placed:
                zone.parts.append(p)
        else:
            _put_places(layout, placed)
        for m in rows(out.moments, letter):
            layout.moments = [x for x in layout.moments if x.moment != m.moment]
            layout.moments.append(LayoutMoment(moment=m.moment, looks=m.looks))
        for m in rows(out.motions, letter):
            layout.moves = [x for x in layout.moves if x.what != m.what]
            layout.moves.append(Motion(what=m.what, why=m.why, without_motion=m.without_motion))
        by_letter[letter] = layout
    looks.layouts = [by_letter[k] for k in sorted(by_letter)]
    one_recommended(looks)
    given = [r for r in out.same_in_all if r.screen == screen]
    same = list(dict.fromkeys(r.text for r in given if r.text.strip()))
    stood = {x.id.rpartition(".")[2] for x in base.layouts} if base else set[str]()
    if stood <= {z.layout.strip().upper() for z in out.zones if z.screen == screen}:
        if any(r.instead_of.strip() for r in given):
            looks.same_in_all = _put_lines(looks.same_in_all, given)
        elif same:  # every layout anew, and with it all of these; what the judge put there stays
            course = [x for x in looks.same_in_all if x.startswith(OF_COURSE) and x not in same]
            looks.same_in_all = [*same, *course]
    else:  # a mended layout: what is given is new or stands in the place of one line, the others stay
        looks.same_in_all = _put_lines(looks.same_in_all, given)
    extras = [t for t in out.touches if t.screen == screen]
    if extras:  # a row without an idea: this screen is better without one
        touches = [t for t in extras if t.idea.strip()]
        looks.touches = [
            Touch(id=f"{screen}.touch.{n}", idea=t.idea, without=t.without, needs=t.needs)
            for n, t in enumerate(touches[: run.limits.looks.touches_max], 1)
        ]
    return looks


def one_recommended(looks: ScreenLooks) -> None:
    chosen = next((x for x in looks.layouts if x.recommended), None) or next(iter(looks.layouts), None)  # fmt: skip
    for x in looks.layouts:
        x.recommended = x is chosen
