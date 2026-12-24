"""Contrast between two colours, worked out by code (WCAG 2.2: relative luminance and contrast ratio).

Text needs at least 4.5 to 1 on what lies behind it. A colour that misses this is moved to the nearest one that passes: the
same colour, a little darker or a little lighter. Pure functions; colours are ``#RRGGBB``.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from decimal import ROUND_DOWN, Decimal

TEXT_LEAST = 4.5
STEPS = 100
_HEX = re.compile(r"#[0-9A-Fa-f]{6}")
_SHORT = re.compile(r"#[0-9A-Fa-f]{3}")


def clean_colour(text: str) -> str:
    """``#RRGGBB`` in capitals, or "" when the text is no colour code (``#abc`` and a missing ``#`` are understood)."""
    raw = text.strip()
    raw = raw if raw.startswith("#") else f"#{raw}"
    if _SHORT.fullmatch(raw):
        raw = "#" + "".join(c * 2 for c in raw[1:])
    return raw.upper() if _HEX.fullmatch(raw) else ""


def _rgb(colour: str) -> tuple[int, int, int]:
    return int(colour[1:3], 16), int(colour[3:5], 16), int(colour[5:7], 16)


def luminance(colour: str) -> float:
    def channel(value: int) -> float:
        c = value / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(v) for v in _rgb(colour))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    """From 1.0 (the same) to 21.0 (black on white). The order of the two does not matter."""
    light, dark = sorted((luminance(a), luminance(b)), reverse=True)
    return (light + 0.05) / (dark + 0.05)


def ratio_text(ratio: float) -> str:
    """One decimal, always rounded down: 4.46 must not read like 4.5."""
    return str(Decimal(repr(ratio)).quantize(Decimal("0.1"), rounding=ROUND_DOWN))


def passes(colour: str, grounds: Sequence[str], least: float = TEXT_LEAST) -> bool:
    return all(contrast(colour, g) >= least for g in grounds)


def nearest_passing(colour: str, grounds: Sequence[str], least: float = TEXT_LEAST) -> str | None:
    """The nearest shade of ``colour`` that can be read on every ground; ``None`` when neither darker nor lighter helps."""
    if passes(colour, grounds, least):
        return colour
    start = _rgb(colour)
    found: list[tuple[int, str]] = []
    for goal in (0, 255):
        for step in range(1, STEPS + 1):
            r, g, b = (round(c + (goal - c) * step / STEPS) for c in start)
            shade = f"#{r:02X}{g:02X}{b:02X}"
            if passes(shade, grounds, least):
                away = sum((x - y) ** 2 for x, y in zip(start, (r, g, b), strict=True))
                found.append((away, shade))
                break
    return min(found)[1] if found else None
