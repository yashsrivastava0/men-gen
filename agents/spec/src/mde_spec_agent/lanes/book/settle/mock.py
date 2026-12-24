"""The answer without a model: each open point gets its safe stand-in, each find its place, each case of a feature a fact on
the feature's first screen. Nothing is judged and nothing invented."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import given_lines
from mde_spec_agent.lanes.book.loosen.schema import DropRow, Topic
from mde_spec_agent.lanes.book.settle.schema import AddedFactRow, DecisionRow, SettleIn, SettleOut

_POINT = re.compile(r"^(CHK-\d+) (.*?) (Open; until then|The user answered): (.*)$")
_LOOK_UP = re.compile(r"^(RR-\d+) (.*?)(?: Research answers in (\S+): (.*))?$")
CARRIED: dict[str, Topic] = {
    "what_if": "moment",
    "follows": "rule",
    "other_side": "rule",
    "done_when": "rule",
}
UNREAD = (
    "Written without a model: taken to be said by the screens, rules and things of this feature."
)


def handle(given: SettleIn) -> SettleOut:
    first: dict[str, str] = {}  # feature -> its first screen
    for line in given.screens.splitlines():
        if line.startswith("== SCR-"):
            for f in re.findall(r"FTR-\d+", line):
                first.setdefault(f, line.split(" ", 2)[1])
    out = SettleOut()
    rest: list[str] = []
    for x in given_lines(given.features):
        if x.kind in CARRIED and x.record in first:
            out.facts.append(AddedFactRow(screen=first[x.record], topic=CARRIED[x.kind], text=x.whole, from_lines=[x.id, *x.words]))  # fmt: skip
        elif x.kind:
            rest.append(x.id)
    if rest:
        out.not_needed.append(DropRow(lines=rest, because=UNREAD))
    for line in given.points.splitlines():
        if m := _POINT.match(line):
            out.decisions.append(_point(m))
        elif m := _LOOK_UP.match(line):
            if m[3]:
                out.decisions.append(DecisionRow(kind="find", question=m[2], decision=m[4], about=[], from_lines=[m[1], m[3]]))  # fmt: skip
            else:
                out.not_needed.append(DropRow(lines=[m[1]], because="No research answers it yet."))
    return out


def _point(m: re.Match[str]) -> DecisionRow:
    answered = m[3] == "The user answered"
    return DecisionRow(
        kind="open",
        question=m[2],
        decision=m[4],
        about=[],
        from_lines=[m[1]],
        origin="" if answered else "open",
        stand_in="" if answered else m[4],
    )
