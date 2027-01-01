"""References: the apps a message names.

* A reference the user names ("like Swiggy") is stored as ``assumed``, so it can never be Locked on a mention alone.
* "I own Swiggy" names a business as the user's OWN (DC-12): a notice says it is checked before it is treated as one.
* "Exactly like Zomato, same logo" (IN-12): say ONCE that only patterns are borrowed, never logo, copy or screens.

Pure functions over plain values; the cue phrases are data in ``flows.yaml``.
"""

from __future__ import annotations

import re
from functools import lru_cache

from pydantic import JsonValue

from mde_compass.engine.flows import data
from mde_compass.engine.language import normalize

SLOT = "scope.references"
_WORD = r"[A-Z][\w'’-]{1,30}"
_BRAND = rf"({_WORD}(?:\s{{1,3}}{_WORD}){{0,2}})"


@lru_cache(maxsize=1)
def _own_regex() -> re.Pattern[str]:
    cues = sorted(data.phrases("references", "own_business_cues"), key=len, reverse=True)
    alt = "|".join(re.escape(c) for c in cues)
    # the cue is matched case-insensitively on the original text, the brand needs capital letters
    return re.compile(rf"(?<!\w)(?i:{alt})\s{{1,4}}{_BRAND}")


@lru_cache(maxsize=1)
def _stop() -> frozenset[str]:
    return frozenset(data.phrases("references", "brand_stop") + data.phrases("languages"))


def own_business(text: str) -> tuple[str, str] | None:
    """(brand, quote) when the text names a business as the user's own ("I own Swiggy"), else None."""
    m = _own_regex().search(text[: data.SCAN_LIMIT])
    if m is None:
        return None
    brand = m.group(1).strip()
    words = [w for w in brand.split() if normalize(w) not in _stop()]
    if not words:
        return None
    return " ".join(words), m.group(0).strip()[:200]


def exact_copy_cue(text: str) -> bool:
    """The user wants something 'exactly like' a brand (logo, screens, copy), which we never copy."""
    return data.find_phrase(text, data.phrases("references", "exact_cues")) is not None


def labels_in(value: JsonValue) -> list[str]:
    """The reference names a value of the slot holds (``[{"label": "Swiggy"}]``, ``"Swiggy"``, ``["Swiggy"]``)."""
    items = value if isinstance(value, list) else [value]
    out: list[str] = []
    for item in items:
        label = item.get("label") if isinstance(item, dict) else item
        if isinstance(label, str) and label.strip():
            out.append(label.strip())
    return out
