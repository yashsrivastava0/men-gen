"""The answer without a model: nobody judged, so everything stays, up to the number that may."""

from __future__ import annotations

from collections import Counter

from mde_spec_agent.lanes.book.judge.schema import JudgeIn, JudgeOut, VerdictRow


def handle(given: JudgeIn) -> JudgeOut:
    seen: Counter[str] = Counter()
    out = []
    for label in given.labels:
        group = label.partition("-")[0]
        seen[group] += 1
        stays = not given.keep or seen[group] <= given.keep
        out.append(VerdictRow(label=label, would_also_fit="", nearest="", failed=[], keep=stays, place=seen[group], reason="" if stays else "more were written than are needed"))  # fmt: skip
    return JudgeOut(verdicts=out)
