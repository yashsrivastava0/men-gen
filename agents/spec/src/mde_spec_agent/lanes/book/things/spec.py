"""spec.book.things: typed fields, states and moves, formulas of up to five things."""

from __future__ import annotations

from mde_spec_agent.lanes.book.backbone_text import given_lines, ids_in
from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.things.mock import handle
from mde_spec_agent.lanes.book.things.schema import ThingsIn, ThingsOut


def asked_things(given: ThingsIn) -> list[str]:
    return ids_in("\n".join(x for x in given.things.splitlines() if x.startswith("== ")), "ENT")


def lost_details(given: ThingsIn, out: ThingsOut) -> list[str]:
    """Details and states of the package that no row rests on."""
    used = {n.strip() for d in out.not_needed for n in d.lines}
    for row in (*out.fields, *out.states, *out.moves):
        used.update(n.strip() for n in row.from_lines)
    return [x.id for x in given_lines(given.things) if x.kind in ("detail", "state") and x.id not in used]  # fmt: skip


def every_thing(given: ThingsIn, out: ThingsOut) -> list[str]:
    """What only a new answer can put right. Wrong formulas, states without a way out and the like are found on the records
    by the checks and asked for alone, thing by thing (``backbone_things``)."""
    asked = asked_things(given)
    have = {t.thing for t in out.things}
    errors = [f"{t}: a row in things is missing" for t in asked if t not in have]
    rows = (*out.things, *out.fields, *out.states, *out.moves)
    errors += [f"{t} was not asked for" for t in sorted({r.thing for r in rows} - set(asked))]
    with_fields = {f.thing for f in out.fields}
    errors += [f"{t}: it has no field" for t in asked if t in have and t not in with_fields]
    lost = lost_details(given, out)
    if len(lost) > max(2, len(asked)):
        errors.append(f"These lines are in no field, state or change: {', '.join(lost)}")
    return errors


CALL = make(
    "things",
    version=1,
    given=ThingsIn,
    answer=ThingsOut,
    route="deep",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=(
        "things",
        "others",
        "rules",
        "settled",
        "buttons",
        "messages",
        "people",
        "faults",
        "now",
        "research",
    ),
    fallback=handle,
    validators=(every_thing, sources_hold),
    # a cheap model thinks far into its cap on the big app-wide calls (live run A, 2027-01-01)
    max_output_tokens=32000,
)
