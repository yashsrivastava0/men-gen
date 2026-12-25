"""Flat rows into layouts and touches. What is only bookkeeping (a gap of a few percent, a role that does not exist) is
repaired here; everything else is found by check 10 and written once more."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.screen_layouts.schema import LayoutRow, ScreenLayoutsOut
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


def _role(text: str, known: Sequence[str]) -> str:
    name = text.strip().lower().replace(" ", "_").replace("-", "_")
    return name if name in known else ""


def _percent(n: int) -> int:
    return max(0, min(100, n))


def _placed(row: Any) -> Placed:
    return Placed(
        part=row.piece.strip(),
        component=row.component.strip(),
        place=row.place,
        width_percent=_percent(row.width_percent),
        height_points=max(0, row.height_points),
        text_role=_role(row.text_role, TEXT_ROLES),
        colour_role=_role(row.colour_role, COLOUR_ROLES),
        content=row.content,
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


def _put_place(layout: Layout, zone: Zone, new: Placed) -> None:
    """A single place into a layout that stands. What is placed again leaves its old place."""

    def same(p: Placed) -> bool:
        return p.part == new.part if new.part else (p.part, p.component, p.place) == ("", new.component, new.place)  # fmt: skip

    for n, p in enumerate(zone.parts):
        if same(p):
            zone.parts[n] = new
            return
    for z in layout.zones if new.part else []:
        z.parts = [p for p in z.parts if not same(p)]
    zone.parts.append(new)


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
        for p in rows(out.places, letter):
            zone = by_name.get(p.zone)
            if zone and zones:
                zone.parts.append(_placed(p))
            elif zone:
                _put_place(layout, zone, _placed(p))
        for m in rows(out.moments, letter):
            layout.moments = [x for x in layout.moments if x.moment != m.moment]
            layout.moments.append(LayoutMoment(moment=m.moment, looks=m.looks))
        for m in rows(out.motions, letter):
            layout.moves = [x for x in layout.moves if x.what != m.what]
            layout.moves.append(Motion(what=m.what, why=m.why, without_motion=m.without_motion))
        by_letter[letter] = layout
    looks.layouts = [by_letter[k] for k in sorted(by_letter)]
    one_recommended(looks)
    for r in out.same_in_all:
        if r.screen == screen and r.text not in looks.same_in_all:
            looks.same_in_all.append(r.text)
    touches = [t for t in out.touches if t.screen == screen and t.idea.strip()]
    if touches:
        looks.touches = [
            Touch(id=f"{screen}.touch.{n}", idea=t.idea, without=t.without, needs=t.needs)
            for n, t in enumerate(touches[: run.limits.looks.touches_max], 1)
        ]
    return looks


def one_recommended(looks: ScreenLooks) -> None:
    chosen = next((x for x in looks.layouts if x.recommended), None) or next(iter(looks.layouts), None)  # fmt: skip
    for x in looks.layouts:
        x.recommended = x is chosen
