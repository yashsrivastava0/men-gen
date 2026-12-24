"""spec.book.character: what kind of app this is, from its own package."""

from __future__ import annotations

from mde_spec_agent.lanes.book.character.mock import handle
from mde_spec_agent.lanes.book.character.schema import CharacterIn, CharacterOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "character",
    version=1,
    given=CharacterIn,
    answer=CharacterOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
