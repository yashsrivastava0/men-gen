"""What a question must pass in the complete package: the swap test, closed lines, no repeat in other words."""

from __future__ import annotations

from dataclasses import replace
from typing import Any

from mde_compass.calls.audit_questions.adapter import build_input, to_verdicts
from mde_compass.calls.audit_questions.fallback import heuristic
from mde_compass.catalog.loader import load_catalog
from mde_compass.config import PRODUCT_INTERVIEW_POLICY, CompassConfig
from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.interview import NeedStatus
from mde_compass.engine import question_checklist as qc
from mde_compass.engine.question_validators import ValidationContext, how_to_pass, validate_batch
from mde_compass.engine.terms import own_words, project_terms

CAT = load_catalog()
IDEA = "People lend their drills and ladders to neighbours in the same street"
TERMS = project_terms(IDEA)
ANSWERS = ("The lender decides each time", "Whoever asks first gets it", "The street votes")


def card(
    question: str,
    *answers: str,
    n: int = 1,
    lines: tuple[str, ...] = ("rules",),
    **kw: Any,
) -> Card:
    unlocks = kw.pop("unlocks", ["rules: who gets a thing when two want it"])
    return Card.model_validate(
        {
            "id": f"Q-{n:03d}",
            "frame": "planned",
            "slots": [],
            "type": "choose_one",
            "question": question,
            "why_we_ask": "It changes who has to say yes.",
            "options": [
                CardOption(id=chr(65 + i), label=a) for i, a in enumerate(answers or ANSWERS)
            ],
            "need_ids": qc.needs_for(lines, [], CAT),
            "unlocks": unlocks,
            "intent": question,
            "origin": "planner",
            **kw,
        }
    )


def check(
    cards: list[Card],
    asked: tuple[Card, ...] = (),
    statuses: dict[str, NeedStatus] | None = None,
    marks: dict[str, str] | None = None,
) -> dict[str, list[str]]:
    all_marks = qc.settle(marks or {}, statuses or {}, [])
    ctx = ValidationContext.build(
        CAT,
        TERMS,
        language="en",
        ledger_cards=list(asked),
        config=CompassConfig(interview=PRODUCT_INTERVIEW_POLICY),
        user_text=IDEA,
        batch_limit=8,
        statuses=statuses or {},
    )
    done = validate_batch(cards, replace(ctx, package=True, marks=all_marks, shown_marks=all_marks))
    out = {c.id: [] for c in done.accepted}
    out |= {r.card_id: r.reasons for r in done.rejected}
    return out


SPECIFIC = "Two neighbours want the same ladder on Saturday. Who gets it?"
GENERIC = "What should happen when two people want the same thing?"


def test_the_swap_test_keeps_the_specific_question_and_drops_the_generic_one() -> None:
    out = check([card(SPECIFIC), card(GENERIC, "First come", "The owner decides", "Both", n=2)])
    assert out["Q-001"] == []
    assert any(r.startswith("swap_test") for r in out["Q-002"])


def test_one_pasted_word_does_not_pass_the_swap_test() -> None:
    out = check([card("Which languages should your ladder app speak?", "One", "Two", "Many")])
    assert any(r.startswith("swap_test") for r in out["Q-001"])


def test_the_auditor_judges_the_swap_test_too() -> None:
    cards = [card(SPECIFIC), card(GENERIC, "First come", "The owner decides", "Both", n=2)]
    fields: dict[str, Any] = {
        "language": "en",
        "cards": cards,
        "project_terms": sorted(TERMS),
        "needs_table": "",
        "asked_list": "",
    }
    wire = build_input(CAT, qc.PackageAuditRequest(**fields))
    assert wire.swap_test
    first, second = to_verdicts(cards, heuristic(wire), swap_test=True)
    assert first.specific >= 3 and second.specific == 1 and second.issues
    # a model that praises a question and still says it fits any app does not save it
    out = heuristic(wire)
    praised = out.model_copy(
        update={"verdicts": [v.model_copy(update={"specific": 5}) for v in out.verdicts]}
    )
    assert to_verdicts(cards, praised, swap_test=True)[1].specific == 1


def test_an_answered_line_is_closed_unless_the_missing_part_is_named() -> None:
    status = NeedStatus(
        need_id="roles.list",
        state="partial",
        impact=5,
        covered_aspects=["role"],
        missing_aspects=["rights"],
    )
    marks = {"people": "usual"}
    again = card(SPECIFIC, lines=("people",))
    named = card(SPECIFIC, lines=("people",), unlocks=["people: x", f"{qc.STILL_OPEN}their rights"])
    wrong = card(SPECIFIC, lines=("people",), unlocks=["people: x", f"{qc.STILL_OPEN}their age"])
    assert any("closed_line" in r for r in check([again], statuses={"roles.list": status}, marks=marks)["Q-001"])  # fmt: skip
    assert check([named], statuses={"roles.list": status}, marks=marks)["Q-001"] == []
    assert any("closed_line" in r for r in check([wrong], statuses={"roles.list": status}, marks=marks)["Q-001"])  # fmt: skip


def test_an_open_line_beside_it_does_not_excuse_an_answered_one() -> None:
    out = check([card(SPECIFIC, lines=("place", "rules"))], marks={"place": "said"})
    assert any("closed_line" in r for r in out["Q-001"])


def test_a_question_says_what_it_changes_and_has_three_to_five_answers() -> None:
    out = check(
        [
            card(SPECIFIC, unlocks=[]),
            card("Who carries the ladder back to the lender?", "Lender", "Borrower", n=2),
        ]
    )
    assert any(r.startswith("no_effect") for r in out["Q-001"])
    assert any(r.startswith("choose_one_options") for r in out["Q-002"])


def test_the_same_question_in_other_words_is_dropped() -> None:
    asked = card("A borrowed ladder comes back broken. Who pays the lender for it?", n=1)
    other = card("Who pays the lender when a borrowed ladder comes back broken?", n=2, lines=("trouble",))  # fmt: skip
    fresh = card("A neighbour keeps the drill for a month. What happens then?", n=3, lines=("trouble",))  # fmt: skip
    out = check([other, fresh], asked=(asked,))
    assert any(r.startswith("duplicate_text") for r in out["Q-002"])
    assert out["Q-003"] == []


def test_a_look_card_is_never_judged_here() -> None:
    out = check([card("Which colours?", "#112233", "#445566", origin="look", unlocks=[])])
    assert out == {"Q-001": []}


# ------------------------------------------------------------------------------------------- a short idea, other words
def judge(
    cards: list[Card],
    idea: str,
    *,
    chosen: tuple[str, ...] = (),
    language: str = "en",
    typed: str = "",
) -> dict[str, list[str]]:
    marks = qc.settle(
        {"rules": "only_user", "purpose": "only_user", "trouble": "only_user"}, {}, []
    )
    ctx = ValidationContext.build(
        CAT,
        own_words([idea]),
        language=language,
        config=CompassConfig(interview=PRODUCT_INTERVIEW_POLICY),
        user_text=typed or idea,
        batch_limit=8,
        statuses={},
    )
    done = validate_batch(
        cards, replace(ctx, package=True, marks=marks, shown_marks=marks, chosen=chosen)
    )
    return {c.id: [] for c in done.accepted} | {r.card_id: r.reasons for r in done.rejected}


def test_only_what_the_person_typed_is_an_own_word_and_no_word_of_the_talk() -> None:
    assert own_words(["I want a ladder app, you decide everything"]) == {"ladder"}
    assert own_words(["i want app"]) == frozenset()


def test_one_word_is_enough_when_the_person_wrote_hardly_any() -> None:
    one = card("Somebody wants a ladder that is out. What happens?", "Wait", "Ask", "Swap")
    assert judge([one], "Create a ladder app")["Q-001"] == []
    assert any(r.startswith("swap_test") for r in judge([one], IDEA)["Q-001"])


def test_a_question_without_answers_needs_one_word_only() -> None:
    where = card("In which street do the first ladder people live?", type="open_prompt", options=[], examples=["Oak Lane", "Mill Road"])  # fmt: skip
    long_idea = "Neighbours borrow ladders, drills, saws, tents and trailers"
    assert not any(r.startswith("swap_test") for r in judge([where], long_idea)["Q-001"])


def test_a_chosen_feature_is_a_word_of_this_app() -> None:
    asked = card("Somebody leaves a voice hello at night. When does it ring?", "Now", "Later", "Never")  # fmt: skip
    assert any(r.startswith("swap_test") for r in judge([asked], "Create a ladder app")["Q-001"])
    assert judge([asked], "Create a ladder app", chosen=("Record a voice hello",))["Q-001"] == []


def test_a_hindi_word_with_another_ending_counts() -> None:
    idea = "मोहल्ले में टिफिन पहुँचाने का ऐप"
    asked = card("किसी ग्राहक को आज टिफिन नहीं चाहिए। वह कब तक मना कर सकता है?", "रात तक", "सुबह तक", "कभी भी", language="hi")  # fmt: skip
    assert not any(r.startswith("swap_test") for r in judge([asked], idea, language="hi")["Q-001"])
    ends = card("मोहल्लों में खाने का समय कौन चुने?", "घर", "रसोई", "दोनों", language="hi")
    assert not any(r.startswith("swap_test") for r in judge([ends], "मोहल्ला", language="hi")["Q-001"])  # fmt: skip


def test_a_language_or_a_place_is_no_brand_but_a_brand_is() -> None:
    asked = card("Which ladder words do your people read?", "In Russian and Polish", "In Estonian, as in Tallinn", "With Zapbox words")  # fmt: skip
    reasons = judge([asked], "Create a ladder app")["Q-001"]
    assert [r for r in reasons if r.startswith("brand_name")] and "Zapbox" in " ".join(reasons)
    assert not any(w in " ".join(reasons) for w in ("Russian", "Polish", "Estonian", "Tallinn"))


def test_the_same_line_in_a_new_situation_is_a_repeat() -> None:
    asked = card("Someone sends you a ladder request. What are they asking you for?", lines=("trouble",))  # fmt: skip
    ctx = ValidationContext.build(
        CAT, own_words([IDEA]), language="en", ledger_cards=[asked],
        config=CompassConfig(interview=PRODUCT_INTERVIEW_POLICY), user_text=IDEA, batch_limit=8, statuses={},
    )  # fmt: skip
    marks = qc.settle({"trouble": "only_user"}, {}, [])
    again = card("A request for a ladder comes. What is the neighbour asking for?", n=2, lines=("trouble",))  # fmt: skip
    done = validate_batch([again], replace(ctx, package=True, marks=marks, shown_marks=marks))
    assert any(r.startswith("duplicate_text") for r in done.rejected[0].reasons)


def test_code_tells_how_to_pass() -> None:
    assert "own words" in how_to_pass(["swap_test: it still fits"])
    assert how_to_pass(["something_else: x"]) == ""
