"""What the person refused is found with its endings, and not in words that only look alike after stemming."""

from __future__ import annotations

import pytest

from mde_research_agent.core.refused import names_refused

REFUSED = ("Comments", "Payment", "Messages between members", "Chat", "Dark look")


@pytest.mark.parametrize(
    "text",
    [
        "Members write a comment",
        "One pays in the app",
        "Paying by card",
        "a payment screen",
        "MESSAGE between member",
        "Group chats",
        "What was commented on yesterday",
        "It has a dark look",
    ],
)
def test_a_refused_thing_is_found_with_its_endings(text: str) -> None:
    assert names_refused(text, REFUSED)


@pytest.mark.parametrize(
    "text",
    [
        "Reminders come before the start",
        "Looks dark when closed",
        "The coming slot is the open one, and nobody has to come closer",
        "A message for every member",
        "In Shelfie.com one picks a day; shelfie.com shows it.",
        "",
    ],
)
def test_words_that_only_look_alike_are_not_refused(text: str) -> None:
    assert not names_refused(text, ("Comments", *REFUSED[1:]))


def test_a_word_is_always_the_same_as_itself() -> None:
    assert names_refused("What it is used for: use", ("use",)) and names_refused("Fees", ("Fee",))


def test_who_wrote_on_a_page_is_not_the_refused_thing() -> None:
    assert not names_refused("A commenter advises to name the file", ["Comments"])
    assert names_refused("Commenters see the comments of others", ["Comments"])
