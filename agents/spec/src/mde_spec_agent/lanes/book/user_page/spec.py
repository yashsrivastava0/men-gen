"""spec.book.user_page: what the user reads before the second yes."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.user_page.mock import handle
from mde_spec_agent.lanes.book.user_page.schema import UserPageIn, UserPageOut


def whole(given: UserPageIn, out: UserPageOut) -> list[str]:
    errors: list[str] = []
    if len(out.offers) > given.offers_max:
        errors.append(f"at most {given.offers_max} offers, you gave {len(out.offers)}")
    for o in out.offers:
        if not o.about:
            errors.append(f"{o.title}: name the screens it fits into")
        elif given.known_screens:
            errors += [f"{o.title}: {s} is no screen of the app" for s in o.about if s not in given.known_screens]  # fmt: skip
    have = [d.decision for d in out.differs]
    errors += [f"{d}: needs one sentence in `differs`" for d in given.decision_ids if d not in have]
    errors += [f"{d}: is no decision you were given" for d in have if d not in given.decision_ids]
    mine = sorted(x.look for x in out.looks)
    if mine != sorted(given.look_numbers):
        errors.append(f"give exactly one sentence for each look: {given.look_numbers}")
    if given.research_gaps.strip() and not out.research_note.strip():
        errors.append("say in research_note what the research could not answer")
    if given.research == "none" and not out.research_note.strip():
        errors.append("say in research_note that no market research was used")
    return errors[:20]


CALL = make(
    "user_page",
    version=1,
    given=UserPageIn,
    answer=UserPageOut,
    route="standard",
    effort="medium",
    untrusted=(
        "questions",
        "app",
        "screens",
        "features",
        "decisions",
        "looks",
        "offers",
        "made_before",
        "refused",
        "language",
        "research_gaps",
    ),  # fmt: skip
    fallback=handle,
    validators=(whole, sources_hold),
)
