"""The "everything is a must" cue."""

from __future__ import annotations

import time

import pytest

from mde_compass.engine.flows import priorities


@pytest.mark.parametrize(
    "text",
    [
        "Everything is a must.",
        "everything is a must have, nothing can wait",
        "honestly all of it is a must",
        "sab zaroori hai",
        "Sab kuch zaroori hai bhai",
        "मुझे सब ज़रूरी चाहिए",
        "every feature is a must for us",
    ],
)
def test_the_everything_is_a_must_cue_is_found_in_three_languages(text: str) -> None:
    assert priorities.everything_is_must(text) is not None


@pytest.mark.parametrize(
    "text",
    [
        "",
        "not everything is a must, just ordering",
        "I want a food delivery app in Pune",
        "sab zaroori nahi hai",
        "nothing is a must yet",
    ],
)
def test_other_text_is_not_the_cue(text: str) -> None:
    assert priorities.everything_is_must(text) is None


def test_the_cue_matcher_is_linear_on_hostile_text() -> None:
    hostile = ("everything is a " * 3000) + "m" * 5000
    started = time.perf_counter()
    priorities.everything_is_must(hostile)
    priorities.everything_is_must("a " * 30_000)
    assert time.perf_counter() - started < 2.0
