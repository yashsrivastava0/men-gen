"""spec.book.judge: judge ideas, looks, layouts or touches somebody else wrote."""

from __future__ import annotations

from collections import Counter

from mde_spec_agent.lanes.book.judge.mock import handle
from mde_spec_agent.lanes.book.judge.schema import JudgeIn, JudgeOut
from mde_spec_agent.lanes.book.maker import make


def one_verdict_each(given: JudgeIn, out: JudgeOut) -> list[str]:
    seen = Counter(v.label for v in out.verdicts)
    errors = [f"verdicts: {x} has none" for x in given.labels if not seen[x]]
    errors += [f"verdicts: {x} is no label you were given" for x in seen if x not in given.labels]
    errors += [f"verdicts: {x} has {n}" for x, n in seen.items() if n > 1 and x in given.labels]
    for v in out.verdicts:
        if not v.keep and len(v.reason.split()) < 4:
            errors.append(f"{v.label} goes back without a reason its writer can act on")
    return errors


CALL = make(
    "judge",
    version=1,
    given=JudgeIn,
    answer=JudgeOut,
    route="standard",
    effort="medium",
    untrusted=("character", "items"),
    fallback=handle,
    validators=(one_verdict_each,),
)
