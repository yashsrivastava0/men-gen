"""Store reviews as one page of plain lines, so they go through the page pool like every other page and can be read back.

``render`` is used by the reader that loads them, ``parse`` by whoever counts them. One review is one line:
``4 stars, 2026-05-20: The title. The text``.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date

_LINE = re.compile(r"^([1-5]) stars?, (\d{4}-\d{2}-\d{2}|undated): (.*)$")


@dataclass(frozen=True)
class Review:
    stars: int
    when: date | None
    text: str  # title and text, on one line


def render(reviews: Iterable[Review]) -> str:
    return "\n".join(
        f"{r.stars} stars, {r.when.isoformat() if r.when else 'undated'}: {' '.join(r.text.split())}"
        for r in reviews
    )


def parse(text: str) -> list[Review]:
    out: list[Review] = []
    for line in text.splitlines():
        if m := _LINE.match(line.strip()):
            when = None if m[2] == "undated" else date.fromisoformat(m[2])
            out.append(Review(int(m[1]), when, m[3].strip()))
    return out
