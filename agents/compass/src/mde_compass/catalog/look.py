"""The one reader of ``look.yaml``: layouts the website can draw, the floor of styles and palettes, the words that make a
choice a rule and the words that show a look question is already answered (hard rule 8: data, not logic)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, cast

import yaml

from mde_compass.catalog.loader import CatalogError
from mde_compass.domain.cards import LookPartName

PATH = Path(__file__).with_name("look.yaml")
PARTS: tuple[LookPartName, ...] = ("style", "colours", "main_screen", "liked_app")


@dataclass(frozen=True)
class Layout:
    key: str
    about: str


@dataclass(frozen=True)
class Style:
    id: str
    round: Literal[0, 1, 2]
    density: Literal["calm", "balanced", "full"]
    dark: bool


@dataclass(frozen=True)
class FloorPalette:
    id: str
    roles: dict[str, str]


@dataclass(frozen=True)
class ColourWords:
    """How a person names colours: ``names`` maps a lower-case word to its value."""

    names: dict[str, str]
    darker: tuple[str, ...]
    lighter: tuple[str, ...]
    refuse_before: re.Pattern[str]
    refuse_after: re.Pattern[str]
    refuse_unless: re.Pattern[str]
    background: re.Pattern[str]
    main: re.Pattern[str]


@dataclass(frozen=True)
class LookData:
    layouts: tuple[Layout, ...]
    default_layouts: tuple[str, ...]
    styles: tuple[Style, ...]
    palettes: tuple[FloorPalette, ...]
    rule_words: tuple[re.Pattern[str], ...]
    rule_unless: tuple[re.Pattern[str], ...]
    answered: dict[LookPartName, tuple[re.Pattern[str], ...]]
    answer_unless: tuple[re.Pattern[str], ...]
    replaced_slots: tuple[str, ...]
    colour_words: ColourWords

    @property
    def layout_keys(self) -> tuple[str, ...]:
        return tuple(x.key for x in self.layouts)

    def layout_lines(self) -> list[str]:
        return [f"{x.key}: {x.about}" for x in self.layouts]


def _patterns(raw: Any, where: str) -> tuple[re.Pattern[str], ...]:
    if not isinstance(raw, list) or not raw:
        raise CatalogError(f"look.yaml {where}: must be a list of patterns")
    try:
        return tuple(re.compile(str(p), re.IGNORECASE) for p in raw)
    except re.error as exc:
        raise CatalogError(f"look.yaml {where}: {exc}") from exc


def _colour_words(raw: dict[str, Any]) -> ColourWords:
    try:
        names = {
            str(word).lower(): str(row["hex"])
            for row in raw["colour_names"]
            for word in row["words"]
        }
        flags = (
            "refuse_before",
            "refuse_after",
            "refuse_unless",
            "background_words",
            "main_words",
        )
        patterns = [re.compile(str(raw[k]), re.IGNORECASE) for k in flags]
        darker = tuple(str(x) for x in raw["shade_darker"])
        lighter = tuple(str(x) for x in raw["shade_lighter"])
    except (KeyError, TypeError, re.error) as exc:
        raise CatalogError(f"look.yaml colour words: {type(exc).__name__} {exc}") from exc
    if not names or any(not re.fullmatch(r"#[0-9A-Fa-f]{6}", v) for v in names.values()):
        raise CatalogError("look.yaml colour_names: every row needs a #RRGGBB value and words")
    return ColourWords(names, darker, lighter, *patterns)


def parse(raw: Any) -> LookData:
    if not isinstance(raw, dict):
        raise CatalogError("look.yaml file: must be a map")
    try:
        layouts = tuple(Layout(str(x["key"]), str(x["about"])) for x in raw["layouts"])
        styles = tuple(
            Style(str(s["id"]), s["round"], s["density"], bool(s["dark"])) for s in raw["styles"]
        )
        palettes = tuple(
            FloorPalette(str(p["id"]), {str(k): str(v) for k, v in p.items() if k != "id"})
            for p in raw["palettes"]
        )
        defaults = tuple(str(k) for k in raw["default_layouts"])
        answered = {part: _patterns(raw["answered"][part], f"answered.{part}") for part in PARTS}
        replaced = tuple(str(s) for s in raw["replaced_slots"])
    except (KeyError, TypeError) as exc:
        raise CatalogError(f"look.yaml: {type(exc).__name__} {exc}") from exc
    keys = [x.key for x in layouts]
    if len(set(keys)) != len(keys) or not set(defaults) <= set(keys) or len(defaults) < 2:
        raise CatalogError("look.yaml layouts: unique keys, at least two known default_layouts")
    if len(styles) < 4 or any(
        s.round not in (0, 1, 2) or s.density not in ("calm", "balanced", "full") for s in styles
    ):
        raise CatalogError("look.yaml styles: at least four with a known round and density")
    if len(palettes) < 8 or len({p.id for p in palettes}) != len(palettes):
        raise CatalogError("look.yaml palettes: at least eight different ones")
    return LookData(
        layouts,
        defaults,
        styles,
        palettes,
        _patterns(raw.get("rule_words"), "rule_words"),
        _patterns(raw.get("rule_unless"), "rule_unless"),
        cast("dict[LookPartName, tuple[re.Pattern[str], ...]]", answered),
        _patterns(raw.get("answer_unless"), "answer_unless"),
        replaced,
        _colour_words(raw),
    )


@lru_cache(maxsize=1)
def look_data() -> LookData:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))


def replaced_slots() -> tuple[str, ...]:
    """The slots the look batch answers in the package talk, so the eight questions must not ask them."""
    return look_data().replaced_slots
