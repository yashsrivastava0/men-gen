"""The page of the second yes says known holes in plain words; the exact finding stays beside them."""

from __future__ import annotations

import re

from evals.spec_book.appendix_a import book as appendix_a
from mde_spec_agent.views.book_holes import _SAID, holes
from mde_spec_core.book.base import Flag
from mde_spec_core.book.checks import CHECKS


def test_every_check_has_a_plain_sentence() -> None:
    assert {f"B-{n:02d}" for n in CHECKS if n != 20} <= set(_SAID)


def test_holes_are_grouped_and_name_screens_by_their_name() -> None:
    book = appendix_a()
    line = next(x for x in book.lines if x.kind != "words")
    book.flags = [
        Flag(id="FLG-001", code="B-02", where="SCR-003.send_order", text="No answer: danger."),
        Flag(id="FLG-002", code="B-02", where="SCR-001", text="No answer: says."),
        Flag(id="FLG-003", code="B-02", where="SCR-003.sign_in", text="No answer: locked."),
        Flag(id="FLG-004", code="B-01", where=line.id, text="In no record."),
        Flag(id="FLG-005", code="something_new", where="x", text="?"),
    ]
    out = holes(book, lambda t: t)
    assert [(h["code"], h["count"]) for h in out] == [
        ("B-01", 1),
        ("B-02", 3),
        ("something_new", 1),
    ]
    assert line.text.rstrip(".") in out[0]["text"]
    assert out[1]["text"].endswith("Check my order, Bread for tomorrow.")
    assert len(out[1]["details"]) == 3
    assert not any(re.search(r"SCR-\d|record|FLG", h["text"]) for h in out)
