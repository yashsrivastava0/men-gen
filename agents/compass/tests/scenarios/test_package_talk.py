"""The talk of the complete package against the real service in mock mode (D-285): how many questions, no question twice,
the feature card in the flow, one last question, the look cards."""

from __future__ import annotations

import random
from pathlib import Path
from typing import Any

import pytest

from mde_compass.calls.plan_questions.mock import handle as mock_plan
from mde_compass.calls.plan_questions.schema import MarkWire, PlanInput, PlanOutput
from mde_compass.calls.registry import all_specs
from mde_compass.compose import build_service
from mde_compass.config import PRODUCT_INTERVIEW_POLICY, CompassConfig
from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.events import AnswerEdit, BatchAnswer, BatchAnswerItem
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import LookSketch, StyleLook
from mde_compass.engine import question_checklist as qc
from mde_compass.engine.interview import AnswerItem
from mde_compass.engine.terms import own_words
from mde_compass.testing import Conversation

ROOT = Path(__file__).resolve().parents[2] / "src/mde_compass"
ONE_LINE = "Neighbours lend each other ladders and drills"
LIGHT = CompassConfig(interview=PRODUCT_INTERVIEW_POLICY)


class Talk(Conversation):
    """A conversation that answers whole forms, as the page does."""

    async def package_brief(self) -> Brief:
        raw = await self.brief()
        return Brief.model_validate({k: v for k, v in raw.items() if not k.startswith("_")})

    def all_forms(self) -> list[dict[str, Any]]:
        return [e.payload for e in self.events if e.type == "question_batch"]

    @staticmethod
    def is_look(form: dict[str, Any]) -> bool:
        return any(c["origin"] == "look" for g in form["groups"] for c in g["cards"])

    def forms(self) -> list[dict[str, Any]]:
        """The forms with questions. The look is a batch of its own after them and counts for nothing."""
        return [f for f in self.all_forms() if not self.is_look(f)]

    async def asking(self) -> bool:
        """Whether a question about the app (not the look) is on the screen."""
        return await self.state() == "INTERVIEWING" and not self.is_look(self.all_forms()[-1])

    def shown(self) -> list[Card]:
        """Every question the person ever saw, once."""
        cards = {
            c["id"]: Card.model_validate(c)
            for form in self.forms()
            for g in form["groups"]
            for c in g["cards"]
        }
        return list(cards.values())

    def on_screen(self) -> list[Card]:
        return [Card.model_validate(c) for g in self.all_forms()[-1]["groups"] for c in g["cards"]]

    async def submit(self, *answers: BatchAnswerItem) -> None:
        await self.send(
            BatchAnswer(
                event_id=self._id(),
                batch_id=self.all_forms()[-1]["batch_id"],
                answers=list(answers),
            )
        )


async def talk(idea: str, **kw: Any) -> Talk:
    svc = build_service(memory=True, compass_config=LIGHT, **kw)
    conv = await Talk.start(svc)
    assert isinstance(conv, Talk)
    await conv.say(idea)
    return conv


def tap(card: Card) -> BatchAnswerItem:
    if card.type == "features":
        return BatchAnswerItem(card_id=card.id, value={o.id: o.choice for o in card.options})
    if card.options:
        first = card.options[0].id
        return BatchAnswerItem(
            card_id=card.id, value=[first] if card.type == "pick_many" else first
        )
    return BatchAnswerItem(card_id=card.id, value="twenty a day")


async def to_the_end(conv: Talk, rounds: int = 6) -> None:
    for _ in range(rounds):
        if not await conv.asking():
            return
        await conv.submit(*(tap(c) for c in conv.on_screen()))
    raise AssertionError("the questions never end")


# --------------------------------------------------------------------------------------------------------- the numbers
async def test_one_line_gets_two_small_batches_with_the_feature_card_first() -> None:
    conv = await talk(ONE_LINE)
    first = conv.on_screen()
    assert first[0].type == "features" and len(first) <= 4
    assert sum(c.type == "features" for c in first) == 1
    await to_the_end(conv)
    assert len(conv.forms()) == 2
    assert all(len(g) <= 4 for f in conv.forms() for g in [[c for x in f["groups"] for c in x["cards"]]])  # fmt: skip
    assert 5 <= len(conv.shown()) <= 7
    assert not any(c.origin in ("closing", "followup") for c in conv.shown())


class MarkingGateway:
    """The mock gateway, but the planner has read the text: it marks these lines as said in these words."""

    def __init__(self, inner: Any, said: dict[str, str]) -> None:
        self.inner, self.said = inner, said
        self.plans: list[PlanInput] = []

    async def run(self, spec: Any, input: Any, ctx: Any) -> Any:
        res = await self.inner.run(spec, input, ctx)
        if spec.id == "cmp.plan_questions":
            inp = PlanInput.model_validate(input if isinstance(input, dict) else input.model_dump())
            self.plans.append(inp)
            lines = [
                x.model_copy(update={"can_ask": x.can_ask and x.id not in self.said})
                for x in inp.checklist
            ]
            out: PlanOutput = mock_plan(inp.model_copy(update={"checklist": lines}))
            marks = [MarkWire(id=k, mark="said", words=w) for k, w in self.said.items()]
            return res.model_copy(update={"output": out.model_copy(update={"marks": marks})})
        return res

    def __getattr__(self, name: str) -> Any:
        return getattr(self.inner, name)


def marking(said: dict[str, str]) -> MarkingGateway:
    from mde_compass.calls.testing import make_client

    return MarkingGateway(make_client(all_specs()), said)


COUNTING = [x.id for x in qc.checklist() if x.counts]
WORDS = {line_id: f"this is what we say about point {i} here" for i, line_id in enumerate(COUNTING)}


@pytest.mark.parametrize(("known", "fewest", "most"), [(6, 3, 5), (11, 0, 3)])
async def test_the_more_is_told_the_fewer_questions(known: int, fewest: int, most: int) -> None:
    """Half a page answers about half of what counts, a complete text nearly everything."""
    said = {k: WORDS[k] for k in COUNTING[:known]}
    conv = await talk(f"{ONE_LINE}. {'. '.join(said.values())}.", gateway=marking(said))
    await to_the_end(conv)
    assert fewest <= len(conv.shown()) <= most


async def test_a_mark_without_the_persons_words_does_not_close_a_line() -> None:
    gateway = marking({"money": "every member pays monthly"})  # nobody wrote that
    conv = await talk(ONE_LINE, gateway=gateway)
    await conv.submit(*(tap(c) for c in conv.on_screen()))
    second = {x.id: x.mark for x in gateway.plans[-1].checklist}
    assert second["money"] == "half_sure"


@pytest.mark.parametrize("words", ["you decide everything", "just build it"])
async def test_you_decide_everything_gets_the_feature_card_at_most(words: str) -> None:
    conv = await talk(f"{ONE_LINE}, {words}")
    assert len(conv.shown()) <= 1
    if conv.forms():
        assert conv.on_screen()[0].type == "features"
        await conv.submit(BatchAnswerItem(card_id=conv.on_screen()[0].id, action="you_decide"))
    assert await conv.state() != "INTERVIEWING" and len(conv.shown()) <= 1
    brief = await conv.package_brief()
    assert brief.package is not None and brief.package.features


async def _open_turn(conv: Talk) -> Any:
    """The engine's turn object on the stored session, to call the controller directly."""
    from mde_compass.domain.events import Command

    return await conv.service._load(
        conv.caller.tenant_id, conv.session_id, Command(event_id="evt_t", name="resume")
    )


ACTIONS = ("tap", "skip", "you_decide", "none", "own", "vague", "left")


def random_answer(rng: random.Random, card: Card) -> BatchAnswerItem | None:
    action = rng.choice(ACTIONS)
    if action == "left":
        return None  # the form left it blank
    if action in ("skip", "you_decide", "none"):
        return BatchAnswerItem(card_id=card.id, action=action)  # type: ignore[arg-type]
    if action == "own":
        return BatchAnswerItem(card_id=card.id, custom_text="Only people of our own street may")
    if action == "vague":
        return BatchAnswerItem(card_id=card.id, custom_text="not sure, maybe")
    if card.type == "features":
        choices: dict[str, Any] = {o.id: rng.choice(["first", "later", "no"]) for o in card.options}
        return BatchAnswerItem(card_id=card.id, value=choices)
    return tap(card)


@pytest.mark.parametrize("seed", range(12))
async def test_never_more_than_eight_and_never_twice(seed: int) -> None:
    rng = random.Random(seed)
    conv = await talk(ONE_LINE)
    for step in range(9):
        if await conv.state() == "INTERVIEWING" and conv.on_screen():
            answers = [a for c in conv.on_screen() if (a := random_answer(rng, c)) is not None]
            await conv.submit(*answers)
        if rng.random() < 0.5 or step > 5:
            await conv.command("ask_more")
    shown = conv.shown()
    assert len(shown) <= 8
    assert len({c.question for c in shown}) == len(shown)
    lines = [qc.lines_of(c.need_ids)[0] for c in shown]
    assert len(set(lines)) == len(lines), "a line was asked twice"
    brief = await conv.package_brief()
    assert brief.package is not None and brief.package.features


# ------------------------------------------------------------------------------------------------- answers and edits
async def test_the_answer_reaches_the_scope_and_the_package_and_survives_an_edit() -> None:
    conv = await talk(ONE_LINE)
    card = conv.on_screen()[0]
    choices: dict[str, Any] = {o.id: o.choice for o in card.options}
    ticked = [o for o in card.options if o.choice == "first"]
    choices[ticked[0].id], choices[ticked[1].id] = "no", "later"
    rest = [tap(c) for c in conv.on_screen()[1:]]
    await conv.submit(BatchAnswerItem(card_id=card.id, value=choices), *rest)
    brief = await conv.package_brief()
    status = {f.name: f.scope_status for f in brief.scope}
    assert status[ticked[0].label] == "out" and status[ticked[1].label] == "later"
    assert brief.package is not None
    assert {n.what: n.kind for n in brief.package.not_included}[ticked[0].label] == "refused"
    said = {u.id: u for u in brief.package.words}
    assert all(w in said for f in brief.package.features for w in f.words)

    # another answer is changed: the feature decisions stay as they were
    names = [f.name for f in brief.package.features]
    if rest:
        await conv.send(
            AnswerEdit(event_id=conv._id(), card_id=rest[0].card_id, value="B", custom_text=None)
        )
        again = await conv.package_brief()
        assert again.package is not None and [f.name for f in again.package.features] == names
        assert {f.name: f.scope_status for f in again.scope} == status

    # the card itself is changed: the line comes back, no question is asked twice
    choices[ticked[0].id] = "first"
    await conv.send(
        AnswerEdit(event_id=conv._id(), card_id=card.id, value=choices, custom_text=None)
    )
    last = await conv.package_brief()
    assert last.package is not None
    assert ticked[0].label in [f.name for f in last.package.features]
    assert {f.name: f.scope_status for f in last.scope}[ticked[0].label] == "in"
    await to_the_end(conv)
    lines = [qc.lines_of(c.need_ids)[0] for c in conv.shown()]
    assert len(set(lines)) == len(lines) and len(lines) <= 8


async def test_finish_with_defaults_takes_the_card_as_usual_not_as_said() -> None:
    conv = await talk(ONE_LINE)
    await conv.command("finish_with_defaults")
    brief = await conv.package_brief()
    assert brief.package is not None and brief.package.features
    assert {f.mark for f in brief.package.features if f.name in {o.label for o in conv.shown()[0].options if o.basis != "your_words"}} == {"usual"}  # fmt: skip
    assert len(conv.shown()) <= 4


# ------------------------------------------------------------------------------------------------- the one last question
async def test_a_last_question_only_when_something_is_unclear() -> None:
    conv = await talk(ONE_LINE)
    await conv.submit(*(tap(c) for c in conv.on_screen()))
    vague = [BatchAnswerItem(card_id=c.id, action="none") for c in conv.on_screen()]
    await conv.submit(*vague)  # "none of these" on questions that matter
    assert await conv.asking()
    last = conv.on_screen()
    assert len(last) == 1 and len(conv.forms()) == 3 and len(conv.shown()) <= 8
    await conv.submit(BatchAnswerItem(card_id=last[0].id, action="none"))
    assert not await conv.asking() and len(conv.forms()) == 3


async def test_nothing_unclear_means_no_last_question() -> None:
    conv = await talk(ONE_LINE)
    await to_the_end(conv)
    assert len(conv.forms()) == 2


# --------------------------------------------------------------------------------------------------------- look cards
async def test_a_look_answer_goes_to_the_look_and_costs_no_question() -> None:
    conv = await talk(ONE_LINE)
    turn = await _open_turn(conv)
    ctl = conv.service.interview
    before = ctl.room(turn).committed
    look = Card(
        id="Q-090",
        frame="planned",
        slots=[],
        type="look",
        question="Which style?",
        origin="look",
        look_question="style",
        options=[
            CardOption(id="A", label="Calm", look=LookSketch(style=StyleLook(density="calm"))),
            CardOption(id="B", label="Full", look=LookSketch(style=StyleLook(density="full"))),
        ],
    )
    turn.memory.put_qa(QaRecord(card_id=look.id, card=look, status="open"))
    assert ctl.room(turn).committed == before
    facts = len(turn.memory.facts)
    await ctl.on_answers(turn, [AnswerItem(look, "answer", "B")])
    package = turn.brief.package
    assert package is not None and package.look.style.label == "Full"
    assert package.look.style.words == [package.words[-1].id]
    assert len(turn.memory.facts) == facts and ctl.room(turn).committed == before
    qa = turn.memory.qa_for(look.id)
    assert qa is not None and qa.status == "answered"


# ------------------------------------------------------------------------------------------------- nothing is hard-wired
def test_no_word_of_the_test_idea_stands_in_code_prompts_or_data() -> None:
    files = [
        *ROOT.glob("engine/feature_*.py"),
        *ROOT.glob("engine/question_checklist.py"),
        *ROOT.glob("engine/question_talk.py"),
        *ROOT.glob("calls/propose_features/*"),
        *ROOT.glob("calls/plan_questions/*package*"),
        ROOT / "calls/plan_questions/mock.py",
        ROOT / "catalog/needs_checklist.yaml",
        ROOT / "catalog/feature_card.yaml",
    ]
    assert len(files) > 14
    for file in (f for f in files if f.is_file()):
        text = file.read_text(encoding="utf-8").casefold()
        for word in ("ladder", "drill", "neighbour", "yoga", "trek", "dating", "clinic"):
            assert word not in text, f"{word} in {file.name}"


# ----------------------------------------------------------------------------------------------- a complete document
DOCUMENT = """Requirements of the lending club
Members must be able to reserve a ladder for a day.
Members must be able to cancel a reservation.
Members must be able to see the free days of a tool.
Lenders must be able to add a tool with a photo.
Lenders must be able to block days in the calendar.
Lenders must be able to refuse a request.
Members must be able to rate a lender.
Members must be able to report a broken tool.
The team must be able to remove a listing.
Selling tools is out of scope.
"""


async def test_a_document_that_lists_the_features_gets_no_feature_card() -> None:
    svc = build_service(memory=True, compass_config=LIGHT)
    conv = await Talk.start(svc)
    assert isinstance(conv, Talk)
    res = await svc.ingest_upload(
        conv.caller, conv.session_id, "requirements.txt", DOCUMENT.encode()
    )
    conv.events.extend(res.events)
    await conv.say(ONE_LINE)
    assert conv.shown() and not any(c.type == "features" for c in conv.shown())
    brief = await conv.package_brief()
    package = brief.package
    assert package is not None
    named = {f.name for f in brief.scope if f.scope_status == "in"}
    assert len(named) >= 8 and named <= {f.name for f in package.features}
    words = {u.id: u for u in package.words}
    for feature in package.features:  # each stands on its sentence in the document
        if feature.name in named:
            assert feature.mark == "said" and feature.words
            assert all(words[w].origin == "document" for w in feature.words)


# ----------------------------------------------------------------------------------------- what stand-in talks showed
async def test_an_answer_never_replaces_the_idea() -> None:
    conv = await talk(ONE_LINE)
    turn = await _open_turn(conv)
    ctl = conv.service.interview
    before = turn.slots.get("idea.summary").value
    card = Card(
        id="Q-090", frame="planned", slots=[], type="open_prompt", question="Who should find each other here?",
        need_ids=["idea.summary"], origin="planner", intent="who", examples=["Families"],
    )  # fmt: skip
    turn.memory.put_qa(QaRecord(card_id=card.id, card=card, status="open"))
    await ctl.on_answers(turn, [AnswerItem(card, "answer", "Families of one street")])
    assert turn.slots.get("idea.summary").value == before
    assert any(
        "Families of one street" in f.statement + f.quote for f in turn.memory.active_facts()
    )


async def test_nothing_known_asks_what_it_is_about_and_shows_the_card_after_that() -> None:
    conv = await talk("i want app")
    (first,) = conv.on_screen()
    assert first.type != "features" and qc.lines_of(first.need_ids)[0] == "purpose"
    await conv.submit(
        BatchAnswerItem(card_id=first.id, custom_text="Neighbours lend each other ladders")
    )
    second = conv.on_screen()
    assert second[0].type == "features" and len(second) > 1
    await to_the_end(conv)
    assert sum(c.type == "features" for c in conv.shown()) == 1 and len(conv.shown()) <= 8


async def test_nothing_known_and_finished_early_still_has_features() -> None:
    conv = await talk("i want app")
    await conv.command("finish_with_defaults")
    brief = await conv.package_brief()
    assert brief.package is not None and brief.package.features
    assert {f.mark for f in brief.package.features} == {"usual"}


async def test_the_question_about_today_is_shown_after_the_first_sentence() -> None:
    conv = await talk(ONE_LINE)
    assert "purpose" in [qc.lines_of(c.need_ids)[0] for c in conv.on_screen()[1:]]


async def test_our_answers_are_not_the_persons_words() -> None:
    gateway = marking({})
    conv = await talk(ONE_LINE, gateway=gateway)
    await conv.submit(*(tap(c) for c in conv.on_screen()))
    last = gateway.plans[-1]
    assert set(last.project_terms) <= set(own_words([ONE_LINE]))
    assert last.chosen and last.earlier
