"""spec.book.look: one complete look."""

from __future__ import annotations

from mde_spec_agent.lanes.book.look.mock import handle
from mde_spec_agent.lanes.book.look.schema import LookIn, LookOut
from mde_spec_agent.lanes.book.maker import make


def can_be_built(given: LookIn, out: LookOut) -> list[str]:
    """Only what makes the answer unusable: a missing first pair or parts told twice. All else code completes, or it comes
    back as a question of the second writing (``look/build.py``)."""
    errors = []
    roles = {r.role for r in out.fonts if r.pair == "first"}
    for role in ("title", "body"):
        if role not in roles:
            errors.append(f"fonts: the first pair has no row for {role}")
    parts = [p.part for p in out.parts]
    errors += [f"parts: {p} is described twice" for p in dict.fromkeys(parts) if parts.count(p) > 1]
    if not out.idea.strip():
        errors.append("idea: it is empty")
    return errors


CALL = make(
    "look",
    version=1,
    given=LookIn,
    answer=LookOut,
    route="deep",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    # a cheap model thinks far into its cap on the big app-wide calls (live run A, 2027-01-01)
    max_output_tokens=32000,
    untrusted=(
        "character",
        "chosen",
        "idea",
        "advice",
        "screens",
        "places",
        "others",
        "palette",
        "languages",
        "letters",
        "stay_away",
        "before",
        "questions",
    ),
    fallback=handle,
    validators=(can_be_built,),
)
