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
    """The kind whose words stand most in the screen's name and text; the last one when none does."""
    name, text = stem_set(order.name), stem_set(order.text)

    def score(kind: dict[str, Any]) -> int:
        words = stem_set(" ".join(kind["words"]))
        return 3 * len(words & name) + len(words & text)

    best = max(kinds(), key=score)
    return best if score(best) else kinds()[-1]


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
