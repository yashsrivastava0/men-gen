"""The search for what the person does not want built (refused.py): no false alarm on the app's own words."""

from __future__ import annotations

import pytest

from mde_spec_core.refused import Matcher, Refusal, unambiguous


@pytest.mark.parametrize(
    ("name", "text"),
    [
        (
            "looking for",
            "Looking after the group",
        ),  # one word left of a name of two is not the name
        ("open question", "leads_to: [SCR-1.open_questions_waiting]"),  # the way to a screen
        ("message before", "fields: code, message, before"),  # two fields, not one name
        ("payments", "There are no payments, ever"),
        ("भुगतान", "ऐप में कोई भुगतान नहीं है"),  # Hindi says "not" behind the thing
        ("भुगतान", "बिना भुगतान के चलता है"),
    ],
)
def test_ordinary_text_is_no_finding(name: str, text: str) -> None:
    assert Matcher([Refusal(name)]).hits(text) == []


@pytest.mark.parametrize(
    ("name", "text"),
    [
        ("open question", "Send an open question to a member"),
        ("rating people", "Members rate the people they met"),
        ("live video", "scr_004.watch_live_video"),
        ("ratings", "Show the rating"),
        ("भुगतान", "पड़ोसी ऐप में भुगतान करते हैं"),
    ],
)
def test_the_thing_itself_is_found(name: str, text: str) -> None:
    assert Matcher([Refusal(name)]).hits(text.replace("_", " ")) == [name]


def test_a_name_the_approved_app_uses_is_left_out_and_the_refusal_stays() -> None:
    rows = unambiguous(
        [Refusal("Blocking", ("ban a member",)), Refusal("Chat", ("group talk",))],
        ["The owner blocks days in the calendar"],
    )
    assert [(r.what, r.also_called, r.label) for r in rows] == [
        ("", ("ban a member",), "Blocking"),
        ("Chat", ("group talk",), "Chat"),
    ]
    m = Matcher(rows)
    assert m.hits("Block a day") == []
    assert m.hits("Ban a member") == ["Blocking"]  # named by its own name, found by the other


@pytest.mark.parametrize(
    ("name", "text", "loose", "close"),
    [
        ("Standing order", "the name of this bread as it stands in the order", True, False),
        ("Order for somebody else", "An order of somebody else is answered like one that is not there.", True, False),
        ("Phone order", "The phone and the order are shown", False, False),
        ("Order for somebody else", "Make an order for somebody else", True, True),
        ("Order for somebody else", "Order somebody else a loaf", True, True),
        ("Standing order", "Your standing orders", True, True),
        ("Write to us", "Write us a line", True, True),
    ],
)  # fmt: skip
def test_a_small_word_between_the_words_of_a_name_counts_when_one_looks_closely(name: str, text: str, loose: bool, close: bool) -> None:  # fmt: skip
    """In the first book of a bakery five of seven findings were sentences like the first two."""
    assert bool(Matcher([Refusal(name)]).hits(text)) is loose
    assert bool(Matcher([Refusal(name)], close=True).hits(text)) is close


def test_what_the_pack_calls_its_own_parts_is_not_the_app() -> None:
    """ "Block" as another name of a refusal matched ``use_block:`` and ``global/blocks.md`` in every file."""
    m = Matcher([Refusal("Stop somebody from ordering", ("Block",))])
    assert m.hits("- global/blocks.md\n- {key: hero, use_block: BLK-S005@full}") == []
    assert m.hits("- {key: block_customer, label: Block this customer}")
    assert m.hits("See global/blocks.md, then block the customer.")
