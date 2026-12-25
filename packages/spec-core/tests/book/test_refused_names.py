"""The book's search for what the person does not want built (book/refused_names.py)."""

from __future__ import annotations

import pytest

from mde_spec_core.book.refused_names import Matcher, Refusal, unambiguous


@pytest.mark.parametrize(
    ("name", "text", "found"),
    [
        ("Standing order", "the name of this bread as it stands in the order", False),
        ("Order for somebody else", "An order of somebody else is answered like one that is not there.", False),
        ("Phone order", "The phone and the order are shown", False),
        ("Order for somebody else", "Make an order for somebody else", True),
        ("Order for somebody else", "Order somebody else a loaf", True),
        ("Standing order", "Your standing orders", True),
        ("Write to us", "Write us a line", True),
        ("Rating people", "Here one can rate people", True),
        ("Rating people", "The list generates people", False),
        ("Payments", "There are no payments, ever", False),
        ("List", "A list of all loaves", False),
        ("भुगतान", "ऐप में कोई भुगतान नहीं है", False),  # Hindi says "not" behind the thing
        ("भुगतान", "यहाँ भुगतान करें", True),
    ],
)  # fmt: skip
def test_a_name_is_found_with_its_small_words_and_not_by_accident(
    name: str, text: str, found: bool
) -> None:
    """In the first book of a bakery five of seven findings were sentences like the first two."""
    assert bool(Matcher([Refusal(name)]).hits(text)) is found


def test_a_name_the_approved_texts_use_for_something_else_is_not_searched() -> None:
    kept = unambiguous([Refusal("Block days", ("Hide a person",))], ["The owner can block days."])
    assert (kept[0].what, kept[0].also_called, kept[0].label) == (
        "",
        ("Hide a person",),
        "Block days",
    )
    assert Matcher(kept).hits("Hide the person") == ["Block days"]
