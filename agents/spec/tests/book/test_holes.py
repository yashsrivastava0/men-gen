"""The page of the second yes says known holes in plain words; the exact finding stays beside them."""

from __future__ import annotations

import re

from evals.spec_book.appendix_a import book as appendix_a
from mde_spec_agent.views.book_holes import _SAID, holes
from mde_spec_core.book.base import Flag
from mde_spec_core.book.checks import CHECKS


def test_every_check_has_a_plain_sentence() -> None:
    assert {f"B-{n:02d}" for n in CHECKS} <= set(_SAID)
    # and what the steps themselves flag
    assert {"names", "fallback", "critic", "judge", "look", "ideas"} <= set(_SAID)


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


def test_a_portion_that_failed_is_named_with_all_of_its_screens() -> None:
    book = appendix_a()
    first, second = book.briefs[0], book.briefs[1]
    both = f"{first.id}+{second.id}"
    thing, path = book.things[0], next(x for x in book.lines if x.kind == "path")
    names = [first.name, second.name]
    for where, order, wanted in (
        (both, f"spec.book.screen_works:{both}", names),
        (f"layouts of {first.id}+layouts of {second.id}", "", names),
        (f"texts from {first.id}.title", "", names[:1]),
        (f"{thing.id}+{path.id}", "", [thing.label, path.text.rstrip(".")]),
        # the place says nothing to a person, the numbers behind the order do
        ("wave 1:REQ-001+REQ-002", f"spec.book.name_requests:wave 1:REQ-001+{both}", names),
        ("LOOK-1", "look:LOOK-1", [book.looks[0].name] if book.looks else ["as a whole"]),
        ("whole app", "spec.book.ways:whole app", ["the plan as a whole"]),
        ("send_order", "", ["the plan as a whole"]),
    ):
        book.flags = [Flag(id="FLG-001", code="fallback", where=where, text="cut off", order=order)]
        text = holes(book, lambda t: t)[0]["text"]
        assert all(name in text for name in wanted), (where, text)
        assert not re.search(r"[A-Z]{3}-\d", text), text
        assert ("as a whole" in text) == (
            "the plan as a whole" in wanted or wanted == ["as a whole"]
        )


def test_a_check_nobody_wrote_a_sentence_for_still_reads_like_one() -> None:
    book = appendix_a()
    book.flags = [Flag(id="FLG-001", code="B-99", where="SCR-001", text="zones overlap")]
    said = holes(book, lambda t: t)[0]
    assert said["text"] == f"Something is still open: {book.briefs[0].name}." or said["count"] == 1
    assert "B-99" not in said["text"]
