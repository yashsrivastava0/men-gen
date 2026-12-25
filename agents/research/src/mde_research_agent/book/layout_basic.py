"""The last resort: a plain structure for the KIND of one of our screens, from ``data/book/layout_basics.yaml``."""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.book.order_text import PURPOSE, SHOWS
from mde_research_agent.core.text import stem_set
from mde_research_agent.domain.book import LayoutReference, Part, Zone
from mde_research_agent.domain.book_work import Order

DATA = Path(__file__).resolve().parent.parent / "data" / "book" / "layout_basics.yaml"


@lru_cache(maxsize=1)
def kinds() -> tuple[dict[str, Any], ...]:
    return tuple(yaml.safe_load(DATA.read_text(encoding="utf-8"))["kinds"])


def kind_for(order: Order) -> dict[str, Any]:
    """The kind whose words stand in the screen's name; else the one that fits best what the screen is for and shows (two
    words at least: one alone, "14 days", says little); else, for a screen that leads to many others, the overview; else
    the last one."""
    for words, least in ((stem_set(order.name), 1), (stem_set(_core(order)), 2)):
        counts = [len(stem_set(" ".join(kind["words"])) & words) for kind in kinds()]
        if max(counts) >= least:
            return kinds()[counts.index(max(counts))]
    leads_to = len({*re.findall(r"\[(S\d+)", order.text)})
    many = [k for k in kinds() if k.get("leads_to") and leads_to >= int(k["leads_to"])]
    return many[0] if many else kinds()[-1]


def _core(order: Order) -> str:
    """What the screen is for and what it shows, without what else can be done from it, its rules and special cases."""
    lines = [line.partition(": ") for line in order.text.splitlines()]
    return " ".join(rest for label, _, rest in lines if label in (PURPOSE, SHOWS)) or order.text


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
