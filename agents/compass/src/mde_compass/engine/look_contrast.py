"""Can the colours be read, and can they be told apart? (WCAG contrast; distance in OKLab.)

Code never changes a colour that carries the look (ground, card, main, second). Only the text on it moves, lighter or
darker, so the hue stays.
"""

from __future__ import annotations

import colorsys
import math
import re
from collections.abc import Sequence

from mde_compass.domain.package import PALETTE_ROLES, Palette

MIN_CONTRAST = 4.5
# (the text, what it stands on)
TEXT_PAIRS: tuple[tuple[str, str], ...] = (
    ("text", "ground"),
    ("text", "card"),
    ("quiet_text", "ground"),
    ("quiet_text", "card"),
    ("text_on_main", "main"),
    ("text_on_second", "second"),
)
TEXT_ROLES: tuple[str, ...] = ("text", "quiet_text", "text_on_main", "text_on_second")
# inside one palette: the main colour and the second must be seen on the ground and beside each other
TOLD_APART: tuple[tuple[str, str], ...] = (
    ("main", "ground"),
    ("second", "ground"),
    ("main", "second"),
)
APART = 0.08
# between two palettes of one card: another main colour, or another ground (light against dark)
MAIN_APART = 0.10
GROUND_APART = 0.20
STEP = 0.01

_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")


def clean_hex(value: str) -> str | None:
    """``#RRGGBB`` in capitals, or None. ``#abc`` and a missing ``#`` are repaired."""
    v = value.strip()
    if v and not v.startswith("#"):
        v = f"#{v}"
    if not _HEX.match(v):
        return None
    if len(v) == 4:
        v = "#" + "".join(c * 2 for c in v[1:])
    return v.upper()


def rgb(value: str) -> tuple[float, float, float]:
    return (int(value[1:3], 16) / 255, int(value[3:5], 16) / 255, int(value[5:7], 16) / 255)


def to_hex(r: float, g: float, b: float) -> str:
    return "#" + "".join(f"{round(min(1.0, max(0.0, c)) * 255):02X}" for c in (r, g, b))


def _linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(value: str) -> float:
    r, g, b = (_linear(c) for c in rgb(value))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def oklab(value: str) -> tuple[float, float, float]:
    r, g, b = (_linear(c) for c in rgb(value))
    lms = (
        0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
        0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
        0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
    )
    x, y, z = (math.copysign(abs(v) ** (1 / 3), v) for v in lms)
    return (
        0.2104542553 * x + 0.7936177850 * y - 0.0040720468 * z,
        1.9779984951 * x - 2.4285922050 * y + 0.4505937099 * z,
        0.0259040371 * x + 0.7827717662 * y - 0.8086757660 * z,
    )


def from_oklch(lightness: float, chroma: float, hue: float) -> str:
    """A colour from lightness, strength and hue (degrees); out of range parts are cut off."""
    a, b = chroma * math.cos(math.radians(hue)), chroma * math.sin(math.radians(hue))
    x = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    y = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    z = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3
    linear = (
        4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
        -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
        -0.0041960863 * x - 0.7034186147 * y + 1.7076147010 * z,
    )

    def gamma(c: float) -> float:
        c = max(0.0, c)
        return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055

    return to_hex(*(gamma(c) for c in linear))


def distance(a: str, b: str) -> float:
    """How different two colours look (0 = the same, about 1 = black against white)."""
    return math.dist(oklab(a), oklab(b))


def _passes(colour: str, grounds: list[str]) -> bool:
    return all(contrast(colour, g) >= MIN_CONTRAST for g in grounds)


def readable(palette: Palette) -> bool:
    return all(
        contrast(getattr(palette, t), getattr(palette, g)) >= MIN_CONTRAST for t, g in TEXT_PAIRS
    )


def told_apart(palette: Palette) -> bool:
    return all(distance(getattr(palette, a), getattr(palette, b)) >= APART for a, b in TOLD_APART)


def _nearest_readable(colour: str, grounds: list[str]) -> str | None:
    """The same hue, as near in lightness as possible, readable on every ground."""
    if _passes(colour, grounds):
        return colour
    h, light, s = colorsys.rgb_to_hls(*rgb(colour))
    for k in range(1, int(1 / STEP) + 1):
        for new in (light - k * STEP, light + k * STEP):
            if 0.0 <= new <= 1.0:
                candidate = to_hex(*colorsys.hls_to_rgb(h, new, s))
                if _passes(candidate, grounds):
                    return candidate
    return next((c for c in ("#000000", "#FFFFFF") if _passes(c, grounds)), None)


def fix_text(palette: Palette) -> Palette | None:
    """Only the text colours move. None when ground and card are too far apart for any text."""
    changes: dict[str, str] = {}
    for role in TEXT_ROLES:
        grounds = [getattr(palette, g) for t, g in TEXT_PAIRS if t == role]
        fixed = _nearest_readable(getattr(palette, role), grounds)
        if fixed is None:
            return None
        changes[role] = fixed
    return palette.model_copy(update=changes)


def repair(palette: Palette) -> Palette | None:
    """A readable palette, or None. A palette whose main or second colour drowns cannot be repaired by text."""
    values = {r: clean_hex(getattr(palette, r)) for r in PALETTE_ROLES}
    if not all(values.values()):
        return None
    clean = palette.model_copy(update=values)
    if not told_apart(clean):
        return None
    return fix_text(clean)


# the colours that say "done", "careful", "wrong" and "take note": code picks them, readable on ground and card
NEAR_REFUSED = 0.25  # the reds are far apart from one another and still all red
STATUS_BASE: dict[str, str] = {
    "success": "#1E7F4F",
    "warning": "#8A5A00",
    "error": "#B3261E",
    "notice": "#1F5FBF",
}


STATUS_ERROR_NOT_RED = "#8E2F6B"  # a dark plum, for somebody who says "no red"


def with_status(palette: Palette, refused: Sequence[str] = ()) -> Palette:
    bases = dict(STATUS_BASE)
    if any(distance(bases["error"], r) < NEAR_REFUSED for r in refused):
        bases["error"] = STATUS_ERROR_NOT_RED
    grounds = [clean_hex(palette.ground), clean_hex(palette.card)]
    if not all(grounds):
        return palette
    solid = [g for g in grounds if g]
    return palette.model_copy(
        update={
            role: _nearest_readable(base, solid) or _nearest_readable(base, solid[:1]) or base
            for role, base in bases.items()
        }
    )


def differ(a: Palette, b: Palette) -> bool:
    """Clearly another set: another main colour, or another ground."""
    return distance(a.main, b.main) >= MAIN_APART or distance(a.ground, b.ground) >= GROUND_APART


__all__ = [
    "APART",
    "GROUND_APART",
    "MAIN_APART",
    "MIN_CONTRAST",
    "STATUS_BASE",
    "TEXT_PAIRS",
    "TEXT_ROLES",
    "clean_hex",
    "contrast",
    "differ",
    "distance",
    "fix_text",
    "from_oklch",
    "readable",
    "repair",
    "rgb",
    "told_apart",
    "with_status",
]
