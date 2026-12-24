"""The last resort: a plain structure for the KIND of one of our screens, from ``data/book/layout_basics.yaml``."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.core.text import stem_set
from mde_research_agent.domain.book import LayoutReference, Part, Zone
from mde_research_agent.domain.book_work import Order

DATA = Path(__file__).resolve().parent.parent / "data" / "book" / "layout_basics.yaml"


@lru_cache(maxsize=1)
def kinds() -> tuple[dict[str, Any], ...]:
    return tuple(yaml.safe_load(DATA.read_text(encoding="utf-8"))["kinds"])


def kind_for(order: Order) -> dict[str, Any]:
    """The kind whose words stand in the screen's name; when none does, most often in its text; else the last one. The name
    says what a screen is, the text what else can be done from it."""
    for words in (stem_set(order.name), stem_set(order.text)):
        counts = [len(stem_set(" ".join(kind["words"])) & words) for kind in kinds()]
        if max(counts):
            return kinds()[counts.index(max(counts))]
    return kinds()[-1]


def basic_layout(order: Order, number: str) -> LayoutReference:
    kind = kind_for(order)
    zones = [
        Zone(
            name=z["name"],
            from_pct=z["from"],
            to_pct=z["to"],
            holds=[Part.model_validate(p) for p in z["holds"]],
        )
        for z in kind["zones"]
    ]
    return LayoutReference(
        id=number,
        app="",
        screen=f"{kind['name']} (basic structure)",
        helps=[order.id],
        mark="basic",
        in_short=kind["in_short"],
        zones=zones,
        fixed=kind["fixed"],
        scrolls=kind["scrolls"],
        good=list(kind["good"]),
    )
