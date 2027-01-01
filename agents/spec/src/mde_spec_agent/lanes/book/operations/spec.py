"""spec.book.operations: the server calls of a few things and screens, and the names writers ask for between two waves."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import camel
from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.operations.mock import MOVE, handle
from mde_spec_agent.lanes.book.operations.schema import OperationsIn, OperationsOut
from mde_spec_agent.lanes.book.origins import sources_hold

LOST_MOST = 2  # so many changes without a call are written by code, more are asked for again


def lost_moves(given: OperationsIn, out: OperationsOut) -> list[tuple[str, str, str, str]]:
    """Changes a button makes that no call carries out: ``(number, state before, screen, button)``."""
    done = {m.strip() for c in out.calls for m in c.moves}
    return [(n, frm, screen, button) for n, frm, _to, screen, button in MOVE.findall(f"{given.things}\n{given.moves}") if n not in done]  # fmt: skip


def every_change(given: OperationsIn, out: OperationsOut) -> list[str]:
    if given.task != "area" or given.faults:
        return []
    lost = lost_moves(given, out)
    if len(lost) <= LOST_MOST:
        return []
    said = "; ".join(f"{n} ({screen}: {button})" for n, _, screen, button in lost)
    return [f"No call carries out these changes of state: {said}"]


def calls_hold(given: OperationsIn, out: OperationsOut) -> list[str]:
    """Rows of a call that nobody wrote; names twice. Everything smaller is joined by code."""
    names = [camel(c.name) for c in out.calls]
    twice = sorted({n for n in names if names.count(n) > 1})
    errors = [f"{n}: this name stands for two calls" for n in twice]
    known = {*names, *re.findall(r"^(\w+) (?:GET|POST|PUT|PATCH|DELETE) ", f"{given.calls}\n{given.standard}", re.M)}  # fmt: skip
    lost = sorted({r.call for r in (*out.ins, *out.outs, *out.errors)} - known - {c.name for c in out.calls})  # fmt: skip
    if lost:
        errors.append(f"Values or errors belong to calls that have no row in calls: {', '.join(lost)}")  # fmt: skip
    return errors


def every_request(given: OperationsIn, out: OperationsOut) -> list[str]:
    if given.task != "requests":
        return []
    asked = re.findall(r"^(REQ-\d+) ", given.requests, re.M)
    have = {a.request for a in out.answers if a.name.strip()}
    return [f"{r}: no name was given" for r in asked if r not in have]


CALL = make(
    "operations",
    version=1,
    given=OperationsIn,
    answer=OperationsOut,
    route="deep",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=(
        "things",
        "moves",
        "others",
        "screens",
        "buttons",
        "routes",
        "shared",
        "people",
        "rules",
        "settled",
        "standard",
        "taken",
        "calls",
        "codes",
        "requests",
        "faults",
        "research",
    ),
    fallback=handle,
    validators=(every_change, calls_hold, every_request, sources_hold),
    # a cheap model thinks far into its cap on the big app-wide calls (live run A, 2027-01-01)
    max_output_tokens=40000,
)
