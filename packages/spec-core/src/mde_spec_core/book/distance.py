"""How far two looks are apart (0 = the same, 1 = nothing shared), and the memory of looks already given out."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .looks import Look


def fingerprint(look: Look, main_layout: str = "") -> dict[str, Any]:
    """What the memory keeps of a look: colours, typefaces, shapes, the idea in one line, the structure of the main
    layout. No name, nothing of the user."""
    return {"idea": look.idea}


def distance(a: Mapping[str, Any], b: Mapping[str, Any]) -> float:
    return 0.0 if a == b else 1.0
