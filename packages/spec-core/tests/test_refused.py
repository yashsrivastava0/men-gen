"""Matching a refused name: whole words, any case, simple plurals; no hit when the text says it is not there."""

from __future__ import annotations

import pytest

from mde_spec_core.handover import content_words, figures_arrived
from mde_spec_core.refused import find, mentions, same_name, without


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
        # "but" still ends an ordinary "no", and what stands right after "nobody but" or "nothing but" is there
        ("No ads but the comments are shown", "comments"),
        ("Nothing but the map is shown", "map"),
        ("Nothing but a small map", "map"),
        ("Nobody but the map team is let in", "map"),
        ("Nobody but the owner decides, the map shows where it is", "map"),
        ("Nobody but the owner decides and the map shows where it is", "map"),
        ("The owner is told, nobody pays, but everybody sees the map", "map"),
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
        ("Nobody but the owner sees the map", "map"),
        ("Nobody except the owner of the tool sees the map", "map"),
        ("No one but the owner sees the map", "map"),
        ("No one other than the house team can open the map", "map"),
        ("No one can open the map", "map"),
        ("We didn't add a map", "map"),
    ],
)
def test_no_false_hit(text: str, name: str) -> None:
    assert not mentions(text, name)


def test_the_same_name_is_the_whole_name() -> None:
    assert same_name("The Deposits", "deposit")
    assert not same_name("Put a tool on the shelf", "Shelf")
    assert not same_name("", "")


def test_a_phrase_is_taken_out_and_the_rest_is_still_looked_at() -> None:
    own = ["Map of tools"]
    assert not mentions(without("Open the map of  tools now", own), "map")
    assert mentions(without("Map of tools. A map of the block", own), "map")
    assert without("Bitmap of toolsets", own) == "Bitmap of toolsets"


def test_find_names_the_place() -> None:
    hits = find({"a": "Pay rent", "b": "No rent here"}, ["rent"])
    assert [(h.where, h.name) for h in hits] == [("a", "rent")]


def test_a_figure_arrives_only_in_a_sentence_about_the_rule() -> None:
    about = content_words("A loan lasts at most 7 days")
    assert figures_arrived(("7",), about, ["The loan ends after 7 days"])
    assert not figures_arrived(("7",), about, ["Flat 7"])
    assert not figures_arrived(("7",), about, ["The loan ends after 17 days"])
