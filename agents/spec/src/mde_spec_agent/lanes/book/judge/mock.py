"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.judge.schema import JudgeIn, JudgeOut


def handle(given: JudgeIn) -> JudgeOut:
    return JudgeOut()
