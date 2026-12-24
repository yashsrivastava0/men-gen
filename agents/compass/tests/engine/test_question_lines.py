"""The checklist as data and its marks: what was said, what was refused, what a question may still be about."""

from __future__ import annotations

import re

import pytest

from mde_compass.catalog.checklist import CatalogError, checklist, parse  # type: ignore[attr-defined]
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.domain.interview import QaRecord
from mde_compass.engine.question_lines import (
    DEAR,
    LineMark,
    is_refused,
    is_vague,
    mark_lines,
    need_of,
    open_lines,
    other_cases,
    own_needs,
    refused_things,
    short_idea,
    wants_us_to_decide,
)

IDEA = "An app where the people of one street lend each other tools"


def _marks(*texts: str) -> dict[str, tuple[str, bool]]:
    return {m.id: (m.mark, m.closed) for m in mark_lines(texts=texts, slots={}, qa=[])}


def test_the_checklist_has_the_48_lines_and_a_plain_question_where_one_may_be_asked() -> None:
    data = checklist()
    assert [x.id for x in data.lines] == [f"N{i:02d}" for i in range(1, 49)]
    for line in data.lines:
        assert (line.alone is not None) == (line.asked_in == "questions"), line.id
        if line.alone is not None:
            assert 3 <= len(line.alone.options) <= 5
            assert line.alone.question["en"] and line.alone.question["hi"]


def test_a_broken_checklist_is_refused() -> None:
    with pytest.raises(CatalogError):
        parse({"lines": [{"id": "N01"}]})
    with pytest.raises(CatalogError):
        parse([])


def test_a_mark_for_every_line() -> None:
    marks = _marks(IDEA)
    assert len(marks) == 48
    assert marks["N01"] == ("said", True)
    assert marks["N08"] == ("only_user", False)
    assert {m for m, _ in marks.values()} <= {
        "said", "follows", "usual", "look_up", "can_wait", "only_user", "half_sure",
    }  # fmt: skip


@pytest.mark.parametrize(
    "text", ["Nobody pays for it", "It is free for everybody", "no payments please"]
)
def test_what_was_said_outright_is_never_asked(text: str) -> None:
    assert _marks(IDEA, text)["N08"] == ("said", True)


def test_a_dear_line_comes_before_a_cheap_one_and_unknown_before_touched() -> None:
    """A dear line that was only touched (what happens when it goes wrong) comes before a cheap one nobody spoke of
    (how many, which country)."""
    marks = mark_lines(texts=[IDEA, "Some will pay a deposit"], slots={}, qa=[])
    assert next(m for m in marks if m.id == "N08").mark == "half_sure"
    order = open_lines(marks)
    for some in ([m for m in order if m.cost >= DEAR], [m for m in order if m.cost < DEAR]):
        kinds = [m.mark for m in some]
        assert kinds == sorted(kinds, key=lambda k: k != "only_user")
        unknown = [m.cost for m in some if m.mark == "only_user"]
        assert unknown == sorted(unknown, reverse=True), "the most expensive wrong guess first"
    dear = [m.cost >= DEAR for m in order]
    assert dear == sorted(dear, reverse=True) and True in dear and False in dear


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("A book app, no chat and never any payments", ["chat", "payments"]),
        ("We do not want a chat or advertising.", ["chat", "advertising"]),
        ("मुझे चैट नहीं चाहिए", None),
        ("There is no problem with that", []),
        ("Nobody knows who has the key", []),
        ("I want a calm app without any ads", ["ads"]),
    ],
)
def test_refused_things_in_the_persons_own_words(text: str, want: list[str] | None) -> None:
    found = refused_things([text])
    assert (found == want) if want is not None else found


@pytest.mark.parametrize(
    ("text", "want"),
    [
        (
            "5. Not wanted: online payment, a shop, ratings, home pickup. Later: a second workshop.",
            ["online payment", "shop", "ratings", "home pickup"],
        ),
        ("Out of scope: chat and adverts", ["chat", "adverts"]),
        ("No payments, ratings or adverts.", ["payments", "ratings", "adverts"]),
        ("No chat, members can call each other.", ["chat"]),
        ("Works without internet in the cellar.", []),
        ("The list must work without internet", []),
        ("Success: no lost slip, and people stop phoning.", []),
        ("It has to work with no connection", []),
        ("Wanted: a list, a map", []),
        (
            "Not wanted: fees in the app, a public page. No fees!",
            ["fees in the app", "public page"],
        ),
    ],
)
def test_lists_of_refusals_and_things_that_only_sound_like_one(text: str, want: list[str]) -> None:
    assert refused_things([text]) == want


def test_a_refused_thing_is_known_under_its_other_names() -> None:
    assert is_refused("Checkout with a card", ["payments"])
    assert is_refused("Write to each other", ["chat"]) or is_refused("Messages", ["chat"])
    assert not is_refused("Book a tool", ["chat", "payments"])


@pytest.mark.parametrize(
    "text", ["app", "I want the best app", "मुझे एक ऐप चाहिए", "make me an app please"]
)
def test_vague(text: str) -> None:
    assert is_vague([text])


@pytest.mark.parametrize("text", [IDEA, "bees", "मुझे अपनी सिलाई की दुकान के लिए एक ऐप चाहिए"])
def test_not_vague(text: str) -> None:
    assert not is_vague([text])


def test_who_wants_us_to_decide() -> None:
    assert wants_us_to_decide(["Bees. You decide everything."])
    assert not wants_us_to_decide(["Members decide who gets the tool", "It is urgent"])


def test_the_short_name_is_cut_out_of_the_persons_words() -> None:
    long = "We are a club of forty people. I want an app where a keeper opens a hive, writes what they saw."
    assert short_idea([long]) == "a keeper opens a hive"
    assert short_idea([IDEA]) in IDEA
    school = "I run a small music school. Parents book a lesson for their child."
    assert short_idea([school]) == "Parents book a lesson for their child"
    assert short_idea(["app"]) == ""


def test_the_checklist_names_no_kind_of_app() -> None:
    raw = " ".join(
        [f"{x.what} {x.look_for}" for x in checklist().lines]
        + [x.alone.question["en"] for x in checklist().lines if x.alone]
    ).casefold()
    assert not re.search(r"\b(dating|trek\w*|restaurant|taxi|clinic|gym|hotel|yoga)\b", raw)


def _answered(*lines: str, label: str = "A map", custom: str = "") -> QaRecord:
    card = Card(
        id="Q-004",
        frame="planned",
        slots=[],
        type="choose_one",
        question="Somebody needs a drill tonight. How do they find one?",
        options=[CardOption(id="A", label=label), CardOption(id="B", label="A list")],
        custom_input=CustomInput(enabled=True),
        you_decide=YouDecide(enabled=True),
        need_ids=[need_of(x) for x in lines],
        origin="planner",
    )
    return QaRecord(
        card_id="Q-004", card=card, status="answered", answer="A", custom_text=custom or None
    )


def test_an_answer_settles_the_line_the_question_is_about_and_only_touches_the_other() -> None:
    """An answer about how one finds a thing closed "who may see and change what", which it had listed second."""

    def marks(qa: QaRecord) -> dict[str, LineMark]:
        return {m.id: m for m in mark_lines(texts=[IDEA], slots={}, qa=[qa])}

    found = marks(_answered("N14", "N08"))
    assert found["N14"].closed and found["N14"].cards == ["Q-004"]
    assert not found["N08"].closed and found["N08"].mark == "half_sure"
    assert not found["N08"].cards, "the answer is not shown as the answer to the other line"
    spoken = marks(_answered("N14", "N08", custom="A map, and nobody pays for it"))
    assert spoken["N08"].closed, "unless the answer itself speaks of it"
    assert own_needs(["domain:N14", "idea.business_model", "domain:N08"]) == ["domain:N14"]
    assert own_needs(["domain:N08", "idea.business_model"]) == ["domain:N08", "idea.business_model"]


def test_a_dear_line_with_one_answered_case_is_told_with_that_case() -> None:
    qa = [_answered("N14")]
    marks = mark_lines(texts=[IDEA], slots={}, qa=qa)
    assert [(m.id, q) for m, q in other_cases(marks, qa)] == [("N14", qa[0].card.question)]
    assert not other_cases(mark_lines(texts=[IDEA], slots={}, qa=[]), [])
