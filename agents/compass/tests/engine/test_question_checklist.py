"""The checklist of 48 things every app needs: the data file, the marks, how many questions there may be."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.config import PRODUCT_INTERVIEW_POLICY as POLICY
from mde_compass.domain.cards import Card
from mde_compass.domain.interview import Fact, NeedStatus, QaRecord
from mde_compass.engine import question_checklist as qc
from mde_compass.engine.interview_policy import Room, unclear_needs

CAT = load_catalog()
SAVED = Path(__file__).resolve().parents[4] / "docs/compass/research-inputs"
# judged question by question in docs/status/context-audit-2026-12-22/duties-test-kit/real-interviews.md
REPEATS = {
    "quick-yoga-studio-bengaluru": {2, 5},
    "standard-produce-marketplace-nashik": {5, 8, 12, 13},
    "thorough-freight-fleet-india": {4, 17, 19, 20, 21, 25, 27, 28, 29, 30},
}


def _qa(n: int, needs: list[str], status: str = "answered", **card: object) -> QaRecord:
    c = Card.model_validate(
        {
            "id": f"Q-{n:03d}",
            "frame": "planned",
            "slots": [],
            "type": "open_prompt",
            "question": "q",
            "need_ids": needs,
            "origin": "planner",
            **card,
        }
    )
    return QaRecord(card_id=c.id, card=c, status=status)  # type: ignore[arg-type]


def _fact(n: int, type_: str) -> Fact:
    return Fact(id=f"FCT-{n:03d}", type=type_, statement=f"s{n}", created_at=datetime.now(UTC))  # type: ignore[arg-type]


def test_all_48_lines_are_there_and_point_at_real_needs() -> None:
    lines = qc.checklist()
    assert [x.n for x in lines] == [f"N{i:02d}" for i in range(1, 49)]
    served = {s for x in lines for s in x.slots}
    assert served <= set(CAT.slots)
    # no need of the interview is left without a line (the company-wide ones are not asked here)
    assert {s for s in CAT.slots if not s.startswith("org.")} - served == {
        "unknowns.research_wanted"
    }


def test_only_what_the_person_alone_knows_or_a_costly_half_sure_line_may_be_asked() -> None:
    for line in qc.checklist():
        for mark in qc.MARKS:
            asked = qc.can_ask(line, mark)
            if line.who in ("card", "look", "outside", "later") or line.never_ask:
                assert not asked, line.id
            else:
                assert asked == (
                    mark == "only_user" or (mark == "half_sure" and line.wrong == "high")
                )


def test_said_needs_the_persons_own_words() -> None:
    idea = "Members pay 500 rupees a month"
    marks = qc.verified_marks(
        [
            qc.ProposedMark(id="money", mark="said", words="pay 500 rupees a month"),
            qc.ProposedMark(id="place", mark="said", words="it starts in Pune"),  # nobody said that
            qc.ProposedMark(id="rules", mark="usual"),  # only the person knows their rules
            qc.ProposedMark(id="messages", mark="usual"),
            qc.ProposedMark(id="screens", mark="only_user"),  # a later step writes it
            qc.ProposedMark(id="nonsense", mark="said", words="pay"),
        ],
        [idea],
    )
    assert marks == {
        "money": "said",
        "place": "half_sure",
        "rules": "only_user",
        "messages": "usual",
    }


def test_the_ledger_wins_over_the_planner() -> None:
    statuses = {"context.geo": NeedStatus(need_id="context.geo", state="satisfied", impact=3)}
    marks = qc.settle({"place": "only_user", "money": "follows"}, statuses, [], [])
    assert marks["place"] == "said"
    assert marks["money"] == "follows"


@pytest.mark.parametrize(
    ("status", "mark"), [("answered", "said"), ("skipped", "usual"), ("you_decide", "usual")]
)
def test_a_line_that_was_asked_is_closed_whatever_the_answer(status: str, mark: str) -> None:
    marks = qc.settle({"rules": "only_user"}, {}, [], [_qa(1, ["domain:rules"], status)])
    assert marks["rules"] == mark
    assert "rules" not in {x.id for x in qc.open_lines(marks)}


def test_told_rules_close_the_line_only_when_there_are_some() -> None:
    assert qc.settle({}, {}, [_fact(1, "rule")])["rules"] == "half_sure"
    assert qc.settle({}, {}, [_fact(i, "rule") for i in range(1, 4)])["rules"] == "said"


def test_how_much_is_known_decides_how_many_questions() -> None:
    nothing = qc.settle({}, {}, [])
    counting = [x.id for x in qc.checklist() if x.counts]

    def told(n: int) -> dict[str, str]:
        return {**nothing, **dict.fromkeys(counting[:n], "said")}

    assert qc.question_target(told(1), POLICY) in (6, 7)
    assert 3 <= qc.question_target(told(len(counting) // 2), POLICY) <= 5
    assert qc.question_target(told(len(counting) - 1), POLICY, features_card=False) <= 3
    assert qc.question_target(told(len(counting) // 2), POLICY, features_card=False) <= 3
    assert qc.question_target(told(1), POLICY, you_decide=True) == 1
    everything = dict.fromkeys(nothing, "said")
    assert qc.question_target(everything, POLICY, features_card=False) == 0


def test_a_long_message_is_not_cut_in_silence() -> None:
    text = "a" * (qc.IDEA_CHARS + 500)
    field = qc.idea_field(text)
    assert len(field) < 20_000 and "500 more characters" in field


@pytest.mark.parametrize("name", sorted(REPEATS))
def test_the_repeats_of_the_real_interviews_stand_on_closed_lines(name: str) -> None:
    """CMP-15: 16 of the 51 questions of the three live interviews were repeats. On this checklist one of them is left
    (it hides the language in a question about right-to-left writing)."""
    saved = json.loads((SAVED / f"{name}.json").read_text(encoding="utf-8"))
    answered = [
        QaRecord.model_validate(q) for q in saved["interview"]["qa"] if q["status"] == "answered"
    ]
    left = []
    for i, qa in enumerate(answered, start=1):
        lines = qc.lines_of(qa.card.need_ids)
        closed = bool(lines) and lines[0] in qc.asked_lines(answered[: i - 1])
        if i in REPEATS[name] and not closed:
            left.append(i)
    assert left == ([13] if "nashik" in name else [])


# ------------------------------------------------------------------------------------------------------------ the room
def test_the_room_counts_every_question_once_and_the_look_never() -> None:
    now = datetime.now(UTC)
    first = _qa(1, ["scope.features"], type="features")
    edited = first.model_copy(update={"version": 2})
    qa = [
        first.model_copy(update={"status": "superseded", "asked_at": now}),
        edited,
        _qa(2, ["context.geo"], "dropped").model_copy(update={"asked_at": now}),  # it was seen
        _qa(3, ["locales"], "dropped"),  # planned, never shown
        _qa(4, ["domain:rules"], origin="followup"),
        _qa(5, [], origin="look"),
    ]
    room = Room.for_package(qa, target=7, hard_cap=8)
    assert (room.committed, room.base_room, room.last_room) == (3, 4, 5)
    full = Room.for_package([_qa(i, []) for i in range(1, 9)], target=7, hard_cap=8)
    assert (full.base_room, full.last_room, full.followup_room) == (0, 0, 0)


def test_only_a_clash_or_something_important_is_unclear() -> None:
    statuses = {
        "idea.business_model": NeedStatus(need_id="idea.business_model", state="partial", impact=5),
        "brand.name": NeedStatus(need_id="brand.name", state="partial", impact=1),
    }
    qa = [
        _qa(1, ["idea.business_model"]),
        _qa(2, ["brand.name"]),
        _qa(3, ["scope.features"], type="features"),
    ]
    vague = {"Q-001": ["vague"], "Q-002": ["vague"], "Q-003": ["vague"]}
    assert unclear_needs(statuses, vague, qa) == ["idea.business_model"]
    assert unclear_needs(statuses, {"Q-002": ["contradiction"]}, qa) == ["brand.name"]
    assert unclear_needs(statuses, {"Q-001": []}, qa) == []


def test_the_first_sentence_does_not_tell_what_goes_wrong_today() -> None:
    told = NeedStatus(need_id="idea.summary", state="satisfied", impact=5)
    marks = qc.settle({}, {"idea.summary": told}, [])
    assert marks["purpose"] == "half_sure" and qc.can_ask(qc.by_id()["purpose"], marks["purpose"])
    value = NeedStatus(need_id="idea.problem_value", state="satisfied", impact=3)
    both = {"idea.summary": told, "idea.problem_value": value}
    assert qc.settle({}, both, [])["purpose"] == "said"


def test_a_question_about_the_steps_is_not_filed_as_the_goal() -> None:
    assert qc.by_id()["main_paths"].need_id == "domain:main_paths"
    assert qc.lines_of(["goals.primary"]) == ["purpose"]


def test_the_prompt_says_exactly_what_code_lets_through() -> None:
    """For every line and mark: it may be asked just when ``opens`` names the mark."""
    words = "we say this"
    for line in qc.checklist():
        for shown in (None, *qc.MARKS):
            opens = qc.opens_with(line, shown)
            ledger = {line.id: shown} if shown else {}
            for mark in ("only_user", "half_sure"):
                checked = qc.verified_marks(
                    [qc.ProposedMark(id=line.id, mark=mark, words=words)], [words]
                )
                asked = qc.can_ask(line, qc.merge_marks(ledger, checked)[line.id])
                if shown in ("only_user",):
                    continue  # the ledger never says this
                assert asked == (opens == "half_sure" or opens == mark), (line.id, shown, mark)


def test_an_answer_without_content_leaves_the_purpose_open_for_one_more_question() -> None:
    def summary(covered: list[str], missing: list[str]) -> dict[str, NeedStatus]:
        status = NeedStatus(
            need_id="idea.summary",
            state="partial",
            impact=5,
            covered_aspects=covered,
            missing_aspects=missing,
        )
        return {"idea.summary": status}

    nothing = summary([], ["what_it_does", "for_whom"])
    line = qc.by_id()["purpose"]
    once = [_qa(1, ["idea.summary"])]
    first = qc.lines_of(once[0].card.need_ids)
    assert first and first[0] == "purpose"
    assert qc.said_lines(nothing, [], once)["purpose"] == "half_sure"
    assert qc.can_ask(line, "half_sure")
    assert qc.said_lines(nothing, [], [*once, _qa(2, ["idea.summary"])])["purpose"] == "said"
    told = summary(["what_it_does"], ["for_whom"])
    assert qc.said_lines(told, [], once)["purpose"] == "said"
