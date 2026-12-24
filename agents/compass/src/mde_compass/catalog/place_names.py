"""Is a capitalised word the name of a language, a country or a city? Then it is no brand name.

The names are data: ``place_names.yaml`` and, for the languages, ``language_names.yaml``. One word is asked at a time,
because the brand check reads word by word.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml

from mde_compass.catalog.language_names import language_table
from mde_compass.catalog.loader import CatalogError

PLACE_NAMES_PATH = Path(__file__).with_name("place_names.yaml")
LISTS = ("countries", "people", "cities")


def _load(path: Path) -> list[str]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    names: list[str] = []
    for key in LISTS:
        rows = raw.get(key) if isinstance(raw, dict) else None
        if not isinstance(rows, list) or not all(isinstance(r, str) and r.strip() for r in rows):
            raise CatalogError(f"{path.name}: {key!r} must be a list of names")
        names += rows
    return names


@lru_cache(maxsize=1)
def _words() -> frozenset[str]:
    names = [*_load(PLACE_NAMES_PATH), *(n for n in language_table() if len(n) > 3)]
    return frozenset(w.casefold() for name in names for w in name.split())


def is_language_or_place(word: str) -> bool:
    return word.casefold() in _words()


__all__ = ["is_language_or_place"]
