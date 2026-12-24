"""Good questions are not thrown away (the repair round of prompt 14): what code puts right, which answer it leaves out,
and what it still refuses. The questions in the table are the kind that ten stand-in talks lost."""

from __future__ import annotations

from typing import Any, cast

import pytest

from mde_compass.calls.audit_questions.adapter import AuditAdapter
from mde_compass.calls.audit_questions.schema import AuditOutput, VerdictWire
from mde_compass.calls.audit_questions.spec import SPEC as AUDIT
from mde_compass.calls.base import CallRunner
from mde_compass.calls.plan_questions.adapter import PlanAdapter, build_input
from mde_compass.calls.plan_questions.schema import (
    HypothesisWire,
    OptionWire,
    PlanOutput,
    QuestionWire,
)
from mde_compass.calls.plan_questions.spec import SPEC as PLAN
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.loader import load_catalog
from mde_compass.config import DEFAULT_CONFIG
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.engine.feature_card import sure_rows
from mde_compass.engine.ports import (
    AuditRequest,
    LineBrief,
    PackageAsk,
    PlanContext,
    PlanRequest,
    TurnContext,
)
from mde_compass.engine.question_lines import is_refused
from mde_compass.engine.question_mend import mend
from mde_compass.engine.question_package import (
    USUAL,
    Asked,
    PackageRules,
    card_covers,
    decided_by_card,
)
from mde_compass.engine.question_pipeline import PipelineResult, plan_validated
from mde_compass.engine.question_validators import ValidationContext, validate_question
from mde_llm_gateway.render import PromptRenderer

CATALOG = load_catalog()
CTX = TurnContext(session_id="ses_1", tenant_id="t1")
IDEA = "An app where the people of one street lend each other tools"
REFUSED = ("online payment", "ratings", "chat")


def _card(question: str, *labels: str, **kw: Any) -> Card:
    names = labels or ("They ask first", "They write a note", "The owner says when")
    base: dict[str, Any] = {
        "id": "Q-003",
        "frame": "planned",
        "slots": [],
        "type": "choose_one",
        "question": question,
        "options": [CardOption(id=chr(65 + i), label=x) for i, x in enumerate(names)],
        "custom_input": CustomInput(enabled=True),
        "you_decide": YouDecide(enabled=True),
        "need_ids": ["domain:N10"],
        "intent": "learn the rule",
        "unlocks": ["the rule and its message"],
        "origin": "planner",
    }
    return Card.model_validate({**base, **kw})


def _ctx(**rules: Any) -> ValidationContext:
    return ValidationContext.build(
        CATALOG,
        ["street", "tools", "lend"],
        language="en",
        config=DEFAULT_CONFIG,
        user_text=IDEA,
        batch_limit=8,
        package=PackageRules(**{"refused": REFUSED, **rules}),
    )


def _judge(card: Card, **rules: Any) -> tuple[Card, set[str]]:
    ctx = _ctx(**rules)
    mended = mend(card, ctx)
    return mended, {i.code for i in validate_question(mended, ctx)}


# ------------------------------------------------------------------------------------------ the good ones
GOOD: list[Card] = [
    # no word of the first line, and still this app only: the auditor does the swap test
    _card("You want a ladder but its owner has not answered. May you ask somebody else?"),
    _card("You report a neighbour for a rude note. What happens next?"),
    # days, months and languages are no brands
    _card("Someone in your street wants your ladder on Saturday. How do they get it?"),
    _card("A neighbour books the saw for Monday in March. Who hands it over?"),
    _card("How is a tool described in your street?", "In English", "In Hindi", "In both"),
    # "best" in an answer is a fact, no push
    _card(
        "Three people ask for the same saw. Who gets it?",
        "Whoever asked first",
        "Best tool offered in return",
        "The owner picks",
    ),
    # a refused thing of two words is not brought back by one common word of it
    _card(
        "A saw has been out for 31 days. What does the app do?",
        "It shows the sum to pay",
        "It marks it as late",
        "The owner decides",
    ),
    _card("Before others in your street see you, must they know your house number?"),
]


@pytest.mark.parametrize("card", GOOD, ids=lambda c: c.question[:40])
def test_a_good_question_stays(card: Card) -> None:
    mended, codes = _judge(card)
    assert codes == set()
    assert [o.label for o in mended.options] == [o.label for o in card.options]


def test_a_second_question_on_an_answered_line_about_something_else_stays() -> None:
    earlier = Asked("Q-002", ("N11",), "A neighbour does not come to fetch the saw. What then?")
    other = _card("The saw comes back broken. What can its owner do?", need_ids=["domain:N11"])
    same = _card(
        "What then, when a neighbour does not come to fetch the saw?", need_ids=["domain:N11"]
    )
    assert _judge(other, asked=(earlier,))[1] == set()
    assert "already_answered" in _judge(same, asked=(earlier,))[1]
    assert "already_answered" in _judge(other, closed=frozenset({"N11"}))[1]


# ----------------------------------------------------------------------------------------- the bad ones
@pytest.mark.parametrize(
    ("card", "code"),
    [
        (_card("Somebody is late. What happens?", "Nothing", "They get a message", "They wait"), "fits_any_app"),
        (_card("Which colours should the tools app have?"), "asks_for_look"),
        (_card("Shall neighbours chat about a tool in the app?"), "refused"),
        (_card("Isn't it best that the owner of a tool decides?"), "leading_wording"),
        (_card("Who lends the saw? And who fetches it?"), "multiple_questions"),
        (_card("Who lends the saw on a Sunday?", "The owner", "Nobody"), "options_count"),
    ],
    ids=lambda x: x if isinstance(x, str) else None,
)  # fmt: skip
def test_a_bad_question_is_still_refused(card: Card, code: str) -> None:
    assert code in _judge(card)[1]


# ------------------------------------------------------------------------------------ what is put right
def test_a_recommendation_without_a_reason_is_taken_off_or_moved() -> None:
    options = [
        CardOption(id="A", label="They ask first", recommended=True),
        CardOption(id="B", label="They write a note"),
        CardOption(id="C", label="The owner says when"),
    ]
    question = "Someone wants your ladder. How do they get it?"
    card = _card(question, options=options, you_decide=YouDecide(enabled=True, assumes="A"))
    mended, codes = _judge(card)
    assert codes == set() and mended.recommended_option() is None
    assert mended.you_decide.assumes is None

    options[2] = options[2].model_copy(update={"reason": "nobody stands before a closed door"})
    moved = _judge(card.model_copy(update={"options": options}))[0]
    best = moved.recommended_option()
    assert best is not None and best.id == "C" == moved.you_decide.assumes


@pytest.mark.parametrize("label", ["They chat about it", "With Toolbnb", "87% ask first"])
def test_one_wrong_answer_costs_the_answer_not_the_question(label: str) -> None:
    good = ("They ask first", "They write a note", "The owner says when")
    mended, codes = _judge(_card("Someone wants your ladder. How do they get it?", label, *good))
    assert codes == set()
    assert [(o.id, o.label) for o in mended.options] == list(zip("ABC", good, strict=True))


def test_too_many_doubled_and_empty_answers_are_put_right() -> None:
    names = [
        f"The owner of house {w} decides" for w in ("one", "two", "three", "four", "five", "six")
    ]
    options = [CardOption(id="X", label=x) for x in [names[0], "  ", *names]]
    options[-1] = options[-1].model_copy(update={"recommended": True, "reason": "it is nearest"})
    mended, codes = _judge(_card("Two want the saw. Who decides?", options=options, unlocks=[]))
    assert codes == set() and [o.id for o in mended.options] == list("ABCDE")
    assert mended.options[-1].label == names[-1], "the recommended answer is kept"
    line = checklist().line("N10")
    assert line is not None and mended.unlocks == [line.changes["en"]]


def test_a_refused_thing_needs_all_its_words() -> None:
    assert not is_refused("It shows the sum to pay", ["online payment"])
    assert is_refused("They pay online", ["online payment"])
    assert is_refused("They chat about it", ["chat"])


# -------------------------------------------------------------------------------- the feature card beside
def _row(label: str, description: str, decision: str = "first") -> CardOption:
    return CardOption.model_validate(
        {"id": "F01", "label": label, "description": description, "decision": decision}
    )


def test_a_question_that_a_row_of_the_feature_card_answers_is_found() -> None:
    row = _row("Ask to borrow", "Pick the days; the owner says yes or no.")
    twice = _card(
        "Someone wants your ladder. How?", "They ask, I say yes or no", "They take it", "I bring it"
    )
    assert decided_by_card(twice, [row]) == "Ask to borrow"
    assert not decided_by_card(twice, [row.model_copy(update={"decision": "no"})])
    other = _card(
        "The saw comes back broken. What now?", "The owner decides", "They repair it", "Nobody pays"
    )
    assert not decided_by_card(other, [row]), "one shared word decides nothing"


def test_the_card_covers_a_line_it_speaks_about() -> None:
    line = checklist().line("N08")
    assert line is not None
    assert card_covers(line, [_row("Pay by card", "The sum is paid at once")])
    assert not card_covers(line, [_row("Find a tool", "A list of the street")])


# --------------------------------------------------------------------------------------- the whole step
def _question(n: int, text: str, **kw: Any) -> QuestionWire:
    base: dict[str, Any] = {
        "id": f"Q-{n:03d}",
        "group_id": "G1",
        "group_title": "Your tools",
        "intent": f"learn {text}",
        "serves": [f"N{10 + n % 2}"],
        "unlocks": ["the rule"],
        "answer_spec": "a rule",
        "priority": 1,
        "type": "choose_one",
        "text": text,
        "why_we_ask": "It changes the rule.",
        "options": [
            OptionWire(label=x, description="", basis="suggestion", reason="")
            for x in ("The owner decides", "They ask first", "Nobody minds")
        ],
        "recommended": "",
        "examples": [],
    }
    return QuestionWire.model_validate({**base, **kw})


def _plan(*questions: QuestionWire) -> PlanOutput:
    nothing = HypothesisWire(
        category="",
        subcategory="",
        business_model_candidates=[],
        likely_roles=[],
        likely_features=[],
        hard_parts=[],
        glossary_candidates=[],
        confidence=0,
    )
    return PlanOutput(
        domain_hypothesis=nothing,
        questions=list(questions),
        covered_needs=[],
        assumed_instead=[],
        expert_gaps=[],
        backlog=[],
    )


def _verdict(card_id: str, **kw: Any) -> VerdictWire:
    base: dict[str, Any] = {
        "card_id": card_id,
        "specific": 4,
        "leading": False,
        "jargon": False,
        "duplicate_of": "",
        "answerable": True,
        "maps_to_need": True,
        "issues": [],
        "fix": "",
    }
    return VerdictWire.model_validate({**base, **kw})


LADDER = "Someone in your street wants your ladder on Saturday. How do they get it?"
SAW = "The saw comes back broken. What can its owner do?"
KEYS = "A neighbour moves away and still has your drill. What now?"
GENERAL = "Somebody opens it on a normal day. What do they want first?"


async def _step(
    plans: list[PlanOutput], audits: list[AuditOutput], want: tuple[int, int] = (2, 3)
) -> tuple[PipelineResult, ScriptedGateway]:
    lines = [
        LineBrief(id=x.id, what=x.what, mark="only_user", cost=x.cost, look_for=x.look_for)
        for x in checklist().lines
        if x.asked_in == "questions" and x.id != "N01"
    ]
    request = PlanRequest(
        mode="initial",
        language="en",
        context=PlanContext(),
        needs=[],
        project_terms=["street", "tools"],
        want_min=want[0],
        want_max=want[1],
        next_card_n=3,
        package=PackageAsk(part="first", user_words=[IDEA], lines=lines),
    )
    gateway = ScriptedGateway(
        by_spec={"cmp.plan_questions": [*plans], "cmp.audit_questions": [*audits]}
    )
    runner = CallRunner(gateway)  # type: ignore[arg-type]
    result = await plan_validated(
        planner=PlanAdapter(runner, CATALOG),
        auditor=AuditAdapter(runner, CATALOG),
        ctx=CTX,
        request=request,
        vctx=_ctx(),
        policy=DEFAULT_CONFIG.interview,
        catalog=CATALOG,
        statuses={},
        obligations=[],
        needs_table="",
        asked_list="",
    )
    return result, gateway


async def test_two_spellings_of_a_group_title_and_odd_ids_lose_nothing() -> None:
    plan = _plan(_question(9, LADDER), _question(9, SAW, group_id="G2", group_title="your Tools"))
    result, _ = await _step([plan], [AuditOutput(verdicts=[_verdict("Q-003"), _verdict("Q-004")])])
    (group,) = result.batch.groups
    assert group.title == "Your tools" and [c.id for c in group.cards] == ["Q-003", "Q-004"]
    assert not result.rejected and not result.used_fallback


async def test_one_wrong_verdict_does_not_throw_the_audit_away() -> None:
    """The auditor also judged a question nobody asked it about; its other marks still count."""
    plan = _plan(_question(3, LADDER), _question(4, SAW))
    audit = AuditOutput(verdicts=[_verdict("Q-003", specific=2), _verdict("Q-009")])
    result, _ = await _step([plan], [audit])
    assert [c.question for c in result.batch.cards()] == [LADDER, SAW]
    assert not result.audit_fallback and not result.rejected


async def test_the_swap_test_is_the_auditors_and_the_repair_knows_what_was_kept() -> None:
    first = _plan(_question(3, LADDER), _question(4, SAW, priority=2))
    audit = AuditOutput(
        verdicts=[
            _verdict("Q-003"),
            _verdict("Q-004", fits_any_app=True, issues=["Every app that lends has this."]),
        ]
    )
    again = AuditOutput(verdicts=[_verdict("Q-005")])
    result, gateway = await _step([first, _plan(_question(5, KEYS))], [audit, again])
    assert [c.question for c in result.batch.cards()] == [LADDER, KEYS]
    (lost,) = result.rejected
    assert lost.source == "auditor" and lost.reasons[0].startswith("it would fit any other app")
    assert "Every app that lends has this." in lost.reasons
    repair: Any = [i for name, i in gateway.calls if name == "cmp.plan_questions"][1]
    assert LADDER in repair.asked_list and "kept" in repair.asked_list
    assert SAW in str(repair.style_notes)


GARBLED = "You paid-for the ladder include Saturday from your street. How do they get it?"


async def test_a_badly_written_question_is_put_into_the_auditors_words_once() -> None:
    """A garbled question reached the person unchanged: the auditor had only remarked on it."""
    plan = _plan(_question(3, GARBLED), _question(4, SAW))
    better = _verdict(
        "Q-003", reads_badly=True, better=LADDER, issues=["The first words are garbled."]
    )
    result, gateway = await _step([plan], [AuditOutput(verdicts=[better, _verdict("Q-004")])])
    assert [c.question for c in result.batch.cards()] == [LADDER, SAW]
    assert result.wording["Q-003"] == LADDER and not result.rejected
    assert len(gateway.calls) == 2, "neither planned nor judged a second time"
    kept = result.verdicts[0]
    assert kept.issues == ["it reads badly", "The first words are garbled."], "it stays in the log"


@pytest.mark.parametrize(
    "words",
    [
        {"reads_badly": True},  # the mark alone
        {"fix": "Mend the first sentence."},  # no mark, and still a fault and a hint
        {"reads_badly": True, "better": "Which colour do you like best?"},  # another question
        {"reads_badly": True, "better": "The best way is a map, isn't it?"},  # with a new fault
    ],
)
async def test_a_badly_written_question_without_a_good_wording_falls(words: dict[str, Any]) -> None:
    plan = _plan(_question(3, GARBLED), _question(4, SAW))
    verdict = _verdict("Q-003", issues=["The first words are garbled."], **words)
    result, _ = await _step(
        [plan], [AuditOutput(verdicts=[verdict, _verdict("Q-004")])], want=(1, 3)
    )
    assert [c.question for c in result.batch.cards()] == [SAW]
    (lost,) = result.rejected
    assert lost.reasons == ["it reads badly", "The first words are garbled."]


async def test_other_words_do_not_save_a_question_that_is_wrong_itself() -> None:
    plan = _plan(_question(3, LADDER), _question(4, SAW))
    verdict = _verdict(
        "Q-003", reads_badly=True, better=KEYS, duplicate_of="said", issues=["They said it."]
    )
    result, _ = await _step(
        [plan], [AuditOutput(verdicts=[verdict, _verdict("Q-004")])], want=(1, 3)
    )
    assert [c.question for c in result.batch.cards()] == [SAW]


async def test_what_is_cut_to_the_size_of_the_step_is_logged() -> None:
    plan = _plan(
        _question(3, LADDER), _question(4, SAW, priority=2), _question(5, KEYS, priority=3)
    )
    audit = AuditOutput(verdicts=[_verdict(f"Q-00{n}") for n in (3, 4, 5)])
    result, _ = await _step([plan], [audit], want=(1, 2))
    assert len(result.batch.cards()) == 2
    assert [r.reasons[0].split(":")[0] for r in result.rejected] == ["over_batch_size"]
    assert result.wording["Q-005"] == KEYS


async def test_without_the_auditors_model_only_the_surely_general_question_falls() -> None:
    auditor = AuditAdapter(CallRunner(make_client([AUDIT])), CATALOG)
    cards = [
        _card(SAW),
        _card(GENERAL, "See what is new", "Look for something", "Add something new", id="Q-004"),
    ]
    ask = PackageAsk(part="first", user_words=[IDEA])
    result = await auditor.audit(
        CTX, AuditRequest(cards=cards, project_terms=["tools"], package=ask)
    )
    assert [v.specific >= 3 for v in result.verdicts] == [True, False]


def test_the_planner_is_told_of_the_card_only_when_there_is_one() -> None:
    def prompt(features: list[str]) -> tuple[str, str]:
        request = PlanRequest(
            mode="initial",
            language="en",
            context=PlanContext(),
            want_min=2,
            want_max=3,
            package=PackageAsk(part="first", user_words=[IDEA], features=features),
        )
        done = PromptRenderer().render(cast("Any", PLAN.spec), build_input(CATALOG, request))
        return done.system, done.user

    system, user = prompt([f"{USUAL}{x}" for x in sure_rows(["Lend a tool"], "en")])
    assert "stands before them on the same page" in system
    assert "Lend a tool" in user and "Between people" in user, "what they named, and the ten groups"
    assert "Block a person" not in user, "no row that nobody has decided yet"
    assert "stands before them on the same page" not in prompt(["first: Lend a tool"])[0]


@pytest.mark.parametrize("features", [[f"{USUAL}Search: Find a tool"], ["first: Lend a tool"]])
def test_the_instructions_of_a_step_stand_on_lines_of_their_own(features: list[str]) -> None:
    request = PlanRequest(
        mode="initial",
        language="en",
        context=PlanContext(),
        want_min=1,
        want_max=2,
        style_notes=["“Who gets it?”: too general"],
        package=PackageAsk(part="first", user_words=[IDEA], features=features),
    )
    prompt = PromptRenderer().render(cast("Any", PLAN.spec), build_input(CATALOG, request))
    lines = prompt.system.splitlines()
    for start in (
        "- The first questions.",
        "- Some of your questions were thrown",
        "Style, not to",
    ):
        assert any(line.startswith(start) for line in lines), start
