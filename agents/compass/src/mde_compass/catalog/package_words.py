"""The one reader of ``package_words.yaml``: what the checks of the package know about words and how bad a finding is."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, cast

import yaml

from mde_compass.catalog.loader import CatalogError

PATH = Path(__file__).with_name("package_words.yaml")
Severity = Literal["error", "warning"]


@dataclass(frozen=True)
class PackageWords:
    severity: dict[str, Severity]
    negations: tuple[str, ...]
    number_words: frozenset[str]
    money_symbols: tuple[str, ...]
    money_words: tuple[str, ...]
    opening_hours: tuple[str, ...]
    address: tuple[str, ...]
    state_words: frozenset[str]


def _words(raw: Any, where: str) -> tuple[str, ...]:
    """A list of words, or one list per language put together."""
    if isinstance(raw, dict):
        raw = [w for part in raw.values() for w in part or []]
    if not isinstance(raw, list) or not raw or not all(isinstance(w, str) and w for w in raw):
        raise CatalogError(f"package_words.yaml {where}: must be a list of words")
    return tuple(cast("list[str]", raw))


def parse(raw: Any) -> PackageWords:
    if not isinstance(raw, dict) or not isinstance(raw.get("severity"), dict):
        raise CatalogError("package_words.yaml: must be a map with severity")
    severity: dict[str, Severity] = {}
    for code, value in raw["severity"].items():
        if value not in ("error", "warning"):
            raise CatalogError(f"package_words.yaml severity.{code}: error or warning")
        severity[str(code)] = value
    money = raw.get("money") or {}
    return PackageWords(
        severity=severity,
        negations=tuple(w.casefold() for w in _words(raw.get("negations"), "negations")),
        number_words=frozenset(_words(raw.get("number_words"), "number_words")),
        money_symbols=_words(money.get("symbols"), "money.symbols"),
        money_words=_words(money.get("words"), "money.words"),
        opening_hours=_words(raw.get("opening_hours"), "opening_hours"),
        address=_words(raw.get("address"), "address"),
        state_words=frozenset(_words(raw.get("state_words"), "state_words")),
    )


@lru_cache(maxsize=1)
def package_words() -> PackageWords:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))
