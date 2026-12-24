"""What the sheets beside the screens share: decisions and "not needed" lines added by code."""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book import Finding, NotNeeded
from mde_spec_core.book.book import put
from mde_spec_core.book.works import Decision


def add_decision(
    run: BookRun,
    question: str,
    decision: str,
    reason: str,
    *,
    about: Sequence[str] = (),
    kind: str = "gap",
    show: bool = False,
    lines: Sequence[str] = (),
) -> str:
    """One decision, once: the same question about the same things keeps its number."""
    for d in run.book.decisions:
        if d.question == question and d.about == list(about):
            put(run.book.decisions, d.model_copy(update={"decision": decision, "reason": reason, "show": show}))  # fmt: skip
            return d.id
    taken = {d.id for d in run.book.decisions}
    number = next(f"DEC-{n:03d}" for n in range(1, len(taken) + 2) if f"DEC-{n:03d}" not in taken)
    put(
        run.book.decisions,
        Decision(
            id=number,
            kind=kind,  # type: ignore[arg-type]
            question=question,
            decision=decision,
            reason=reason,
            about=list(about),
            show=show,
            origin="decided",
            from_lines=list(lines),
        ),
    )
    return number


def add_not_needed(run: BookRun, rows: Iterable[tuple[str, str]]) -> None:
    known = {x.id for x in run.book.lines}
    have = {(x.what, x.because) for x in run.book.not_needed}
    for line, because in rows:
        if line in known and because and (line, because) not in have:
            run.book.not_needed.append(NotNeeded(what=line, because=because))
            have.add((line, because))


def wanted_of(findings: Iterable[Finding], call: str) -> dict[str, list[str]]:
    """``{what: [the findings in words]}`` of the orders of one call."""
    out: dict[str, list[str]] = {}
    for f in findings:
        name, _, what = f.order.partition(":")
        if name == call:
            out.setdefault(what, []).append(f"{f.what} {f.fix}".strip())
    return dict(sorted(out.items()))
