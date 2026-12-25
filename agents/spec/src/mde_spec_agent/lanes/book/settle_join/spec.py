"""spec.book.settle_join: what two orders settled about the same thing becomes one."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.settle_join.mock import handle
from mde_spec_agent.lanes.book.settle_join.schema import SettleJoinIn, SettleJoinOut


def every_pair(given: SettleJoinIn, out: SettleJoinOut) -> list[str]:
    labels = {p: set(rest) for p, *rest in (x.split() for x in given.names)}
    rows = {r.pair.strip(): r for r in out.pairs}
    errors = [f"{p} has no answer" for p in labels if p not in rows]
    for p, r in rows.items():
        if p not in labels:
            errors.append(f"there is no pair {p}")
        elif r.verdict != "different" and r.keep.strip() not in labels[p]:
            errors.append(f"{p}: keep has to be one of {' and '.join(sorted(labels[p]))}")
        elif r.verdict == "contradiction" and not r.reason.strip():
            errors.append(f"{p}: a contradiction needs a reason")
    return errors


CALL = make(
    "settle_join",
    version=1,
    given=SettleJoinIn,
    answer=SettleJoinOut,
    route="standard",
    effort="medium",
    untrusted=("pairs", "lines"),
    fallback=handle,
    validators=(every_pair,),
    max_output_tokens=12000,
)
