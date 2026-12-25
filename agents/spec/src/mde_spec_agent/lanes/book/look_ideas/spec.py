"""spec.book.look_ideas: three ideas for a look from one starting point."""

from __future__ import annotations

from mde_spec_agent.lanes.book.look_ideas.mock import handle
from mde_spec_agent.lanes.book.look_ideas.schema import LookIdeasIn, LookIdeasOut
from mde_spec_agent.lanes.book.maker import make


def as_many_as_asked(given: LookIdeasIn, out: LookIdeasOut) -> list[str]:
    errors = []
    if len(out.ideas) != given.want:
        errors.append(f"ideas: {given.want} are asked for, you gave {len(out.ideas)}")
    names = [i.name.casefold().strip() for i in out.ideas]
    errors += [f"ideas: the name {n!r} stands twice" for n in dict.fromkeys(names) if names.count(n) > 1]  # fmt: skip
    if given.rule and any(i.nearness == "bolder" for i in out.ideas):
        errors.append("ideas: the person's choice is a rule, so no idea may be bolder than it")
    return errors


CALL = make(
    "look_ideas",
    version=1,
    given=LookIdeasIn,
    answer=LookIdeasOut,
    route="deep",
    effort="high",
    untrusted=("character", "screens", "chosen", "research", "rejected", "kept", "others_have"),
    fallback=handle,
    validators=(as_many_as_asked,),
)
