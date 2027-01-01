"""The words of the package that code writes: headings of the document, plain messages, the thin text of the floor.

They live in ``catalog/package_text.yaml`` (en and hi, the same keys and placeholders), the word lists of the checks in
``catalog/package_facts.yaml``. Loaded once, checked when loaded, so a typo never reaches a running talk.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_compass.catalog.fact_kinds import overlap_stopwords, words_of
from mde_compass.catalog.loader import CatalogError

CATALOG = Path(__file__).resolve().parents[1] / "catalog"
LANGS = ("en", "hi")
_SLOT = re.compile(r"\{(\w+)\}")


def _read(name: str) -> dict[str, Any]:
    try:
        raw = yaml.safe_load((CATALOG / name).read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise CatalogError(f"{name}: cannot be read ({exc})") from exc
    if not isinstance(raw, dict):
        raise CatalogError(f"{name}: must be a mapping")
    return raw


@lru_cache(maxsize=1)
def texts() -> dict[str, dict[str, str]]:
    """key -> language -> text."""
    out: dict[str, dict[str, str]] = {}
    for part, rows in _read("package_text.yaml").items():
        if part == "version":
            continue
        for key, row in rows.items():
            name = f"{part}.{key}"
            if not isinstance(row, dict) or any(not str(row.get(x) or "").strip() for x in LANGS):
                raise CatalogError(f"package_text.yaml: {name} needs en and hi")
            slots = [set(_SLOT.findall(str(row[x]))) for x in LANGS]
            if slots[0] != slots[1]:
                raise CatalogError(f"package_text.yaml: {name} has other placeholders in hi")
            out[name] = {x: str(row[x]) for x in LANGS}
    return out


def t(lang: str, key: str, **values: object) -> str:
    """A text in the language of the package; English for a language without its own texts."""
    row = texts()[key]
    text = row.get(lang) or row["en"]
    return _SLOT.sub(lambda m: str(values.get(m[1], m[0])), text)


@dataclass(frozen=True)
class Area:
    id: str
    means: str
    label: dict[str, str]

    def name(self, lang: str) -> str:
        return self.label.get(lang) or self.label["en"]


@lru_cache(maxsize=1)
def areas() -> tuple[Area, ...]:
    """The ten areas every app has, in their order."""
    return tuple(
        Area(id=a["id"], means=a["means"], label=dict(a["label"]))
        for a in _read("package_areas.yaml")["areas"]
    )


@dataclass(frozen=True)
class FactWords:
    money_signs: tuple[str, ...]
    money_words: tuple[str, ...]
    opening: tuple[str, ...]
    sample: tuple[str, ...]
    clock: tuple[str, ...]
    legal: tuple[str, ...]
    partner: tuple[str, ...]
    negation: tuple[str, ...]
    told: tuple[str, ...]
    numbers: dict[str, str]
    empty_answers: frozenset[str]
    common: frozenset[str]
    english: frozenset[str]
    place_words: tuple[str, ...]
    typed_no: tuple[str, ...]
    typed_later: tuple[str, ...]
    typed_filler: tuple[str, ...]
    refuse_before: tuple[str, ...]
    refuse_after: tuple[str, ...]
    refuse_not: frozenset[str]
    on_screen: tuple[str, ...]


@lru_cache(maxsize=1)
def fact_words() -> FactWords:
    raw = _read("package_facts.yaml")

    def flat(block: dict[str, list[str]]) -> tuple[str, ...]:
        rows = [w for lang in LANGS for w in block[lang]]
        if bad := [w for w in rows if not isinstance(w, str)]:  # an unquoted no is False in YAML
            raise CatalogError(f"package_facts.yaml: put quotes around {bad}")
        return tuple(w.casefold() for w in rows)

    return FactWords(
        money_signs=tuple(raw["money"]["signs"]),
        money_words=flat(raw["money"]["words"]),
        opening=flat(raw["opening"]),
        sample=flat(raw["sample"]),
        clock=flat(raw["clock"]),
        legal=flat(raw["legal"]),
        partner=flat(raw["partner"]),
        negation=flat(raw["negation"]),
        told=flat(raw["told"]),
        numbers={str(k).casefold(): str(v) for x in LANGS for k, v in raw["numbers"][x].items()},
        empty_answers=frozenset(flat(raw["empty_answers"])),
        common=frozenset(flat(raw["common"])),
        english=frozenset(str(w) for w in raw["common"]["en"]),
        place_words=flat(raw["place_words"]),
        typed_no=flat(raw["typed"]["no"]),
        typed_later=flat(raw["typed"]["later"]),
        typed_filler=flat(raw["typed"]["filler"]),
        refuse_before=flat(raw["typed"]["refuse_before"]),
        refuse_after=flat(raw["typed"]["refuse_after"]),
        refuse_not=frozenset(flat(raw["typed"]["refuse_not"])),
        on_screen=flat(raw["on_screen"]),
    )


@lru_cache(maxsize=512)
def _padded(text: str) -> str:
    return f" {' '.join(words_of(text.replace('’', "'")))} "


@lru_cache(maxsize=256)
def _all_padded(phrases: tuple[str, ...]) -> tuple[str, ...]:
    return tuple(_padded(p) for p in phrases)


def has_phrase(text: str, phrases: tuple[str, ...]) -> bool:
    """Whether one of the phrases stands in the text as whole words."""
    low = _padded(text)
    return any(p in low for p in _all_padded(phrases))


def stem(word: str) -> str:
    """A crude word stem: enough to see that "comments" and "comment" are one thing."""
    if not word.isascii() or len(word) <= 3:
        return word
    for end in ("ingly", "ment", "ing", "ies", "ied", "ed", "es", "s", "ly"):
        if word.endswith(end) and len(word) - len(end) >= 3 and not word.endswith("ss"):
            base = word[: -len(end)]
            return base + "y" if end in ("ies", "ied") else base.rstrip("e")
    return word.rstrip("e")


def content_words(text: str) -> set[str]:
    """The words that carry the meaning, as stems."""
    stop = overlap_stopwords() | fact_words().common
    return {stem(w) for w in words_of(text) if w not in stop and (len(w) > 2 or not w.isascii())}


def fold(text: str) -> str:
    return " ".join(words_of(text))


__all__ = [
    "Area",
    "FactWords",
    "areas",
    "content_words",
    "fact_words",
    "fold",
    "has_phrase",
    "stem",
    "t",
    "texts",
]
