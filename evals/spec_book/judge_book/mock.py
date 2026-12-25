"""Without a model there is no judgement: every criterion is "not judged", never a made-up score."""

from __future__ import annotations

from evals.spec_book.judge_book.schema import CRITERIA, JudgeIn, JudgeOut, Verdict

NOT_JUDGED = "not judged: no model was asked"


def handle(given: JudgeIn) -> JudgeOut:
    return JudgeOut(
        verdicts=[
            Verdict(criterion=c, score=0.0, passed=False, reason=NOT_JUDGED)  # type: ignore[arg-type]
            for c in CRITERIA
        ]
    )
