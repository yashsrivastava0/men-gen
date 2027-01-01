"""spec.book.paths: path sheets with every branch."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.paths.mock import handle
from mde_spec_agent.lanes.book.paths.schema import PathsIn, PathsOut

_HEAD = re.compile(r"^== (FLW-\d+) ", re.MULTILINE)
_STEP = re.compile(r"^(FLW-\d+)\.step\.(\d+) ", re.MULTILINE)
_WHAT_IF = re.compile(r"^(FLW-\d+\.what_if\.\d+) ", re.MULTILINE)


def whole(given: PathsIn, out: PathsOut) -> list[str]:
    errors: list[str] = []
    wanted = _HEAD.findall(given.paths)
    have = [p.path for p in out.paths]
    errors += [f"{p}: needs one row in `paths`" for p in wanted if have.count(p) != 1]
    errors += [f"{p}: is no path you were given" for p in have if p not in wanted]
    screens = set(given.known_screens)
    for p in wanted:
        given_steps = [int(n) for path, n in _STEP.findall(given.paths) if path == p]
        mine = [s for s in out.steps if s.path == p]
        kept = [s.package_step for s in mine if s.package_step]
        if kept != given_steps:
            errors.append(f"{p}: keep every step of the package once and in its order (package_step 1 to {len(given_steps)}); added steps have 0")  # fmt: skip
        errors += [f"{p}: an added step on {s.screen} needs a reason" for s in mine if not s.package_step and not s.reason]  # fmt: skip
        for b in out.branches:
            if b.path == p and not 0 <= b.at <= len(mine):
                errors.append(f"{p}: the branch “{b.case[:60]}” leaves from step {b.at}, the path has {len(mine)} steps")  # fmt: skip
    if screens:
        errors += [f"step of {s.path}: {s.screen} is no screen of the app" for s in out.steps if s.screen not in screens]  # fmt: skip
        errors += [f"branch of {b.path}: {b.leads_to} is no screen of the app" for b in out.branches if b.leads_to and b.leads_to not in screens]  # fmt: skip
    used = {n for b in out.branches for n in b.from_lines} | {x.line for x in out.not_needed}
    errors += [f"{n}: make a branch for this line, or list it in not_needed" for n in _WHAT_IF.findall(given.paths) if n not in used]  # fmt: skip
    return errors[:20]


CALL = make(
    "paths",
    version=1,
    given=PathsIn,
    answer=PathsOut,
    route="standard",
    effort="medium",
    untrusted=("paths", "screens", "rules", "names", "around", "refused", "questions", "research"),
    fallback=handle,
    validators=(whole, sources_hold),
)
