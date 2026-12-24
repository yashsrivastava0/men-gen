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
    text: re.Pattern[str]
    button: re.Pattern[str]
    all_buttons: re.Pattern[str]


@dataclass(frozen=True)
class Surround:
    id: str
    ground: str
    second: str


@dataclass(frozen=True)
class SaidRules:
    """The word patterns that read what a person wrote about colours and apps."""

    demand_cues: re.Pattern[str]
    hedge: re.Pattern[str]
    main_change: re.Pattern[str]
    addition: re.Pattern[str]
    own_colour: re.Pattern[str]
    not_an_app: tuple[re.Pattern[str], ...]
    said_before: tuple[re.Pattern[str], ...]
    look_heading: re.Pattern[str]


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
    said: SaidRules
    demanded_rounds: tuple[Surround, ...]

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
            "text_words",
            "button_words",
            "all_buttons_words",
        )
        patterns = [re.compile(str(raw[k]), re.IGNORECASE) for k in flags]
        darker = tuple(str(x) for x in raw["shade_darker"])
        lighter = tuple(str(x) for x in raw["shade_lighter"])
    except (KeyError, TypeError, re.error) as exc:
        raise CatalogError(f"look.yaml colour words: {type(exc).__name__} {exc}") from exc
    if not names or any(not re.fullmatch(r"#[0-9A-Fa-f]{6}", v) for v in names.values()):
        raise CatalogError("look.yaml colour_names: every row needs a #RRGGBB value and words")
    return ColourWords(names, darker, lighter, *patterns)


def _said_rules(raw: dict[str, Any]) -> SaidRules:
    keys = (
        "demand_cues",
        "hedge_words",
        "main_change_words",
        "addition_words",
        "own_colour_words",
    )
    try:
        one = [re.compile(str(raw[k]), re.IGNORECASE) for k in keys]
        heading = re.compile(str(raw["look_heading"]), re.IGNORECASE)
    except (KeyError, TypeError, re.error) as exc:
        raise CatalogError(f"look.yaml words: {type(exc).__name__} {exc}") from exc
    demand, hedge, main_change, addition, own = one
    return SaidRules(
        demand,
        hedge,
        main_change,
        addition,
        own,
        _patterns(raw.get("not_an_app"), "not_an_app"),
        _patterns(raw.get("said_before"), "said_before"),
        heading,
    )


def _rounds(raw: Any) -> tuple[Surround, ...]:
    try:
        found = tuple(Surround(str(x["id"]), str(x["ground"]), str(x["second"])) for x in raw)
    except (KeyError, TypeError) as exc:
        raise CatalogError(f"look.yaml demanded_rounds: {type(exc).__name__} {exc}") from exc
    if len(found) < 4:
        raise CatalogError("look.yaml demanded_rounds: at least four")
    return found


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
        _said_rules(raw),
        _rounds(raw.get("demanded_rounds")),
    )


@lru_cache(maxsize=1)
def look_data() -> LookData:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))


def replaced_slots() -> tuple[str, ...]:
    """The slots the look batch answers in the package talk, so the eight questions must not ask them."""
    return look_data().replaced_slots
