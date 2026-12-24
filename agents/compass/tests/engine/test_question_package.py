"""What a counted question of the package talk must be, and the plain questions asked without a model."""

from __future__ import annotations

import pytest

from mde_compass.catalog.checklist import checklist
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.engine.question_package import (
    PackageRules,
    is_plain,
    package_issues,
    plain_cards,
    unclear_card,
    unclear_text,
)

TERMS = frozenset({"tool", "tools", "neighbour", "neighbours", "lend"})
IDEA = "An app where neighbours lend tools to each other"


def _card(question: str, *labels: str, **kw: object) -> Card:
    names = labels or ("They get it back at once", "They wait a day", "The owner decides")
    base: dict[str, object] = {
        "id": "Q-003",
        "frame": "planned",
        "slots": [],
        "type": "choose_one",
        "question": question,
        "options": [CardOption(id=chr(65 + i), label=x) for i, x in enumerate(names)],
        "custom_input": CustomInput(enabled=True),
        "you_decide": YouDecide(enabled=True),
        "need_ids": ["domain:N10"],
        "unlocks": ["the rule and its message"],
        "origin": "planner",
    }
    return Card.model_validate({**base, **kw})


def _codes(card: Card, **rules: object) -> set[str]:
    return {code for code, _ in package_issues(card, PackageRules(**rules), TERMS)}  # type: ignore[arg-type]


GOOD = "Two neighbours want the same tool on Saturday. Who gets it?"


def test_a_situation_of_this_app_passes() -> None:
    assert _codes(_card(GOOD)) == set()


@pytest.mark.parametrize(
    "question",
    [
        "Somebody is late. What happens to them?",
        "Somebody is late. What happens, for your tools app?",
    ],
)
def test_the_swap_test(question: str) -> None:
    assert "fits_any_app" in _codes(_card(question))
    assert "fits_any_app" not in _codes(_card(question), vague=True)


def test_a_line_that_is_answered_is_not_asked_again_but_may_be_refined() -> None:
    assert "already_answered" in _codes(_card(GOOD), closed=frozenset({"N10"}))
    again = _card(GOOD, parent_card_id="Q-002")
    assert "already_answered" not in _codes(again, closed=frozenset({"N10"}))


def test_what_is_never_asked() -> None:
    assert "asks_for_look" in _codes(_card("Which colours should the tools app have?"))
    assert "asks_for_files" in _codes(_card("Tools", type="upload_or_link"))
    assert "refused" in _codes(
        _card(GOOD, "They chat about it", "The first one", "The owner decides"), refused=("chat",)
    )


def test_the_shape() -> None:
    assert "options_count" in _codes(_card(GOOD, "Yes", "No"))
    assert "changes_nothing" in _codes(_card(GOOD, unlocks=[]))


@pytest.mark.parametrize("language", ["en", "hi"])
def test_plain_questions_read_well_without_the_idea_and_pass_the_checks(
    language: str,
) -> None:
    ids = [x.id for x in checklist().lines if x.asked_in == "questions" and x.id != "N01"]
    cards = plain_cards(ids, texts=[IDEA], refused=[], language=language, first_number=3, limit=9)
    assert len(cards) >= 6
    for card in cards:
        assert _codes(card) == set(), card.question
        assert (
            is_plain(card.question)
            and "neighbours" not in card.question
            and "“" not in card.question
        )
        assert sum(o.recommended for o in card.options) == 1
        assert not card.slots


def test_an_app_for_one_person_gets_no_question_about_others() -> None:
    cards = plain_cards(
        ["N10", "N11", "N14", "N16"],
        texts=["An app to log my sleep"],
        refused=[],
        language="en",
        first_number=3,
        limit=9,
    )
    assert [c.need_ids[-1] for c in cards] == ["domain:N16"]


def test_no_plain_question_brings_back_what_was_refused() -> None:
    cards = plain_cards(
        ["N08"], texts=[IDEA], refused=["payments"], language="en", first_number=3, limit=1
    )
    assert not cards


def test_the_last_question_says_back_what_was_unclear() -> None:
    text = unclear_text("Q-004", GOOD, "it depends | on the tool")
    card = unclear_card(text, language="en", card_id="Q-008", need_ids=["domain:N10"])
    assert card is not None and card.parent_card_id == "Q-004"
    assert "it depends / on the tool" in card.question
    assert 3 <= len(card.options) <= 5
