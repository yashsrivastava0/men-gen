"""Colour maths of the look batch (prompt 14, 3.3): WCAG contrast, the checks of a palette, a repair that only moves
lightness (the hue stays), and the test whether two palettes are very different. Pure functions, no words, no data."""

from __future__ import annotations

import colorsys
import re
from collections.abc import Mapping

from mde_compass.domain.package import PALETTE_ROLES, Palette

TEXT_MIN = 4.5
# (text role, the grounds it is written on)
TEXT_PAIRS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("text", ("ground", "card")),
    ("quiet_text", ("ground", "card")),
    ("text_on_main", ("main",)),
    ("text_on_second", ("second",)),
)
# a fill is "visibly different" from the ground by brightness, or else clearly by colour
_VISIBLE_CONTRAST = 1.5
_VISIBLE_DISTANCE = 35.0
_WHITE, _BLACK = "#FFFFFF", "#000000"
_HEX = re.compile(r"^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$")


def parse_hex(value: object) -> str | None:
    """``#RRGGBB`` in capitals, or None for anything that is not a colour."""
    match = _HEX.match(str(value or "").strip())
    if match is None:
        return None
    digits = match.group(1)
    if len(digits) == 3:
        digits = "".join(c * 2 for c in digits)
    return "#" + digits.upper()


def _rgb(colour: str) -> tuple[float, float, float]:
    return (int(colour[1:3], 16) / 255, int(colour[3:5], 16) / 255, int(colour[5:7], 16) / 255)


def _to_hex(r: float, g: float, b: float) -> str:
    return "#" + "".join(f"{round(min(1.0, max(0.0, v)) * 255):02X}" for v in (r, g, b))


def _linear(v: float) -> float:
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def luminance(colour: str) -> float:
    r, g, b = (_linear(v) for v in _rgb(colour))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    high, low = sorted((luminance(a), luminance(b)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def _lab(colour: str) -> tuple[float, float, float]:
    r, g, b = (_linear(v) for v in _rgb(colour))
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def f(t: float) -> float:
        return t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116

    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def distance(a: str, b: str) -> float:
    """How different two colours look (CIE76 delta E)."""
    return sum((p - q) ** 2 for p, q in zip(_lab(a), _lab(b), strict=True)) ** 0.5


def visible_on(fill: str, ground: str) -> bool:
    return (
        contrast(fill, ground) >= _VISIBLE_CONTRAST or distance(fill, ground) >= _VISIBLE_DISTANCE
    )


def very_different(
    main: str, ground: str, other_main: str, other_ground: str, *, relax: float = 1.0
) -> bool:
    """Two palettes are very different when their main colours are far apart, or one is light and the other dark."""
    light_and_dark = abs(_lab(ground)[0] - _lab(other_ground)[0]) >= 45 * relax
    return distance(main, other_main) >= 32 * relax or light_and_dark


def same_family(a: str, b: str) -> bool:
    """The same colour to a person: the same hue at a similar strength ("their yellow"), or two close neutrals."""
    hue_a, light_a, sat_a = colorsys.rgb_to_hls(*_rgb(a))
    hue_b, light_b, sat_b = colorsys.rgb_to_hls(*_rgb(b))
    plain = [s < 0.15 or v < 0.08 or v > 0.93 for v, s in ((light_a, sat_a), (light_b, sat_b))]
    if any(plain):
        return distance(a, b) < 30
    gap = abs(hue_a - hue_b)
    return min(gap, 1 - gap) <= 20 / 360 and abs(light_a - light_b) <= 0.25 and distance(a, b) < 55


def problems(roles: Mapping[str, str]) -> list[str]:
    """Why a palette cannot be shown; empty when every role is there and readable."""
    found = [f"{role} is missing" for role in PALETTE_ROLES if parse_hex(roles.get(role)) is None]
    if found:
        return found
    for text, grounds in TEXT_PAIRS:
        for ground in grounds:
            ratio = contrast(roles[text], roles[ground])
            if ratio < TEXT_MIN:
                found.append(f"{text} on {ground} is {ratio:.2f}")
    for fill in ("main", "second"):
        if not visible_on(roles[fill], roles["ground"]):
            found.append(f"{fill} does not stand out from ground")
    return found


def shift_lightness(colour: str, delta: float) -> str:
    """The same hue and saturation, lighter (``delta`` > 0) or darker."""
    hue, light, sat = colorsys.rgb_to_hls(*_rgb(colour))
    return _to_hex(*colorsys.hls_to_rgb(hue, min(1.0, max(0.0, light + delta)), sat))


def _nearest(colour: str, ok: object) -> str | None:
    """The smallest change of lightness, up or down, that satisfies ``ok``."""
    assert callable(ok)
    for step in range(101):
        for delta in (-step / 100, step / 100):
            candidate = shift_lightness(colour, delta)
            if ok(candidate):
                return candidate
    return None


def _readable(colour: str, grounds: list[str]) -> str | None:
    return _nearest(colour, lambda c: all(contrast(c, g) >= TEXT_MIN for g in grounds))


def repair(raw: Mapping[str, object]) -> dict[str, str] | None:
    """The eight roles made readable by moving lightness only, or None when the palette has to be dropped. A missing
    text role is derived; without a ground or a main colour there is no palette."""
    got = {role: parse_hex(raw.get(role)) for role in PALETTE_ROLES}
    ground, main = got["ground"], got["main"]
    if ground is None or main is None:
        return None
    dark = luminance(ground) < 0.18
    card = got["card"] or shift_lightness(ground, 0.06 if dark else 0.04)
    if contrast(ground, card) > 2.5:  # a card on the other side of the ground: no text fits both
        card = shift_lightness(ground, 0.06 if dark else 0.04)
    text = got["text"] or (_WHITE if dark else _BLACK)
    roles = {"ground": ground, "card": card}
    for role, start in (("text", text), ("quiet_text", got["quiet_text"] or text)):
        fitted = _readable(start, [ground, card])
        if fitted is None:
            return None
        roles[role] = fitted
    for fill, start in (("main", main), ("second", got["second"] or shift_lightness(main, -0.2))):
        seen = (
            start if visible_on(start, ground) else _nearest(start, lambda c: visible_on(c, ground))
        )
        if seen is None:
            return None
        roles[fill] = seen
        on = f"text_on_{fill}"
        white = contrast(_WHITE, seen) >= contrast(_BLACK, seen)
        label = _readable(got[on] or (_WHITE if white else _BLACK), [seen])
        if label is None:  # cannot happen: black or white always reaches 4.5
            return None
        roles[on] = label
    return None if problems(roles) else roles


def palette_from(name: str, raw: Mapping[str, object]) -> Palette | None:
    roles = repair(raw)
    return None if roles is None else Palette(name=name, **roles)


__all__ = [
    "TEXT_MIN",
    "TEXT_PAIRS",
    "contrast",
    "distance",
    "luminance",
    "palette_from",
    "parse_hex",
    "problems",
    "repair",
    "same_family",
    "shift_lightness",
    "very_different",
    "visible_on",
]
