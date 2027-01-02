"""All checks of the book (prompt 16, section 10) in one table. Each module holds the ones its part of the book needs."""

from __future__ import annotations

from collections.abc import Collection, Iterable

from . import (
    builder_refs,
    checks_base,
    checks_builder,
    checks_files,
    checks_looks,
    checks_screens,
    checks_words,
    checks_works,
)
from .checking import Check, CheckInput, Finding

NAMES: dict[int, str] = {
    1: "every line of the package is used or not needed, because",
    2: "every button has all its answers",
    3: "every value shown has a source",
    4: "every route is reached and leads on; every path can be walked",
    5: "every state has a way in and out, and somebody who moves it",
    6: "every rule stands on a screen or in a server call; the numbers are right",
    7: "only names of the name book, no thing with two names",
    8: "nothing refused",
    9: "no form in the fixed half, no new fact in the free half",
    10: "every part has a place in every layout; zones, touch sizes",
    11: "the layouts of one screen differ in structure",
    12: "contrast and typefaces",
    13: "the looks are far apart, also from those given out before",
    14: "every text in every language, same placeholders and figures",
    15: "no invented amount, name, address or phone number",
    16: "pretend data fits the fields; sums are right",
    17: "every sheet as deep as its anchor",
    18: "no repeated or empty sentences",
    19: "every portion fits; every file is read",
    20: "same records, same bytes",
    21: "the builder reads what is written",
    22: "one can sign in and out, the platform is said, lists and forms have their states",
    23: "every journey is whole; no said sentence set aside without a record that carries it",
    24: "the builder can follow every name",
}
CHECKS: dict[int, Check] = {
    **checks_base.CHECKS,
    **checks_works.CHECKS,
    **checks_looks.CHECKS,
    **checks_screens.CHECKS,
    **checks_words.CHECKS,
    **checks_files.CHECKS,
    **checks_builder.CHECKS,
    **builder_refs.CHECKS,
}
ON_FILES = (19,)  # need the printed book and the plan
STRUCTURE = (2, 3, 4, 5, 6, 7, 9, 10, 11, 17)  # what step 6 turns into orders for the deepening


def run_checks(ci: CheckInput, only: Collection[int] = ()) -> list[Finding]:
    """The findings in the order of the checks. Those that need files are left out while nothing is printed."""
    wanted = sorted(only or CHECKS)
    return [
        f for n in wanted if n in CHECKS and (ci.files or n not in ON_FILES) for f in CHECKS[n](ci)
    ]


def numbers(findings: Iterable[Finding]) -> dict[str, dict[str, int]]:
    """``{"1": {"holes": 0, "notes": 2}, ...}`` for the report."""
    out = {str(n): {"holes": 0, "notes": 0} for n in sorted(CHECKS)}
    for f in findings:
        out[str(f.check)]["holes" if f.severity == "hole" else "notes"] += 1
    return out
