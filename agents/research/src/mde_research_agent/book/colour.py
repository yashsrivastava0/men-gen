"""Contrast and closeness of colours, by code. No model judges whether a text can be read."""

from __future__ import annotations

import colorsys
import re

from mde_research_agent.domain.book import Palette

MIN_CONTRAST = 4.5
_HEX = re.compile(r"#[0-9A-Fa-f]{6}")
# (the colour that is read, the colour it lies on)
PAIRS = (
    ("text", "ground"),
    ("text", "card"),
    ("quiet_text", "ground"),
    ("quiet_text", "card"),
    ("text_on_main", "main"),
    ("text_on_second", "second"),
    ("good", "ground"),
    ("warning", "ground"),
)
GREY = 0.12  # below this saturation a colour has no hue to compare


def is_hex(value: str) -> bool:
    return bool(_HEX.fullmatch(value))


def _rgb(value: str) -> tuple[float, float, float]:
    return tuple(int(value[i : i + 2], 16) / 255 for i in (1, 3, 5))  # type: ignore[return-value]


def _light(value: str) -> float:
    parts = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in _rgb(value)]
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]


def contrast(a: str, b: str) -> float:
    """From 1 (the same) to 21 (black on white)."""
    high, low = sorted((_light(a), _light(b)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def broken(p: Palette) -> list[str]:
    """The roles that are no colour."""
    return [r for r in Palette.model_fields if not is_hex(getattr(p, r))]


def unreadable(p: Palette) -> list[tuple[str, str, float]]:
    """Every pair of a palette that is too weak, with its contrast."""
    pairs = ((t, g, contrast(getattr(p, t), getattr(p, g))) for t, g in PAIRS)
    return [(t, g, round(c, 2)) for t, g, c in pairs if c < MIN_CONTRAST]


def _towards(value: str, end: int, share: float) -> str:
    parts = (round((c * (1 - share) + end * share) * 255) for c in _rgb(value))
    return "#" + "".join(f"{x:02X}" for x in parts)


def readable(value: str, grounds: list[str]) -> str:
    """The nearest darker or lighter shade of ``value`` that can be read on all of these; "" when there is none."""
    for step in range(21):
        for end in (0, 1):
            shade = _towards(value, end, step / 20)
            if all(contrast(shade, g) >= MIN_CONTRAST for g in grounds):
                return shade
    return ""


def mended(p: Palette) -> Palette | None:
    """The palette with every weak text colour moved just far enough; None when a ground makes that impossible."""
    if broken(p):
        return None
    changes: dict[str, str] = {}
    for role in dict.fromkeys(t for t, _, _ in unreadable(p)):
        grounds = [getattr(p, g) for t, g in PAIRS if t == role]
        changes[role] = readable(getattr(p, role), grounds)
        if not changes[role]:
            return None
    return p.model_copy(update=changes)


def hue_apart(value: str, others: list[str]) -> float | None:
    """How far a colour lies from the nearest of the others on the colour circle, 0 to 180. None when it or all others
    are greys: a grey fits everywhere."""
    h, _, s = colorsys.rgb_to_hls(*_rgb(value))
    if s < GREY:
        return None
    seen = [colorsys.rgb_to_hls(*_rgb(o)) for o in others if is_hex(o)]
    hues = [x[0] for x in seen if x[2] >= GREY]
    if not hues:
        return None
    return min(min(abs(h - o), 1 - abs(h - o)) for o in hues) * 360
