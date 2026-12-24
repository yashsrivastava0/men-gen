"""Part 14: the person's own words, word for word, with numbers that stay (D-285)."""

from __future__ import annotations

from typing import Any

from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.claims import Claim, Statement
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import NotIncluded, Package, UserWords
from mde_compass.engine.package_words import Talk, collect_words


def qa(n: int, question: str, answer: Any, **more: Any) -> QaRecord:
    options = [CardOption(id="a", label="Every day"), CardOption(id="b", label="Once a week")]
    kind = more.pop("kind", "choose_one")
    card = Card(id=f"Q-{n:03d}", frame="f", slots=[], type=kind, question=question, options=options)
    return QaRecord(
        card_id=card.id, card=card, status=more.pop("status", "answered"), answer=answer, **more
    )


def test_everything_that_was_said_is_there_word_for_word() -> None:
    claim = Claim(
        id="c1",
        source_id="SRC-001",
        statement=Statement(
            type="goal", text="short", quote="The exact  sentence", pointer="page 2"
        ),
    )
    words = collect_words(
        Talk(
            messages=[
                ("t1", "An app,\nplease. "),
                ("t2", "Thursdays!"),
                ("t3", "and no ads"),
                ("t4", "ok"),
            ],
            qa=[
                qa(1, "How often?", "a", custom_text="but not on Sundays"),
                qa(2, "When?", "Thursdays!"),
                qa(
                    3,
                    "Which first?",
                    {"a": "first", "b": "no"},
                    kind="features",
                    custom_text="soon",
                ),
                qa(4, "Skipped?", None, status="skipped"),
            ],
            claims=[claim],
        )
    )
    assert [(u.id, u.origin, u.asked, u.text) for u in words] == [
        ("U01", "message", "", "An app,\nplease."),
        ("U02", "document", "page 2", "The exact  sentence"),
        ("U03", "answer", "How often?", "Every day / but not on Sundays"),
        ("U04", "answer", "When?", "Thursdays!"),
        ("U05", "answer", "Which first?", "First version: Every day. No: Once a week. soon"),
        ("U06", "message", "", "and no ads"),
        ("U07", "message", "", "ok"),
    ]  # what was typed as an answer stands once, with its question
    assert [u.id for u in words if u.no_place] == ["U07"]


def test_numbers_stay_when_it_runs_again_and_are_never_given_twice() -> None:
    first = Talk(messages=[("t1", "One"), ("t2", "Two")], qa=[qa(1, "How often?", "a")])
    pack = Package(words=collect_words(first), last={"U": 3})
    again = Talk(
        messages=[("t1", "One"), ("t3", "Three")],
        qa=[qa(1, "How often?", "b"), qa(2, "And?", "Four")],
    )
    pack.words.append(UserWords(id="U04", text="Changed by hand", origin="change"))
    words = {u.text: u.id for u in collect_words(again, pack)}
    assert words == {
        "One": "U01",
        "Changed by hand": "U04",
        "Once a week": "U02",  # the same question answered again keeps its number
        "Four": "U05",
        "Three": "U06",
    }


def test_a_sentence_a_decision_points_to_is_never_dropped() -> None:
    noted = UserWords(id="U02", text="no fireworks", origin="message", source="t9")
    pack = Package(
        words=[UserWords(id="U01", text="One", source="t1"), noted],
        not_included=[NotIncluded(id="N01", what="Fireworks", kind="refused", words=["U02"])],
    )
    words = collect_words(Talk(messages=[("t1", "One"), ("t2", "Two")]), pack)
    assert [(u.id, u.text) for u in words] == [
        ("U01", "One"),
        ("U02", "no fireworks"),
        ("U03", "Two"),
    ]
