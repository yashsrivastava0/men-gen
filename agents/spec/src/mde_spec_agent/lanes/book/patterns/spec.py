"""spec.book.patterns: patterns and the family of components for the whole app."""

from __future__ import annotations

import re
from collections import Counter

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.patterns.mock import handle
from mde_spec_agent.lanes.book.patterns.schema import PatternsIn, PatternsOut
from mde_spec_core.book.limits import limits
from mde_spec_core.book.looks import PATTERN_TOPICS

NAME = re.compile(r"^[A-Z][A-Za-z0-9]+$")


def enough_options(given: PatternsIn, out: PatternsOut) -> list[str]:
    least = limits().looks.pattern_options_min
    many = Counter(o.topic for o in out.options)
    errors = [f"options: {t} has {many[t]}, at least {least} are needed" for t in PATTERN_TOPICS if many[t] < least]  # type: ignore[index]  # fmt: skip
    for o in out.options:
        for n in o.for_looks:
            if n not in given.look_numbers:
                errors.append(f"options: “{o.name}” is recommended by look {n}, which does not exist")  # fmt: skip
    return errors


def names_of_components(given: PatternsIn, out: PatternsOut) -> list[str]:
    errors = []
    names = [c.name for c in out.components]
    errors += [f"components: {n!r} is not written in PascalCase" for n in names if not NAME.match(n)]  # fmt: skip
    errors += [f"components: {n} stands there twice" for n, k in Counter(names).items() if k > 1]
    unknown = {s for c in out.components for s in c.used_on} - set(given.screens)
    errors += [f"components: used_on names {s}, which is no screen here" for s in sorted(unknown)]
    if len(names) < min(8, 2 * max(len(given.screens), 1)):
        errors.append(f"components: only {len(names)}; the screens need more")
    return errors


CALL = make(
    "patterns",
    version=1,
    given=PatternsIn,
    answer=PatternsOut,
    route="deep",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=("looks", "character", "facts", "places", "everywhere", "research", "questions"),
    fallback=handle,
    validators=(enough_options, names_of_components),
    # a cheap model thinks far into its cap on the big app-wide calls (live run A, 2027-01-01)
    max_output_tokens=32000,
)
