"""The look without a model: palettes from a hash of the project's own words, plain styles and layouts from the
data file, and a small picture made of the features the person chose. Nothing depends on a kind of app."""

from __future__ import annotations

import hashlib
import math
from collections.abc import Sequence

from mde_compass.domain.package import MainScreenSketch, Palette, SketchItem, StyleLook
from mde_compass.engine import look_contrast as lc
from mde_compass.engine import look_words as lw
from mde_compass.engine.look_data import data, lang_of, text

PALETTES = 4
# (hue turn, dark ground, step of the main colour): the first four are what a card shows first. One of them is dark,
# so that one of the four leaves what is usual.
_FIRST: tuple[tuple[int, bool, int], ...] = (
    (0, False, 0),
    (90, False, 0),
    (180, False, 1),
    (270, True, 0),
)


def seed_of(words: str) -> int:
    return int.from_bytes(hashlib.sha256(words.encode("utf-8")).digest()[:4], "big")


def hue_name(main: str, ground: str, language: str) -> str:
    _, a, b = lc.oklab(main)
    hue = math.degrees(math.atan2(b, a)) % 360
    names = data()["palette_names"]
    # the first name is red, which sits near 25 degrees
    hues = text(names["hues"], language)
    step = 360 / len(hues)
    name = hues[int(((hue - 25 + step / 2) % 360) // step)]
    side = names["dark"] if lc.luminance(ground) < 0.2 else names["light"]
    return f"{name} {text(side, language)}"


def _make(hue: float, dark: bool, level: int, language: str) -> Palette | None:
    if dark:
        main_l, ground, card = (0.78, 0.66, 0.88)[level], (0.21, 0.01), (0.27, 0.015)
        ink, quiet, second_l = (0.96, 0.01), (0.78, 0.02), 0.72
    else:
        main_l, ground, card = (0.46, 0.34, 0.60)[level], (0.975, 0.012), (1.0, 0.0)
        ink, quiet, second_l = (0.24, 0.03), (0.46, 0.03), 0.56
    main = lc.from_oklch(main_l, 0.14, hue)
    second = lc.from_oklch(second_l, 0.13, hue + 150)
    bg = lc.from_oklch(ground[0], ground[1], hue)
    on = "#FFFFFF" if lc.contrast(main, "#FFFFFF") >= lc.MIN_CONTRAST else "#111111"
    on2 = "#FFFFFF" if lc.contrast(second, "#FFFFFF") >= lc.MIN_CONTRAST else "#111111"
    palette = Palette(
        name=hue_name(main, bg, language),
        ground=bg,
        card=lc.from_oklch(card[0], card[1], hue),
        text=lc.from_oklch(ink[0], ink[1], hue),
        quiet_text=lc.from_oklch(quiet[0], quiet[1], hue),
        main=main,
        text_on_main=on,
        second=second,
        text_on_second=on2,
    )
    return lc.repair(palette)


def palettes(
    words: str,
    language: str,
    *,
    keep: Sequence[Palette] = (),
    shown: Sequence[Palette] = (),
    refused: list[str] | None = None,
    count: int = PALETTES,
) -> list[Palette]:
    """``keep`` filled up to ``count``: each clearly different from the others and from all ``shown`` before."""
    base = seed_of(words) % 360
    out = list(keep)[:count]
    plan = list(_FIRST) + [
        (turn, dark, level)
        for level in (0, 1, 2)
        for dark in (False, True)
        for turn in range(15, 375, 30)
    ]
    plan += [
        (turn, dark, level)
        for level in (0, 1, 2)
        for dark in (False, True)
        for turn in range(0, 360, 10)
    ]
    refused = refused or []
    # second pass: after very many rounds "not the same" is enough, but never one already shown
    for strict in (True, False):
        for turn, dark, level in plan:
            if len(out) >= count:
                return out
            palette = _make(base + turn, dark, level, language)
            if palette is None or lw.is_refused(palette, refused):
                continue
            if not all(lc.differ(palette, p) for p in out):
                continue
            if strict and not all(lc.differ(palette, p) for p in shown):
                continue
            if any((palette.main, palette.ground) == (p.main, p.ground) for p in shown):
                continue
            out.append(palette)
    return out


def styles(language: str) -> list[tuple[str, str, StyleLook]]:
    return [
        (str(text(s["name"], language)), str(text(s["line"], language)), StyleLook(**s["look"]))
        for s in data()["styles"]
    ]


def layout_words(layout: str, language: str) -> tuple[str, str]:
    entry = data()["layouts"][layout]
    return str(text(entry["label"], language)), str(text(entry["line"], language))


def layouts(language: str) -> list[tuple[str, str, str]]:
    return [(name, *layout_words(name, language)) for name in data()["fallback_layouts"]]


def short(value: str, limit: int) -> str:
    value = " ".join(value.split())
    if len(value) <= limit:
        return value
    cut = value[:limit].rsplit(" ", 1)[0]
    return cut or value[:limit]


def sketch(title: str, features: Sequence[str], language: str) -> MainScreenSketch:
    """The person's own features as the content of the picture: their words, nothing invented."""
    d = data()["sketch"]
    lang = lang_of(language)
    names = [f for f in features if f.strip()]
    items = [SketchItem(title=short(n, 40)) for n in names[:4]]
    while len(items) < 3:
        items.append(SketchItem(title=f"{d['item'][lang]} {len(items) + 1}"))
    return MainScreenSketch(
        title=short(title, 28) or d["title"][lang],
        layout="list",
        items=items,
        main_action=short(names[0], 24) if names else d["action"][lang],
        places=list(d["places"][lang]),
    )


__all__ = [
    "PALETTES",
    "hue_name",
    "layout_words",
    "layouts",
    "palettes",
    "seed_of",
    "short",
    "sketch",
    "styles",
]
