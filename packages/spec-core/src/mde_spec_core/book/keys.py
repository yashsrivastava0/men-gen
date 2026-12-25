"""The key of one saved model answer of a book (prompt 16, section 9, "Resume").

The old way keys a batch by the run and the whole input file, so any change of the package repeats everything. The book
keys an answer by **what the call itself was given**: its input, prompt, schema, route and "offline or not". So one
mechanism serves four cases: a stopped run, an offer taken, an answer to an open point, a later change of the package. Only
calls whose own input changed run again, also from another run (``--from-run``).

``reask``, ``already``, ``examples``, ``other_calls``, ``other_rules`` and ``arrives`` do not count: the first is the same
order asked twice, the second tells a writer which names of an earlier version must stay, the third shows how deep a finished sheet
goes, the fourth lists the server calls of other screens so that nobody asks for a name that exists, the fifth lists the
rules other orders settle so that no decision goes against one. When an example changes, the sheets written after it stay as
they are; when a rule changes, only the order that settles it is asked again: a decision elsewhere keeps its text. The last
says what other sheets have settled about a screen: a second writing takes it in, and a new word there asks nobody again.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from mde_spec_core.canon import sha256_json

NOT_IN_KEY = ("reask", "already", "examples", "other_calls", "other_rules", "arrives")


def book_key(
    *,
    call: str,
    prompt: str,
    schema: str,
    route: str,
    offline: bool,
    given: Mapping[str, Any],
) -> str:
    own = {k: v for k, v in given.items() if k not in NOT_IN_KEY}
    return "book-" + sha256_json(
        {
            "call": call,
            "prompt": prompt,
            "schema": schema,
            "route": route,
            "offline": offline,
            "given": own,
        }
    )
