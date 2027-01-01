"""spec.book.builder_check: the critic: what must I still make up, what ties my hands. It never wrote a sheet."""

from __future__ import annotations

from mde_spec_agent.lanes.book.builder_check.mock import handle
from mde_spec_agent.lanes.book.builder_check.schema import BuilderCheckIn, BuilderCheckOut
from mde_spec_agent.lanes.book.maker import make


def about_these(given: BuilderCheckIn, out: BuilderCheckOut) -> list[str]:
    errors = [
        f"{r.screen!r} is none of the screens you were given ({', '.join(given.screens)})"
        for r in out.questions
        if r.screen not in given.screens
    ]
    told = {r.question.strip() for r in out.still}
    errors += [f"{q} has no row in still" for q in given.asked if q not in told]
    return list(dict.fromkeys(errors))


CALL = make(
    "builder_check",
    version=1,
    given=BuilderCheckIn,
    answer=BuilderCheckOut,
    route="standard",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="high",
    untrusted=(
        "order",
        "sheets",
        "names",
        "everywhere",
        "rules",
        "decisions",
        "already_found",
        "before",
    ),
    fallback=handle,
    validators=(about_these,),
    # reasoning counts against this; at "high" a small cap is filled before the answer starts
    max_output_tokens=40000,
)
