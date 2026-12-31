"""The limits of the book, from ``data/book-limits.yaml``."""

from __future__ import annotations

from functools import cache
from pathlib import Path

import yaml

from .base import Rec

PATH = Path(__file__).parents[1] / "data" / "book-limits.yaml"


class Portions(Rec):
    loosen_screens: int
    settle_features: int
    things: int
    operations_things: int
    main_screens: int
    ordinary_screens: int
    critic_screens: int
    paths: int
    words: int
    pretend_things: int


class LooksLimits(Rec):
    ideas_per_call: int
    ideas_kept: int
    looks: int
    rounds: int
    layouts_main: int
    layouts_ordinary: int
    touches_max: int
    pattern_options_min: int
    pattern_options_max: int


class Deepen(Rec):
    questions_per_screen: int
    rounds: int


class NamesLimits(Rec):
    rounds: int


class PageLimits(Rec):
    offers_max: int
    points_max: int


class TouchPoints(Rec):
    iphone: int
    android: int


class Contrast(Rec):
    text: float
    large_text: float
    controls: float


class TextLimits(Rec):
    sheet_main: int
    sheet_ordinary: int
    layouts_main: int
    layouts_ordinary: int
    again_sheet: float
    again_layouts: float
    grown: float
    slack: float


class BookLimits(Rec):
    version: int
    portions: Portions
    screens_max: int
    area_screens_max: int
    main_places_max: int
    settle_alike_min: float
    settle_pairs_max: int
    field_chars_max: int
    wave_orders: int
    examples_per_order: int
    looks: LooksLimits
    deepen: Deepen
    names: NamesLimits
    rewrites: int
    page: PageLimits
    texts: TextLimits
    portion_tokens_max: int
    sheet_tokens_max: int
    chars_per_token: float
    chars_per_page: int
    touch_points: TouchPoints
    contrast: Contrast
    layouts_differ_in: int
    look_distance_min: float
    repeated_sentences_max: float
    depth_share_min: float
    never_main_groups: list[str]


@cache
def limits() -> BookLimits:
    return BookLimits.model_validate(yaml.safe_load(PATH.read_text(encoding="utf-8")))
