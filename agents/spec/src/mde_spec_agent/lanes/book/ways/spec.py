"""spec.book.ways: the address of every screen, shared state, and the behaviour everywhere."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.ways.mock import handle
from mde_spec_agent.lanes.book.ways.schema import TOPICS, WaysIn, WaysOut


def asked_screens(given: WaysIn) -> list[str]:
    if given.stands and not given.write_for:
        return []
    return given.write_for or re.findall(r"^(SCR-\d+) “", given.screens, re.M)


def every_screen(given: WaysIn, out: WaysOut) -> list[str]:
    asked = asked_screens(given)
    have = {r.screen for r in out.routes}
    errors = [f"{s}: its route is missing" for s in asked if s not in have]
    errors += [f"{s}: no route was asked for" for s in sorted(have - set(asked))]
    errors += [f"{r.screen}: back says nothing" for r in out.routes if not r.back.strip()]
    if not given.whole_app:
        return errors
    if given.stands:
        named = {*re.findall(r"^- name: (\S+)", given.stands, re.M), *(s.name for s in out.shared)}
        lost = sorted({f.shared for f in out.shared_fields} - named)
        return errors + (
            [f"shared_fields belong to no shared state: {', '.join(lost)}"] if lost else []
        )
    said = {e.topic for e in out.everywhere if e.text.strip()}
    errors += [f"everywhere: the topic {t} is missing" for t in TOPICS if t not in said]
    named = {s.name for s in out.shared}
    if "signs in:" in given.people and "me" not in named:
        errors.append("shared: people sign in, so the shared state me is missing")
    lost = sorted({f.shared for f in out.shared_fields} - named)
    if lost:
        errors.append(f"shared_fields belong to no row in shared: {', '.join(lost)}")
    return errors


CALL = make(
    "ways",
    version=1,
    given=WaysIn,
    answer=WaysOut,
    route="deep",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=(
        "screens",
        "people",
        "things",
        "shared",
        "rules",
        "settled",
        "messages",
        "offline",
        "holes",
        "faults",
        "stands",
        "research",
    ),
    fallback=handle,
    validators=(every_screen, sources_hold),
    # a cheap model thinks far into its cap on the big app-wide calls (live run A, 2027-01-01)
    max_output_tokens=40000,
)
