"""spec.book.loosen: split fact and form of each line, choose the kind of each screen."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import figures, given_lines, ids_in
from mde_spec_agent.lanes.book.loosen.mock import handle
from mde_spec_agent.lanes.book.loosen.schema import LoosenIn, LoosenOut
from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_core.vocab import screen_types

_QUOTED = re.compile(r"“[^”]*”")


def every_screen(given: LoosenIn, out: LoosenOut) -> list[str]:
    """One kind out of the list and a job for each screen; no screen that was not asked for."""
    kinds = set(screen_types())
    asked = [p.split(" ", 1)[0] for p in ("\n" + given.screens).split("\n== ")[1:]]
    said = {k.screen: k.kind for k in out.kinds}
    errors = [f"{s}: a row in kinds is missing" for s in asked if s not in said]
    errors += [
        f"{s}: {k!r} is no kind of the list"
        for s, k in said.items()
        if s in asked and k not in kinds
    ]
    jobs = {f.screen for f in out.facts if f.topic == "job"}
    errors += [f"{s}: a fact with topic job is missing" for s in asked if s not in jobs]
    other = {x.screen for x in (*out.facts, *out.forms, *out.kinds)} - set(asked)
    return errors + [f"{s} was not asked for" for s in sorted(other)]


def lost_lines(given: LoosenIn, out: LoosenOut) -> dict[str, str]:
    """``{line: what is wrong}`` for lines no row rests on, and lines whose number stands in no row that rests on them.
    Numbers inside quoted sentences are examples and do not count."""
    rests: dict[str, list[str]] = {}
    for row in (*out.facts, *out.forms):
        for n in row.from_lines:
            rests.setdefault(n.strip(), []).append(row.text)
    dropped = {n.strip() for d in out.not_needed for n in d.lines}
    wrong: dict[str, str] = {}
    for x in given_lines(given.screens):
        if ids_in(x.id, "WRD", "RUL", "CHK", "MSG") or (x.id in dropped and x.mark != "said"):
            continue
        if x.id not in rests:
            wrong[x.id] = f"is in no row: “{x.whole[:120]}”"
            continue
        have = set(figures(" ".join(rests[x.id])))
        gone = [f for f in dict.fromkeys(figures(_QUOTED.sub(" ", x.whole))) if f not in have]
        if gone:
            wrong[x.id] = f"lost its {', '.join(gone)}; write the fact with its numbers"
    return wrong


def nothing_lost(given: LoosenIn, out: LoosenOut) -> list[str]:
    """One or two forgotten lines are put back whole by code (``step_backbone``); more than that is asked again."""
    wrong = lost_lines(given, out)
    lines = len(given_lines(given.screens))
    return [f"{k} {v}" for k, v in wrong.items()] if len(wrong) > max(2, lines // 20) else []


CALL = make(
    "loosen",
    version=1,
    given=LoosenIn,
    answer=LoosenOut,
    route="standard",
    effort="medium",
    untrusted=("screens", "faults"),
    fallback=handle,
    validators=(every_screen, nothing_lost, sources_hold),
)
