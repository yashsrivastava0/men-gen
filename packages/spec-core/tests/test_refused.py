"""Matching a refused name: whole words, any case, simple plurals; no hit when the text says it is not there."""

from __future__ import annotations

import pytest

from mde_spec_core.handover import content_words, figures_arrived
from mde_spec_core.refused import find, mentions


@pytest.mark.parametrize(
    ("text", "name"),
    [
        ("Write a comment", "comments"),
        ("COMMENTS under each tool", "comment"),
        ("add_comment", "comment"),
        ("Pay the deposits here", "deposit"),
        ("No ads, but comments are shown", "comments"),
        ("Open the floor plan", "floor plan"),
        ("Activities near you", "activity"),
        ("मेरी टिप्पणी", "टिप्पणी"),
    ],
)
def test_a_refused_thing_that_is_back_is_a_hit(text: str, name: str) -> None:
    assert mentions(text, name)


@pytest.mark.parametrize(
    ("text", "name"),
    [
        ("No comments on posts", "comments"),
        ("A tool is shown without comments", "comments"),
        ("There is no chat, comments or likes", "comments"),
        ("Comments are not included", "comment"),
        ("Neighbours cannot leave a comment", "comment"),
        ("A chatty welcome", "chat"),
        ("The current flat", "rent"),
        ("A plan of the floor", "floor plan"),
        ("टिप्पणी नहीं", "टिप्पणी"),
        ("Anything at all", ""),
    ],
)
def test_no_false_hit(text: str, name: str) -> None:
    assert not mentions(text, name)


def test_find_names_the_place() -> None:
    hits = find({"a": "Pay rent", "b": "No rent here"}, ["rent"])
    assert [(h.where, h.name) for h in hits] == [("a", "rent")]


def test_a_figure_arrives_only_in_a_sentence_about_the_rule() -> None:
    about = content_words("A loan lasts at most 7 days")
    assert figures_arrived(("7",), about, ["The loan ends after 7 days"])
    assert not figures_arrived(("7",), about, ["Flat 7"])
    assert not figures_arrived(("7",), about, ["The loan ends after 17 days"])
