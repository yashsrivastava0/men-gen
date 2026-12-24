"""The talk that ends in the complete package (prompt 14, 3.1 to 3.4), driven through the controller in mock mode: how
many questions, in which steps, what is never asked, and what "you decide", editing and coming back do."""

from __future__ import annotations

import dataclasses
import json
from typing import Any

import pytest

from mde_compass.compose import build_service
from mde_compass.config import DEFAULT_CONFIG, PRODUCT_INTERVIEW_POLICY
from mde_compass.domain.cards import Card
from mde_compass.domain.events import (
    AnswerEdit,
    BatchAnswer,
    BatchAnswerItem,
    LookMore,
    QuestionBatch,
)
from mde_compass.engine.interview import AnswerItem
from mde_compass.engine.interview_package import answer_statement, plain_value
from mde_compass.engine.look_cards import shown_keys
from mde_compass.testing import Conversation
from mde_core.clock import FakeClock

ONE_LINE = (
    "An app where the people of one street lend each other tools, and always know who has what"
)
HALF_PAGE = (
    "We are a small club of forty people who keep bees on the roofs of our town. Every keeper has two to six hives. "
    "Today we write down in a paper book what we saw at a hive, and the book is always at the wrong roof. "
    "I want an app where a keeper opens a hive, writes what they saw, and the next keeper reads it before they go up. "
    "When a hive is weak, the others shall see it the same day and somebody can offer to help. "
    "Nobody pays for it, the club pays. "
    "Only members of the club may use it, and the chairwoman lets them in. "
    "We do not want a chat and no advertising. "
    "In winter nobody writes much, in May it is every day. The keepers are between twenty and eighty years old."
)
DOCUMENT = (
    "Our plan for the tool shed app.\n"
    "Residents see the list of tools with a photo and the state of each tool.\n"
    "Residents book a tool for a day.\n"
    "The owner of a tool says yes or no within one day.\n"
    "Residents get a reminder one evening before they bring it back.\n"
    "Every resident can report a broken tool.\n"
    "The caretaker sees all open bookings.\n"
    "Nobody pays in the app.\n"
    "Only residents of the street may join, the caretaker lets them in.\n"
    "Residents can add their own tools."
)


def _service(**policy: Any) -> Any:
    interview = dataclasses.replace(PRODUCT_INTERVIEW_POLICY, **policy)
    return build_service(
        memory=True,
        clock=FakeClock(),
        compass_config=dataclasses.replace(DEFAULT_CONFIG, interview=interview),
    )


async def _start(text: str, *, ui: str = "answer_all", locale: str = "en") -> Conversation:
    conv = await Conversation.start(_service(default_ui_mode=ui), locale=locale)
    await conv.say(text)
    return conv


def _batches(conv: Conversation) -> list[dict[str, Any]]:
    return [e.payload for e in conv.events if e.type == "question_batch"]


def _cards(batch: dict[str, Any]) -> list[Card]:
    return [Card.model_validate(c) for g in batch["groups"] for c in g["cards"]]


async def _qa(conv: Conversation) -> list[Any]:
    async with conv.service.store.begin(conv.caller.tenant_id) as uow:
        return list(await uow.qa.list(conv.session_id))


async def _counted(conv: Conversation) -> list[Any]:
    return [
        q
        for q in await _qa(conv)
        if q.card.origin != "look" and q.status not in ("dropped", "superseded")
    ]


async def _interview(conv: Conversation) -> dict[str, Any]:
    return dict((await conv.brief())["meta"]["interview"])


def _first_answer(card: Card) -> BatchAnswerItem:
    if card.type == "features":
        value: Any = {o.id: o.decision for o in card.options}
        return BatchAnswerItem(card_id=card.id, value=value)
    if card.options:
        return BatchAnswerItem(card_id=card.id, value=card.options[0].id)
    return BatchAnswerItem(card_id=card.id, custom_text="A quiet reading app, nothing blinks")


async def _submit(conv: Conversation, items: list[BatchAnswerItem], **kw: Any) -> None:
    batch = _batches(conv)[-1]
    await conv.send(
        BatchAnswer(event_id=conv._id(), batch_id=batch["batch_id"], answers=items, **kw)
    )


async def _play(conv: Conversation, action: str = "answer") -> list[list[Card]]:
    """Answers every batch until the questions are over; returns the batches as they were shown."""
    shown: list[list[Card]] = []
    for _ in range(8):
        if await conv.state() != "INTERVIEWING":
            return shown
        cards = _cards(_batches(conv)[-1])
        shown.append(cards)
        items = [
            _first_answer(c) if action == "answer" else BatchAnswerItem(card_id=c.id, action=action)  # type: ignore[arg-type]
            for c in cards
        ]
        await _submit(conv, items)
    raise AssertionError("the questions do not end")


def _never_twice(shown: list[list[Card]]) -> None:
    questions = [c.question for batch in shown for c in batch]
    assert len(questions) == len(set(questions))
    needs = [n for batch in shown for c in batch if c.origin == "planner" for n in c.need_ids]
    assert len(needs) == len(set(needs)), "two questions about the same line"


# ------------------------------------------------------------------------------------- how many, which
async def test_one_line_six_or_seven_questions_in_two_batches_then_the_look() -> None:
    conv = await _start(ONE_LINE)
    shown = await _play(conv)
    first, second, look = shown
    assert first[0].type == "features" and first[0].origin == "features"
    assert 3 <= len(first) <= 4 and 1 <= len(second) <= 4
    assert 6 <= len(first) + len(second) <= 7
    assert all(c.origin == "look" for c in look) and 3 <= len(look) <= 4
    _never_twice(shown)
    block = await _interview(conv)
    assert block["talk"] == "package" and block["hard_cap"] == 8
    assert block["questions_asked"] == len(first) + len(second)  # the look is not counted
    assert (block["features"], block["look"]) == ("answered", "answered")
    assert await conv.state() == "BRIEF_REVIEW"


@pytest.mark.parametrize(
    "text",
    [
        "An app for choir members to practise their voice part at home",
        "I want the best app for my best friends to plan who brings what",
        "App jisme dost milkar kharcha baant sakein",
        "मुझे अपनी सिलाई की दुकान के लिए एक ऐप चाहिए",
        "Something for lighthouse keepers. The lamp log, the ships, the fog horn.",
        "I want an app, urgent, ASAP!!! for counting birds with my class",
    ],
)
async def test_any_idea_gives_honest_questions_and_never_more_than_eight(text: str) -> None:
    conv = await _start(text)
    shown = await _play(conv)
    counted = await _counted(conv)
    assert 4 <= len(counted) <= 8, [q.card.question for q in counted]
    _never_twice(shown)
    for card in (c for batch in shown for c in batch if c.origin == "planner"):
        assert 3 <= len(card.options) <= 5 and card.custom_input.enabled and card.you_decide.enabled
        assert sum(o.recommended for o in card.options) <= 1
        assert card.unlocks and card.why_we_ask


async def test_half_a_page_three_to_five_questions_and_nothing_it_answered_already() -> None:
    conv = await _start(HALF_PAGE)
    shown = await _play(conv)
    counted = await _counted(conv)
    assert 3 <= len(counted) <= 5
    _never_twice(shown)
    asked = {n for q in counted for n in q.card.need_ids}
    assert "domain:N08" not in asked, "they said that nobody pays (CMP-15)"
    labels = " ".join(o.label.casefold() for q in counted for o in q.card.options)
    assert "chat" not in labels and "write to each other" not in labels and "advert" not in labels


async def test_a_full_document_at_most_three_questions_and_a_shorter_look() -> None:
    conv = await Conversation.start(_service(default_ui_mode="answer_all"))
    turn_facts = _document_facts()
    async with conv.service.store.begin(conv.caller.tenant_id) as uow:
        for fact in turn_facts:
            await uow.facts.add(conv.session_id, fact)
    await conv.say("Here is our plan, the document says it all")
    shown = await _play(conv)
    assert len(await _counted(conv)) <= 3
    assert len([c for batch in shown for c in batch if c.origin == "look"]) <= 3
    assert (await _interview(conv))["hard_cap"] == 3


def _document_facts() -> list[Any]:
    from mde_compass.domain.interview import Fact

    now = FakeClock().now()
    return [
        Fact(
            id=f"FCT-{i + 1:03d}",
            type="requirement",
            statement=line,
            quote=line,
            topics=["scope"],
            consumers=["all"],
            confidence=0.9,
            status="active",
            origin="document",
            source_ref="SRC-001",
            created_at=now,
            updated_at=now,
        )
        for i, line in enumerate(DOCUMENT.splitlines()[1:])
    ]


@pytest.mark.parametrize(
    "text",
    [
        "An app for beekeepers to log their hives. You decide everything.",
        "Bees, an app for my club. Just build it, no questions please.",
    ],
)
async def test_you_decide_everything_asks_the_feature_card_at_most(text: str) -> None:
    conv = await _start(text)
    shown = await _play(conv)
    assert len(await _counted(conv)) <= 1
    assert all(c.origin == "features" for batch in shown for c in batch)
    look = [q for q in await _qa(conv) if q.card.origin == "look"]
    assert look and all(q.status == "you_decide" for q in look), "we chose the look, and say so"
    assert await conv.state() == "BRIEF_REVIEW"


async def test_urgent_alone_is_not_you_decide_everything() -> None:
    conv = await _start("I urgently need an app where parents share the ride to football training")
    assert len(_cards(_batches(conv)[-1])) >= 3


async def test_a_vague_idea_gets_one_question_first() -> None:
    conv = await _start("I want an app")
    (only,) = _cards(_batches(conv)[-1])
    assert only.need_ids and "domain:N01" in only.need_ids
    await _submit(
        conv, [BatchAnswerItem(card_id=only.id, custom_text="My choir learns songs with it")]
    )
    cards = _cards(_batches(conv)[-1])
    assert cards[0].type == "features" and any(
        "choir" in o.label.casefold() for o in cards[0].options
    )
    await _play(conv)
    assert len(await _counted(conv)) <= 8


# --------------------------------------------------------------------------------------- what is refused
async def test_a_refused_thing_is_offered_nowhere() -> None:
    conv = await _start(
        "An app for a book club to choose the next book, no chat and never any payments"
    )
    shown = await _play(conv)
    text = " ".join(
        f"{c.question} {o.label}".casefold() for b in shown for c in b for o in c.options
    )
    assert not [w for w in ("chat", "write to each other", " pay") if w in text]


async def test_what_the_person_sets_to_no_is_not_brought_back() -> None:
    conv = await _start(ONE_LINE)
    cards = _cards(_batches(conv)[-1])
    row = next(o for o in cards[0].options if not o.from_user and o.decision == "first")
    value: Any = {row.id: "no"}
    items = [BatchAnswerItem(card_id=cards[0].id, value=value), *map(_first_answer, cards[1:])]
    await _submit(conv, items)
    brief = await conv.brief()
    names = [f["name"] for f in brief["scope"]]
    assert row.label not in names and len(names) == len(cards[0].options) - 1
    await _play(conv)
    turn = await _turn(conv)
    assert row.label in conv.service.interview.package.refused(turn)
    decided = conv.service.interview.feature_decisions(turn)
    assert decided is not None and [f.name for f in decided.refused] == [row.label]


async def _turn(conv: Conversation) -> Any:
    from mde_compass.domain.events import Command

    event = Command(event_id=conv._id(), name="prepare_questions")
    return await conv.service._load(conv.caller.tenant_id, conv.session_id, event)


# ------------------------------------------------------------------------------- the last question, room
async def test_an_unclear_answer_gets_one_last_question() -> None:
    conv = await _start(ONE_LINE)
    cards = _cards(_batches(conv)[-1])
    unclear = cards[1]
    items = [_first_answer(c) for c in cards if c.id != unclear.id]
    await _submit(
        conv, [*items, BatchAnswerItem(card_id=unclear.id, custom_text="it depends, not sure")]
    )
    shown = await _play(conv)
    counted = await _counted(conv)
    assert len(counted) <= 8
    refines = [q for q in counted if q.parent_card_id]
    assert [q.parent_card_id for q in refines] == [unclear.id], "asked once more, not twice"
    assert shown[-1][0].origin == "look"


async def test_skipping_everything_is_respected() -> None:
    conv = await _start(ONE_LINE)
    shown = await _play(conv, "skip")
    assert [c.origin for c in shown[1]] == ["look"] * len(shown[1]), "no second batch of questions"
    brief = await conv.brief()
    ours = [f for f in brief["scope"] if f["status"] == "assumed"]
    assert ours, "the proposed features stand"
    # only what their own first sentence says is theirs; a skipped card adds nothing to that
    theirs = [f for f in brief["scope"] if f not in ours]
    assert all(f["name"].lower() in ONE_LINE.lower() for f in theirs)
    assert [w["answer"] for w in brief["package"]["user_words"]] == [ONE_LINE]


async def test_ask_more_stays_within_eight() -> None:
    conv = await _start(ONE_LINE)
    await _play(conv)
    for _ in range(4):
        await conv.command("ask_more")
        await _play(conv)
        assert len(await _counted(conv)) <= 8
    assert any(e.payload.get("code") == "nothing_more" for e in conv.events if e.type == "notice")


@pytest.mark.parametrize("name", ["budget_quick", "budget_standard", "budget_thorough"])
async def test_the_size_commands_change_nothing(name: str) -> None:
    conv = await Conversation.start(_service(default_ui_mode="answer_all"))
    await conv.command(name)
    await conv.say(ONE_LINE)
    await conv.command(name)
    block = await _interview(conv)
    assert (block["target"], block["hard_cap"]) == (7, 8)
    await _play(conv)
    assert 6 <= len(await _counted(conv)) <= 7


# ------------------------------------------------------------------------------- one at a time, the look
async def test_one_at_a_time_shows_the_same_steps_card_by_card() -> None:
    conv = await _start(ONE_LINE, ui="one_at_a_time")
    seen: list[Card] = []
    for _ in range(20):
        if await conv.state() != "INTERVIEWING":
            break
        card = conv.last_card()
        assert card is not None and card.id not in {c.id for c in seen}
        seen.append(card)
        item = _first_answer(card)
        await conv.answer(item.value, custom=item.custom_text, card=card)
    assert await conv.state() == "BRIEF_REVIEW"
    assert seen[0].type == "features"
    origins = [c.origin for c in seen]
    assert origins == sorted(origins, key=lambda o: o == "look"), "the look comes last"
    look = [c for c in seen if c.origin == "look"]
    assert [c.progress.n for c in look if c.progress] == list(range(1, len(look) + 1))
    assert len(await _counted(conv)) == len(seen) - len(look) <= 8


async def test_a_look_answer_keeps_the_words_and_how_firm_they_are() -> None:
    conv = await _start(ONE_LINE)
    while _cards(_batches(conv)[-1])[0].origin != "look":
        await _submit(conv, [_first_answer(c) for c in _cards(_batches(conv)[-1])])
    cards = _cards(_batches(conv)[-1])
    colours = next(c for c in cards if c.look_part == "colours")
    items = [_first_answer(c) for c in cards if c.id != colours.id]
    await _submit(
        conv, [*items, BatchAnswerItem(card_id=colours.id, custom_text="It must be our green")]
    )
    answers = conv.service.interview.look_answers(await _turn(conv))
    assert len(answers) == len(cards)
    mine = next(a for a in answers if a.card.id == colours.id)
    assert mine.custom_text == "It must be our green" and mine.status == "answered"


async def test_show_me_others_replaces_the_colours_and_never_repeats_them() -> None:
    conv = await _start(ONE_LINE)
    while _cards(_batches(conv)[-1])[0].origin != "look":
        await _submit(conv, [_first_answer(c) for c in _cards(_batches(conv)[-1])])
    card = next(c for c in _cards(_batches(conv)[-1]) if c.look_part == "colours")
    assert card.more
    look_ids = [c.id for c in _cards(_batches(conv)[-1])]
    seen = set(shown_keys(card.options))
    svc = conv.service
    for _ in range(2):
        event = LookMore(event_id=conv._id(), card_id=card.id)
        turn = await svc._load(conv.caller.tenant_id, conv.session_id, event)
        await svc.interview.look_more(turn, card.id)
        (again,) = [e for e in turn.out if isinstance(e, QuestionBatch)]
        assert again.batch_id == card.batch_id and again.progress is not None
        assert [c.id for g in again.groups for c in g.cards] == look_ids, "the whole look batch"
        await svc._commit(turn)
        new = next(q.card for q in await _qa(conv) if q.card_id == card.id)
        keys = set(shown_keys(new.options))
        assert keys and not keys & seen
        assert new.you_decide.assumes in {o.id for o in new.options}
        seen |= keys
    assert len(await _counted(conv)) <= 7


# ----------------------------------------------------------------------------------- change, leave, return
async def test_an_earlier_answer_can_be_changed() -> None:
    conv = await _start(ONE_LINE)
    cards = _cards(_batches(conv)[-1])
    await _submit(conv, [_first_answer(c) for c in cards])
    row = next(o for o in cards[0].options if not o.from_user and o.decision == "first")
    value: Any = {row.id: "later"}
    await conv.send(AnswerEdit(event_id=conv._id(), card_id=cards[0].id, value=value))
    feature = next(f for f in (await conv.brief())["scope"] if f["name"] == row.label)
    assert feature["scope_status"] == "later"
    other = cards[1]
    await conv.send(AnswerEdit(event_id=conv._id(), card_id=other.id, value=other.options[1].id))
    current = next(q for q in await _qa(conv) if q.card_id == other.id and q.status != "superseded")
    assert current.answer == other.options[1].id
    await _play(conv)
    assert len(await _counted(conv)) <= 8


async def test_leaving_and_coming_back_asks_nothing_new() -> None:
    conv = await _start(ONE_LINE)
    before = [q.card_id for q in await _qa(conv)]
    await conv.command("prepare_questions")  # a page that comes back sends the last command again
    assert [q.card_id for q in await _qa(conv)] == before
    assert await conv.state() == "INTERVIEWING"


async def test_finish_now_leaves_features_and_look_as_our_choice() -> None:
    conv = await _start(ONE_LINE)
    batch = _batches(conv)[-1]
    await conv.send(
        BatchAnswer(event_id=conv._id(), batch_id=batch["batch_id"], answers=[], decide_rest=True)
    )
    assert await conv.state() == "BRIEF_REVIEW"
    qa = await _qa(conv)
    assert {q.status for q in qa if q.card.origin == "features"} == {"you_decide"}
    assert {q.status for q in qa if q.card.origin == "look"} == {"you_decide"}
    assert (await conv.brief())["scope"]


async def test_a_message_during_the_questions_closes_what_it_answers() -> None:
    conv = await _start(ONE_LINE)
    await conv.say("Nobody pays anything, it is free for everybody")
    turn = await _turn(conv)
    marks = {m.id: m for m in conv.service.interview.line_marks(turn)}
    assert marks["N08"].closed and marks["N08"].mark == "said"
    asked = next(q for q in await _qa(conv) if "domain:N08" in q.card.need_ids)
    assert asked.status == "dropped"


async def test_the_slots_the_look_replaces_are_never_asked() -> None:
    from mde_compass.catalog.look import replaced_slots

    conv = await _start(ONE_LINE)
    shown = await _play(conv)
    replaced = set(replaced_slots())
    assert replaced
    assert not replaced & {n for b in shown for c in b for n in [*c.need_ids, *c.slots]}


async def test_the_tier_talk_is_untouched() -> None:
    conv = await Conversation.start(_service(talk="tiers", default_ui_mode="answer_all"))
    await conv.say(ONE_LINE)
    cards = [c for b in _batches(conv) for c in _cards(b)]
    assert cards and not any(c.origin in ("features", "look") for c in cards)
    assert (await _interview(conv))["talk"] == "tiers"


async def test_another_idea_starts_again_within_the_eight() -> None:
    conv = await _start(ONE_LINE)
    await _submit(conv, [_first_answer(c) for c in _cards(_batches(conv)[-1])])
    svc = conv.service
    turn = await _turn(conv)
    await svc.interview.on_pivot(
        turn, "No, something else: an app for a choir to learn its songs", []
    )
    assert not turn.memory.open_qa()
    assert await svc.interview.next_question(turn) == "asked"
    fresh = turn.memory.open_qa()
    assert fresh[0].card.origin == "features", "the feature card is made again"
    counted = [
        q
        for q in turn.memory.qa
        if q.card.origin != "look" and q.status not in ("dropped", "superseded")
    ]
    assert len(counted) <= 8


async def _to_the_look(conv: Conversation) -> list[Card]:
    while _cards(_batches(conv)[-1])[0].origin != "look":
        await _submit(conv, [_first_answer(c) for c in _cards(_batches(conv)[-1])])
    return _cards(_batches(conv)[-1])


async def test_editing_a_look_answer_keeps_or_changes_how_firm_it_is() -> None:
    conv = await _start(ONE_LINE)
    cards = await _to_the_look(conv)
    colours = next(c for c in cards if c.look_part == "colours")
    svc = conv.service
    turn = await _turn(conv)
    items = [
        AnswerItem(c, "answer", c.options[0].id) for c in cards if c.options and c is not colours
    ]
    items.append(AnswerItem(colours, "answer", colours.options[0].id, strength="rule"))
    await svc.interview.on_answers(turn, items)

    def now() -> Any:
        return next(a for a in svc.interview.look_answers(turn) if a.card.id == colours.id)

    assert now().strength == "rule"
    await svc.interview.on_answer_edit(turn, colours.id, colours.options[1].id, None)
    assert (now().value, now().strength) == (colours.options[1].id, "rule"), "nobody said: it stays"
    await svc.interview.on_answer_edit(
        turn, colours.id, colours.options[1].id, None, strength="wish"
    )
    assert now().strength == "wish"
    await svc._commit(turn)
    assert (
        next(
            a for a in svc.interview.look_answers(await _turn(conv)) if a.card.id == colours.id
        ).strength
        == "wish"
    )


async def test_others_on_an_answered_card_keep_the_chosen_one() -> None:
    conv = await _start(ONE_LINE)
    cards = await _to_the_look(conv)
    colours = next(c for c in cards if c.look_part == "colours")
    svc = conv.service
    turn = await _turn(conv)
    await svc.interview.on_answers(turn, [AnswerItem(colours, "answer", colours.options[0].id)])
    await svc.interview.look_more(turn, colours.id)
    card = next(a for a in svc.interview.look_answers(turn) if a.card.id == colours.id).card
    assert card.options[0].id == colours.options[0].id and len(card.options) > 1
    assert len({o.id for o in card.options}) == len(card.options)


async def test_what_the_page_reads_from_the_batches() -> None:
    conv = await _start(ONE_LINE)
    assert all(b["progress"]["target"] == 7 for b in _batches(conv))
    cards = await _to_the_look(conv)
    assert _batches(conv)[-1]["progress"]["target"] == 7
    assert all(c.origin == "look" and c.look_part for c in cards)
    assert any(c.sketch for c in cards)


# ------------------------------------------------------------------------- what the planner is told, the facts
def test_a_stored_value_is_told_in_plain_words() -> None:
    record = {"id": "ROL-001", "name": "Owner", "_meta": {"tier": "T1"}, "provenance": ["evt_1"]}
    assert plain_value([record, {"name": "Borrower"}, {"id": "ROL-002"}, "Owner"]) == (
        "Owner, Borrower"
    )
    assert plain_value(None) == "" and plain_value({"id": "x", "tier": "T1"}) == ""


async def test_the_planner_reads_plain_text_and_only_their_words() -> None:
    conv = await _start(ONE_LINE)
    cards = _cards(_batches(conv)[-1])
    ours = cards[1]
    items = [_first_answer(c) for c in cards if c.id != ours.id]
    await _submit(conv, [*items, BatchAnswerItem(card_id=ours.id, action="you_decide")])
    turn = await _turn(conv)
    package = conv.service.interview.package
    assert package.texts(turn) == [ONE_LINE], "no sentence of ours"
    settled = package._settled(turn, conv.service.interview.line_marks(turn))
    text = "\n".join(settled)
    assert not [w for w in ("_meta", "provenance", "tier", "{", "ROL-") if w in text]
    best = ours.recommended_option()
    assert best is not None and f"we took: {best.label.replace('[mock] ', '')}" in text
    for line in settled:
        parts = line.split(": ", 1)[1].split("; ")
        assert len(parts) == len(set(parts)), "nothing is said twice"


async def test_a_statement_of_an_answer_reads_by_itself() -> None:
    conv = await _start(ONE_LINE)
    cards = _cards(_batches(conv)[-1])
    ours, theirs = cards[1], cards[2]
    await _submit(
        conv,
        [
            _first_answer(cards[0]),
            BatchAnswerItem(card_id=ours.id, action="you_decide"),
            _first_answer(theirs),
        ],
    )
    turn = await _turn(conv)
    said = {f.qa_card_id: f.statement for f in turn.memory.active_facts() if f.qa_card_id}
    for card in (ours, theirs):
        assert said[card.id].endswith(answer_statement("", card.question).strip())
        assert not said[card.id].startswith(("(", "learn"))
    assert not [t for t in said.values() if "learn:" in t or "[mock]" in t]


async def test_what_they_say_about_an_app_they_like_is_no_word_about_this_one() -> None:
    conv = await _start(ONE_LINE)
    look = await _to_the_look(conv)
    liked = next(c for c in look if not c.options)
    own = BatchAnswerItem(card_id=liked.id, custom_text="WhatsApp, I use it every day")
    await _submit(conv, [own if c.id == liked.id else _first_answer(c) for c in look])
    turn = await _turn(conv)
    package = conv.service.interview.package
    assert not [t for t in package.texts(turn) if "WhatsApp" in t]
    assert [t for t in package.texts(turn, look=True) if "WhatsApp" in t]
    marks = {m.id: m for m in conv.service.interview.line_marks(turn)}
    assert "whatsapp" not in marks["N30"].why.casefold()


async def test_two_features_they_named_are_not_joined() -> None:
    from mde_compass.domain.interview import FactEffect

    conv = await _start(ONE_LINE)
    turn = await _turn(conv)
    fact = _document_facts()[0]
    names = ["See earlier loans", "See all loans"]
    for i, name in enumerate(names):
        effect = FactEffect(slot_id="scope.features", value_json=json.dumps([{"name": name}]))
        turn.memory.add_fact(
            fact.model_copy(update={"id": f"FCT-9{i}0", "quote": name, "effects": [effect]})
        )
    rec = turn.slots.get("scope.features")
    turn.slots.write(
        "scope.features",
        [{"name": names[0]}],
        state="volunteered",
        provenance=(rec.provenance if rec else turn.slots.get("idea.summary").provenance)[-1],
        confidence=0.9,
        turn_id=turn.turn_id,
        remove=False,
    )
    package = conv.service.interview.package
    package._keep_every_feature(turn)
    listed = package._slot_list(turn, "scope.features")
    assert set(names) <= set(listed)
    assert {n.quote for n in package._named(turn) if n.name in names} == set(names)


async def test_the_plain_questions_stay_out_when_the_model_is_not_there_later() -> None:
    """They open a talk that could not begin otherwise, at most two of them; they never fill a later step."""
    conv = await _start(ONE_LINE)
    planner = conv.service.ports.question_planner

    async def down(ctx: Any, request: Any) -> Any:
        return await planner.fallback(ctx, request)

    package = conv.service.interview.package
    turn = await _turn(conv)
    original = planner.plan
    planner.plan = down
    try:
        first = await package._plan(turn, "first", (2, 3), card_first=False)
        assert not first.cards
        await package._fill_up(turn, "first", first, [])
        assert len(first.cards) == 2 and first.result.used_fallback
        later = await package._plan(turn, "second", (0, 4))
        await package._fill_up(turn, "second", later, [])
        assert not later.cards
    finally:
        planner.plan = original
