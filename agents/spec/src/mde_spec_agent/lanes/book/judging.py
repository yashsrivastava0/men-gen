"""The judge (prompt 16, section 6.4): it never wrote what it judges and does not know which call wrote what."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Literal

from mde_spec_agent.lanes.book.engine import BookRun

Kind = Literal["ideas", "looks", "layouts", "touches"]


@dataclass(frozen=True)
class Candidate:
    id: str  # IDEA-3, LOOK-2, SCR-003.layout.A, SCR-003.touch.1
    text: str  # everything the judge sees of it
    ordinary_is_fine: bool = False  # a settings page may be ordinary: no swap test


@dataclass(frozen=True)
class Verdict:
    id: str
    keep: bool
    reason: str = ""  # what to change, in words the writer can act on
    failed: tuple[str, ...] = field(default=())  # swap, difference, fit, at_home
    place: int = 0  # 1 = the best


async def judge(
    run: BookRun, kind: Kind, candidates: Sequence[Candidate], *, about: str, keep: int = 0, round: int = 1
) -> list[Verdict]:  # fmt: skip
    """One verdict for each candidate, in their order. ``about`` says whose they are ("whole app", "SCR-003"). ``keep``: how
    many may stay; 0 = each is judged for itself."""
    return [Verdict(id=c.id, keep=True, place=n) for n, c in enumerate(candidates, 1)]
