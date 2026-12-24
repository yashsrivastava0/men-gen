"""The one reader of ``package_words.yaml``: what the checks of the package know about words and how bad a finding is."""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, cast

import yaml

from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.language_names import LANGUAGE_NAMES_PATH
from mde_compass.catalog.loader import CatalogError
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.structure_patterns import load_structure_patterns

PATH = Path(__file__).with_name("package_words.yaml")
Severity = Literal["error", "warning"]


@dataclass(frozen=True)
class Place:
    kind: str  # the kind of line of the app
    group: str = ""  # the group of features the answer decides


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
    patterns: dict[str, tuple[str, str]]  # group -> pattern of its first screen, of the others
    standard_groups: frozenset[str]
    app_names: tuple[str, ...]  # "call it {name}"
    wishes: tuple[str, ...]
    conditions: tuple[str, ...]
    answers: dict[str, Place]  # line of the checklist -> where its answer stands
    amounts: tuple[str, ...]
    place_words: tuple[str, ...]  # a question with one of them asks where the app is used
    look_words: tuple[str, ...]
    wish_starts: tuple[str, ...]  # "also ...": only at the beginning of a sentence
    rule_words: tuple[str, ...]
    wants_back: tuple[str, ...]
    back_again: tuple[str, ...]
    name_ends: tuple[str, ...]
    headings: tuple[str, ...]


def _words(raw: Any, where: str) -> tuple[str, ...]:
    """A list of words, or one list per language put together."""
    if isinstance(raw, dict):
        raw = [w for part in raw.values() for w in part or []]
    if not isinstance(raw, list) or not raw or not all(isinstance(w, str) and w for w in raw):
        raise CatalogError(f"package_words.yaml {where}: must be a list of words")
    return tuple(cast("list[str]", raw))


def _patterns(raw: Any) -> dict[str, tuple[str, str]]:
    known = load_structure_patterns().patterns
    out: dict[str, tuple[str, str]] = {}
    for group in package_groups().ids:
        item = (raw or {}).get(group) or {}
        pair = (str(item.get("first", "")), str(item.get("rest", "")))
        if not set(pair) <= set(known):
            raise CatalogError(f"package_words.yaml patterns.{group}: unknown pattern")
        out[group] = pair
    return out


def _names(templates: tuple[str, ...]) -> tuple[str, ...]:
    if any(t.count("{name}") != 1 for t in templates):
        raise CatalogError("package_words.yaml app_names: each needs {name} once")
    return templates


def _answers(raw: Any) -> dict[str, Place]:
    out: dict[str, Place] = {}
    for line, item in (raw or {}).items():
        place = Place(kind=str(item.get("kind", "")), group=str(item.get("group", "")))
        known = place.group in ("", *package_groups().ids)
        if checklist().line(str(line)) is None or not place.kind or not known:
            raise CatalogError(f"package_words.yaml answers.{line}: unknown line, kind or group")
        out[str(line)] = place
    return out


_DEVANAGARI = re.compile("[\u0900-\u097f]")


def language_name(code: str, hindi: bool = False) -> str:
    """The name of a language as ``language_names.yaml`` writes it, in English or Hindi; the code when it has none."""
    raw = yaml.safe_load(LANGUAGE_NAMES_PATH.read_text(encoding="utf-8"))["languages"]
    names = [str(n) for n in raw.get(code) or raw.get(code.split("-")[0]) or [code]]
    return next((n for n in names if hindi and _DEVANAGARI.search(n)), names[0])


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
        patterns=_patterns(raw.get("patterns")),
        standard_groups=frozenset(_words(raw.get("standard_groups"), "standard_groups")),
        app_names=_names(_words(raw.get("app_names"), "app_names")),
        wishes=_words(raw.get("wishes"), "wishes"),
        conditions=_words(raw.get("conditions"), "conditions"),
        answers=_answers(raw.get("answers")),
        amounts=_words(raw.get("amounts"), "amounts"),
        place_words=_words(raw.get("place_words"), "place_words"),
        look_words=_words(raw.get("look_words"), "look_words"),
        wish_starts=_words(raw.get("wish_starts"), "wish_starts"),
        rule_words=_words(raw.get("rule_words"), "rule_words"),
        wants_back=_words(raw.get("wants_back"), "wants_back"),
        back_again=_words(raw.get("back_again"), "back_again"),
        name_ends=_words(raw.get("name_ends"), "name_ends"),
        headings=_words(raw.get("headings"), "headings"),
    )


@lru_cache(maxsize=1)
def package_words() -> PackageWords:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))
