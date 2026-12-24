"""A question to US in an answer box is told from an answer, in both languages (prompt 14, 3.1)."""

from __future__ import annotations

import pytest

from mde_compass.engine.ports import ExtractedFact, TurnUnderstanding
from mde_compass.engine.question_back import asks_only, read_box

ONLY_ASKS = [
    ("what do you mean?", "explain"),
    ("I don't understand the question", "explain"),
    ("matlab?", "explain"),
    ("इसका क्या मतलब है?", "explain"),
    ("why do you ask?", "why"),
    ("what does that cost?", "answer"),
    ("how long will it take?", "answer"),
    ("kitna kharcha hoga?", "answer"),
    ("कितना समय लगेगा?", "answer"),
    ("I don't know", "dont_know"),
]
ANSWERS = [
    "maybe after 2 days?",
    "When the owner says so?",
    "agar owner bole tab?",
    "जब मालिक कहे?",
    "How much they like",
    "What they agreed",
    "like what we do today",
    "I don't understand why anyone would pay, so nobody pays",
    "unclear, depends on the tool",
    "nobody pays",
]


@pytest.mark.parametrize(("text", "kind"), ONLY_ASKS)
def test_a_box_that_only_asks_us(text: str, kind: str) -> None:
    box = read_box(text)
    assert box.only_asks and box.kind == kind and not box.answer


@pytest.mark.parametrize("text", ANSWERS)
def test_an_answer_that_sounds_like_a_question_stays_an_answer(text: str) -> None:
    box = read_box(text)
    assert box.answer == text and not box.asked


def test_a_box_that_does_both_is_parted() -> None:
    box = read_box("The owner decides. What does that cost?")
    assert (box.answer, box.asked) == ("The owner decides.", "What does that cost?")
    assert not box.only_asks


def test_what_the_model_reads_counts_only_when_nothing_is_stated() -> None:
    asks = TurnUnderstanding(intent="price_or_time")
    fact = ExtractedFact(type="rule", statement="Two days", quote="two days")
    assert asks_only(asks)
    assert not asks_only(asks.model_copy(update={"facts": [fact]}))
    assert not asks_only(TurnUnderstanding(intent="answer"))
