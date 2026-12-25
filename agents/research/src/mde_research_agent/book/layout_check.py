"""What code does to a model's layout before it may enter the book."""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import LayoutBody, Part, Zone

LEFT_OUT = "(what stands on it is left out: our app does not have it)"
"""A part keeps its place, size and shape when only its words name a refused thing: a wide button at the lower edge is worth
knowing, also when a price stands on it."""


def cleaned(body: LayoutBody, refused: Sequence[str]) -> LayoutBody | None:
    """Zones in order and without overlap, refused things taken out; ``None`` when no component of use is left.

    ``not_to_take`` keeps naming refused things: that is where they belong.
    """
    zones = _zones(body.zones, refused)
    if all(p.content == LEFT_OUT for z in zones for p in z.holds):
        return None

    def allowed(*texts: str) -> bool:
        return not names_refused(" ".join(texts), refused)

    return LayoutBody(
        in_short=body.in_short if allowed(body.in_short) else "",
        zones=zones,
        fixed=body.fixed if allowed(body.fixed) else "",
        scrolls=body.scrolls if allowed(body.scrolls) else "",
        layers=body.layers if allowed(body.layers) else "",
        touches=[t for t in body.touches if allowed(t.on, t.follows)],
        colours=[c for c in body.colours if allowed(c.role, c.colour)],
        letters=body.letters,
        density=body.density,
        states=[s for s in body.states if allowed(s)],
        good=[g for g in body.good if allowed(g)],
        not_to_take=body.not_to_take,
    )


def _zones(zones: Sequence[Zone], refused: Sequence[str]) -> list[Zone]:
    out: list[Zone] = []
    end = 0
    for zone in sorted(zones, key=lambda z: (z.from_pct, z.to_pct)):
        top = max(zone.from_pct, end)  # an overlap is cut off the lower zone
        if zone.to_pct <= top:
            continue
        holds = [
            _part(p, refused)
            for p in zone.holds
            if p.what.strip() and not names_refused(p.what, refused)
        ]
        name = "" if names_refused(zone.name, refused) else zone.name
        out.append(Zone(name=name, from_pct=top, to_pct=zone.to_pct, holds=holds))
        end = zone.to_pct
    return out


def _part(part: Part, refused: Sequence[str]) -> Part:
    refuses = names_refused(part.content, refused)
    return part.model_copy(update={"content": LEFT_OUT}) if refuses else part
