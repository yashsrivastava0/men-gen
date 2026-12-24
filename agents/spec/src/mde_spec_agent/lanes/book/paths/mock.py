"""The answer without a model: the steps, "what if" and "done when" lines of the package as they stand, nothing added."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.paths.schema import (
    BranchRow,
    DoneRow,
    PathRow,
    PathsIn,
    PathsOut,
    StepRow,
)

_HEAD = re.compile(r"^== (FLW-\d+) ")
_STEP = re.compile(r"^(FLW-\d+)\.step\.(\d+) \[\w+\] (SCR-\d+): (.*)$")
_LINE = re.compile(r"^(FLW-\d+)\.(what_if|done_when)\.\d+ \[\w+\] (.*)$")


def handle(given: PathsIn) -> PathsOut:
    out = PathsOut()
    for line in given.paths.splitlines():
        if head := _HEAD.match(line):
            out.paths.append(PathRow(path=head[1], starts="", left_half_way="", others_see=""))
        elif step := _STEP.match(line):
            path, n, screen, text = step.groups()
            out.steps.append(
                StepRow(
                    path=path,
                    package_step=int(n),
                    screen=screen,
                    action="",
                    does=text,
                    hands_over="",
                    worries="",
                    reason="",
                )  # fmt: skip
            )
        elif other := _LINE.match(line):
            path, kind, rest = other.groups()
            number = line.split(" ", 1)[0]
            if kind == "what_if":
                case, sep, way = rest.partition(": ")
                out.branches.append(
                    BranchRow(
                        path=path,
                        at=0,
                        case=case if sep else rest,
                        way_out=way,
                        leads_to="",
                        from_lines=[number],
                    )  # fmt: skip
                )
            else:
                out.done_when.append(DoneRow(path=path, text=rest, from_lines=[number]))
    return out
