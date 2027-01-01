"""A failed step is never silent: which parts of a Brief were written by the code alone.

A call that fails, times out or is refused by a money cap still answers, from its plain fallback. The person has to know
that, so the turn notes every such call, and the Brief keeps the parts it touched (``meta.basic_parts``, outside the
hash). The approval page names them and offers to write the package again.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field

# call id -> the part of the app a person would recognise. A call that is not listed changes nothing they could miss.
PART_OF: dict[str, str] = {
    "cmp.package_outline": "outline",
    "cmp.package_slice": "screens",
    "cmp.package_shared": "shared",
    "cmp.package_read": "second_read",
    "cmp.package_repair": "repair",
    "cmp.package_change": "change",
    "cmp.package_text": "change",
    "cmp.propose_look": "look",
    "cmp.propose_features": "features",
    "cmp.plan_questions": "questions",
    "cmp.audit_questions": "questions",
    "cmp.situate": "answers",
    "cmp.understand_turn": "answers",
    "cmp.decide_answers": "answers",
    "cmp.answer": "answers",
    "cmp.read_chunk": "documents",
    "cmp.merge_claims": "documents",
    "cmp.compile_brief": "summary",
}
# the writer's own names for its calls (``package_write.Run.call``): it also notes calls that were never sent
WRITER_NAMES: dict[str, str] = {
    "outline": "outline",
    "slice": "screens",
    "shared": "shared",
    "read": "second_read",
    "repair": "repair",
}
PACKAGE_PARTS: tuple[str, ...] = tuple(
    WRITER_NAMES.values()
)  # writing the package again redoes these
CLEARED_BY_SUCCESS = frozenset({*PACKAGE_PARTS, "look", "change"})

MONEY = "money"  # a cap on spending was reached: trying again would fail the same way
FAILED = "failed"


def why(reason: str) -> str:
    return MONEY if "budget" in reason.casefold() else FAILED


@dataclass
class TurnCalls:
    """What the calls of one turn did."""

    failed: dict[str, str] = field(default_factory=dict)  # part -> MONEY | FAILED
    worked: set[str] = field(default_factory=set)

    def record(self, spec_id: str, outcome: str, reason: str) -> None:
        part = PART_OF.get(spec_id)
        if part is None:
            return
        if outcome in ("fallback", "error"):
            self.fail(part, why(reason))
        else:
            self.worked.add(part)

    def fail(self, part: str, kind: str = FAILED) -> None:
        if kind == MONEY or part not in self.failed:
            self.failed[part] = kind

    def not_sent(self, notes: list[str]) -> None:
        """``"slice: too long: ..."``: the writer's notes of the calls the code answered."""
        for note in notes:
            name, _, reason = note.partition(": ")
            if part := WRITER_NAMES.get(name):
                self.fail(part, why(reason))


def merged(before: Mapping[str, str], calls: TurnCalls) -> dict[str, str]:
    """The basic parts after a turn: a part that now worked everywhere is no longer basic, a failed one is."""
    kept = {
        part: kind
        for part, kind in before.items()
        if not (part in CLEARED_BY_SUCCESS and part in calls.worked)
    }
    return {**kept, **calls.failed}


__all__ = [
    "FAILED",
    "MONEY",
    "PACKAGE_PARTS",
    "PART_OF",
    "TurnCalls",
    "merged",
    "why",
]
