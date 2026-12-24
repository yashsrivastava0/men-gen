"""Read ``catalog/look.yaml`` once. Texts for people and cue words live there, not in code."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

import yaml

from mde_compass.catalog.loader import CATALOG_DIR


@lru_cache(maxsize=1)
def data() -> dict[str, Any]:
    return yaml.safe_load((CATALOG_DIR / "look.yaml").read_text(encoding="utf-8"))


def lang_of(language: str) -> str:
    """Card texts exist in English and Hindi. Hindi in Latin letters reads the English ones."""
    return "hi" if language == "hi" or language.startswith("hi-IN") else "en"


def text(entry: dict[str, Any], language: str) -> Any:
    return entry.get(lang_of(language)) or entry["en"]


def note(key: str, language: str) -> str:
    return str(text(data()["notes"][key], language))
