"""The second reading without a model: code can only see numbers that lead nowhere. Everything it cannot judge stays
unread, and the build says so (``reading_missing``)."""

from __future__ import annotations

import re

from mde_compass.calls.review_package.schema import (
    PackageReviewInput,
    PackageReviewOutput,
    ReviewRow,
)
from mde_compass.catalog.loader import load_catalog

_NUMBER = re.compile(r"(?<![\w#])[FSRPMTWLCN]\d{1,3}(?!\w)")
# where a record is introduced: at the start of a card or in the first cell of a table row
_HOME = re.compile(r"^(?:\*\*|\| )([FSRPMTWLCN]\d{1,3})(?= )", re.MULTILINE)


def wire_fallback(inp: PackageReviewInput) -> PackageReviewOutput:
    text = "\n".join((inp.part_a, inp.part_b, inp.part_c, inp.part_d))
    if load_catalog().t("package.cut", inp.language) in text:
        return PackageReviewOutput()  # a number may well stand in the part that was left out
    # the person's own words may hold anything that looks like a number of ours
    text = re.sub(r"“[^”]*”", "", re.split(r"^\| U\d+ \|", text, maxsplit=1, flags=re.MULTILINE)[0])
    known = set(_HOME.findall(text))
    if not known:
        return PackageReviewOutput()
    missing = sorted(set(_NUMBER.findall(text)) - known)
    return PackageReviewOutput(
        findings=[
            ReviewRow(
                kind="contradiction",
                text=f"{number} is named, but no such record stands in the document",
                targets=[number],
                fix="name a record that exists, or none",
            )
            for number in missing[:12]
        ]
    )
