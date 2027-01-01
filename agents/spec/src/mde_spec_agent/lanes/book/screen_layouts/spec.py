"""spec.book.screen_layouts: the free half of the same screens, from the finished fixed half; also their second writing.

As with the works, the validators hold only what makes an answer unusable. A piece without a place, a hole between two
zones or a button that is too small comes back as a question of the second writing."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.maker import make, short_enough
from mde_spec_agent.lanes.book.screen_layouts.mock import handle
from mde_spec_agent.lanes.book.screen_layouts.schema import ScreenLayoutsIn, ScreenLayoutsOut

NEW = re.compile(r"\bNEW-\d+\b")
LAYOUT_TABLES = ("layouts", "zones", "places", "motions", "moments")


def layouts_fit(given: ScreenLayoutsIn, out: ScreenLayoutsOut) -> list[str]:
    """Every screen has at least two layouts with zones, every row finds its layout and its zone, only pieces that
    exist."""
    errors: list[str] = []
    for table in ("screens", *LAYOUT_TABLES, "same_in_all", "touches"):
        for row in getattr(out, table):
            if row.screen not in given.screens:
                errors.append(f"{table}: {row.screen!r} is none of the screens asked for ({', '.join(given.screens)})")  # fmt: skip
            if table in LAYOUT_TABLES and row.layout.strip().upper() not in ("A", "B", "C"):
                errors.append(f"{table}: the layout {row.layout!r} is none of A, B, C")
    known = {
        *re.findall(r"\bSCR-\d+\.\w+", "\n".join(given.pieces))
    }  # also those that share a place
    for number in dict.fromkeys(p.piece for p in out.places if p.piece and p.piece not in known):
        errors.append(f"places: {number} is no part, input or button of these screens")
    zones = {(z.screen, z.layout, z.name) for z in out.zones}
    whole = {(z.screen, z.layout) for z in out.zones}
    for p in out.places:
        if (p.screen, p.layout) in whole and (p.screen, p.layout, p.zone) not in zones:
            errors.append(f"places: {p.screen} layout {p.layout} has no zone {p.zone!r}")
    if not given.asked:
        for screen in given.screens:
            has = [x.layout for x in out.layouts if x.screen == screen and (screen, x.layout) in whole]  # fmt: skip
            if len(set(has)) < 2:
                errors.append(f"{screen} needs at least 2 layouts, each with its zones; it has {len(set(has))}")  # fmt: skip
    return list(dict.fromkeys(errors))


def components_asked(given: ScreenLayoutsIn, out: ScreenLayoutsOut) -> list[str]:
    told = {r.placeholder for r in out.needs_names}
    used = set(NEW.findall(" ".join(p.component for p in out.places)))
    return [f"{n} is used, but needs_names does not say what it is" for n in sorted(used - told)]


CALL = make(
    "screen_layouts",
    version=1,
    given=ScreenLayoutsIn,
    answer=ScreenLayoutsOut,
    route="standard",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=(
        "order",
        "pieces",
        "moments",
        "content",
        "forms",
        "character",
        "looks",
        "patterns",
        "components",
        "research",
        "standing",
        "questions",
    ),
    fallback=handle,
    validators=(layouts_fit, components_asked, short_enough),
    # three layouts of a main screen on a cheap model filled 32,000 twice (live run A)
    max_output_tokens=48000,
    timeout_s=900.0,
)
