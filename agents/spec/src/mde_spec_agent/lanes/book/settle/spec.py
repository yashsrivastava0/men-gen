"""spec.book.settle: settle guesses, finds, contradictions and open points: decisions."""

from __future__ import annotations

from mde_spec_agent.lanes.book.backbone_text import given_lines
from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.settle.mock import handle
from mde_spec_agent.lanes.book.settle.schema import SettleIn, SettleOut


def _counts(kind: str) -> bool:
    """Code says of the lines that only name the reason of a feature that nothing is built for them."""
    return kind not in ("", "why")


def left_out(given: SettleIn, out: SettleOut) -> list[str]:
    """The lines of the features that no row rests on and that are not called not needed."""
    used = {n.strip() for d in out.not_needed for n in d.lines}
    for row in (*out.decisions, *out.rules, *out.facts):
        used.update(n.strip() for n in row.from_lines)
    return [x.id for x in given_lines(given.features) if _counts(x.kind) and x.id not in used]


def every_line(given: SettleIn, out: SettleOut) -> list[str]:
    """A few forgotten lines are found by check 1 and asked for alone; when many are missing, the order is asked again."""
    missing = left_out(given, out)
    lines = sum(_counts(x.kind) for x in given_lines(given.features))
    if len(missing) <= max(3, lines // 10):
        return []
    shown = ", ".join(missing[:60])
    return [
        f"{len(missing)} lines of the features are in no row: {shown}. Use them in a decision, rule or fact, or put them "
        "into not_needed with the number of the line that says the same."
    ]


def says_something(given: SettleIn, out: SettleOut) -> list[str]:
    if any((out.decisions, out.rules, out.facts, out.not_needed)) or not left_out(given, out):
        return []
    return [
        "The answer is empty: every line of the features ends in a decision, rule, fact or not_needed."
    ]


def what_does_not_work_says_what_it_was(given: SettleIn, out: SettleOut) -> list[str]:
    return [
        f"“{d.question}”: cannot_work needs in was what the package says"
        for d in out.decisions
        if d.kind == "cannot_work" and not d.was
    ]


CALL = make(
    "settle",
    version=1,
    given=SettleIn,
    answer=SettleOut,
    route="deep",
    # a cheap model at "high" thought until the cap, twice, before it answered (live run A, 2027-01-01)
    effort="medium",
    max_output_tokens=24000,
    untrusted=(
        "features",
        "screens",
        "rules",
        "beside",
        "other_rules",
        "things",
        "points",
        "offline",
        "words",
        "refused",
        "research",
        "faults",
    ),
    fallback=handle,
    validators=(says_something, what_does_not_work_says_what_it_was, sources_hold),
    # lines left out reach the screen writers anyway and check 1 asks for the ones nobody used
    asks_again=(every_line,),
)
