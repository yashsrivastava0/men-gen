"""spec.book.judge_book: one judge for a whole book. It lives here, not in the agent's registry: it judges the agent."""

from __future__ import annotations

from pathlib import Path

from evals.spec_book.judge_book.mock import NOT_JUDGED, handle
from evals.spec_book.judge_book.schema import CRITERIA, JudgeIn, JudgeOut
from mde_contracts.gateway import CallSpec
from mde_spec_agent.calls.base import SpecCallSpec


def whole(given: JudgeIn, out: JudgeOut) -> list[str]:
    errors: list[str] = []
    seen = [v.criterion for v in out.verdicts]
    errors += [f"{c}: needs exactly one verdict" for c in CRITERIA if seen.count(c) != 1]
    known = set(given.numbers)
    for v in out.verdicts:
        if not 0 <= v.score <= 1:
            errors.append(f"{v.criterion}: the score is between 0 and 1")
        errors += [f"{v.criterion}: {r} is no record of the sample" for r in v.records if r not in known]  # fmt: skip
        if not v.passed and not v.records and v.reason != NOT_JUDGED:
            errors.append(f"{v.criterion}: a fail names the records it means")
    return errors[:20]


CALL: SpecCallSpec[JudgeIn, JudgeOut] = SpecCallSpec(
    spec=CallSpec(
        id="spec.book.judge_book",
        version=1,
        input_model=JudgeIn,
        output_model=JudgeOut,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route="deep",
        reasoning_effort="medium",
        max_output_tokens=8000,
        mock_handler="evals.spec_book.judge_book.mock:handle",
        untrusted_inputs=("package", "sample", "left_out"),
        cacheable=False,
        repair=True,
        fallback="spec.book.judge_book",
    ),
    kind="BOOK-JUDGE-BOOK",
    timeout_s=300.0,
    fallback=handle,
    validators=(whole,),
)
