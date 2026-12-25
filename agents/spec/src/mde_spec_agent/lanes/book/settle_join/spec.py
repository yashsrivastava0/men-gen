"""spec.book.settle_join: what two orders settled about the same thing becomes one."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.settle_join.mock import handle
from mde_spec_agent.lanes.book.settle_join.schema import SettleJoinIn, SettleJoinOut


def every_pair(given: SettleJoinIn, out: SettleJoinOut) -> list[str]:
    pairs = {p: set(rest) for p, *rest in (x.split() for x in given.pairs)}
    labels = {x for two in pairs.values() for x in two}
    errors: list[str] = []
    seen: list[str] = []
    for r in out.joins:
        name = " ".join(r.texts)
        errors += [f"there is no text {x}" for x in r.texts if x not in labels]
        if r.keep not in r.texts:
            errors.append(f"{name}: keep has to be one of its texts")
        if (len(r.texts) == 1) != (r.verdict == "changed"):
            errors.append(f"{name}: one text is changed, two or more become one")
        if r.verdict != "same" and not r.reason.strip():
            errors.append(f"{name}: {r.verdict} needs a reason")
        if r.verdict == "changed" and not (r.text.strip() or r.until_then.strip()):
            errors.append(f"{name}: changed needs the new wording")
        seen += r.texts
    errors += [f"{x} stands in two joins: put all its texts into one" for x in sorted({x for x in seen if seen.count(x) > 1})]  # fmt: skip
    together = [set(r.texts) for r in out.joins]
    errors += [f"{p} has no answer: join its texts or put it into different" for p, two in pairs.items() if p not in out.different and not any(two <= t for t in together)]  # fmt: skip
    return errors


CALL = make(
    "settle_join",
    version=1,
    given=SettleJoinIn,
    answer=SettleJoinOut,
    route="standard",
    effort="medium",
    untrusted=("texts", "lines"),
    fallback=handle,
    validators=(every_pair,),
    max_output_tokens=12000,
)
