"""The package inside the real service: built at the end of the talk, changed on its page, undone, frozen by the yes."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, cast

import pytest

from mde_compass.compose import build_service
from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import Card
from mde_compass.domain.events import (
    AnswerEdit,
    ApproveAll,
    BatchAnswer,
    BatchAnswerItem,
    BriefEdit,
    Command,
    GateDecision,
    PackageAction,
)
from mde_compass.domain.hashing import brief_hash
from mde_compass.testing import Conversation
from mde_core.errors import NotFound

IDEA = "An app where the neighbours in my street lend each other tools. No chat please."


@pytest.fixture(autouse=True)
def _package_talk(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("COMPASS_TALK", "package")


def _answer(card: Card) -> BatchAnswerItem:
    if card.type == "features":
        value: Any = {o.id: o.decision or "first" for o in card.options}
        return BatchAnswerItem(card_id=card.id, value=value)
    if not card.options:
        return BatchAnswerItem(card_id=card.id, action="you_decide")
    return BatchAnswerItem(card_id=card.id, value=card.options[0].id)


async def _to_page(
    idea: str = IDEA, answer: Callable[[Card], BatchAnswerItem] = _answer
) -> tuple[Any, Conversation, list[Card]]:
    service = build_service(memory=True)
    conv = await Conversation.start(service)
    await conv.say(idea)
    cards: list[Card] = []
    for n in range(8):
        if await conv.state() == "BRIEF_REVIEW":
            break
        batch = next(
            cast(Any, e.payload) for e in reversed(conv.events) if e.type == "question_batch"
        )
        shown = [Card.model_validate(c) for g in batch["groups"] for c in g["cards"]]
        cards += shown
        await conv.send(
            BatchAnswer(
                event_id=f"evt_b{n}",
                batch_id=batch["batch_id"],
                answers=[answer(c) for c in shown],
            )
        )
    assert await conv.state() == "BRIEF_REVIEW"
    return service, conv, cards


async def _page(service: Any, conv: Conversation, version: int | None = None) -> dict[str, Any]:
    return await service.package_page(conv.caller, conv.session_id, version=version)


async def _act(conv: Conversation, n: int, **action: Any) -> Any:
    return await conv.send(PackageAction(event_id=f"evt_a{n}", **action))


def _features(page: dict[str, Any]) -> dict[str, str]:
    return {f["id"]: f["name"] for g in page["groups"] for f in g["features"]}


async def test_the_page_carries_the_hash_that_the_yes_freezes() -> None:
    service, conv, _ = await _to_page()
    page = await _page(service, conv)
    raw = await service.get_brief(conv.caller, conv.session_id)
    assert (page["version"], page["brief_hash"]) == (raw["version"], raw["_hash"])
    assert page["approvable"] and page["blockers"] == []
    await conv.send(
        GateDecision(
            event_id="evt_yes",
            decision="approve",
            version=page["version"],
            brief_hash=page["brief_hash"],
        )
    )
    assert await conv.state() == "APPROVED"
    session = await service.get_session(conv.caller, conv.session_id)
    assert session.approved_hash == page["brief_hash"]
    handoff = await service.handoff(conv.caller, conv.session_id)
    assert all("package" in view for view in handoff["views"].values())


async def test_an_old_page_cannot_be_approved() -> None:
    service, conv, _ = await _to_page()
    page = await _page(service, conv)
    some = next(iter(_features(page)))
    await _act(conv, 1, action="leave_out", target=some, decision="later")
    await conv.send(
        GateDecision(
            event_id="evt_yes",
            decision="approve",
            version=page["version"],
            brief_hash=page["brief_hash"],
        )
    )
    assert await conv.state() == "BRIEF_REVIEW"


async def test_rebuilding_from_the_slots_changes_nothing() -> None:
    service, conv, _ = await _to_page()
    turn = await service._load(
        conv.caller.tenant_id, conv.session_id, Command(event_id="x", name="resume")
    )
    before = brief_hash(turn.brief)
    for _ in range(3):
        service._rebuild(turn)
        assert brief_hash(turn.brief) == before
        service._resync_slots(turn)


async def test_leave_out_bring_in_and_undo() -> None:
    service, conv, _ = await _to_page()
    first = await _page(service, conv)
    target, name = next(
        (i, n)
        for g in first["groups"]
        if g["id"] == "safety"
        for i, n in ((f["id"], f["name"]) for f in g["features"])
    )
    out = await _act(
        conv, 1, action="leave_out", target=target, decision="no", text="not needed here"
    )
    assert [e.type for e in out.events].count("brief_patch") == 1
    page = await _page(service, conv)
    assert name not in _features(page).values()
    left = next(x for x in page["left_out"] if x["what"] == name)
    assert left["kind"] == "refused" and "not needed here" in left["quote"]
    assert page["brief_hash"] != first["brief_hash"]
    await conv.send(Command(event_id="evt_undo", name="undo"))
    back = await _page(service, conv)
    assert _features(back) == _features(first)
    assert back["brief_hash"] == first["brief_hash"]
    await _act(conv, 2, action="leave_out", target=target, decision="later")
    page = await _page(service, conv)
    nin = next(x["id"] for x in page["left_out"] if x["what"] == name)
    await _act(conv, 3, action="bring_in", target=nin)
    assert name in _features(await _page(service, conv)).values()


async def test_a_changed_line_keeps_the_persons_words() -> None:
    service, conv, _ = await _to_page()
    page = await _page(service, conv)
    line = page["assumed"][0]
    await _act(
        conv,
        1,
        action="change",
        target=line["target"],
        line=line["line"],
        text="Exactly 41 lent drills a week",
    )
    doc = (await service.package_document(conv.caller, conv.session_id))["markdown"]
    assert "Exactly 41 lent drills a week" in doc
    brief = Brief.model_validate(
        {
            k: v
            for k, v in (await service.get_brief(conv.caller, conv.session_id)).items()
            if not k.startswith("_")
        }
    )
    assert brief.package is not None
    assert any(w.answer == "Exactly 41 lent drills a week" for w in brief.package.user_words)


async def test_the_size_is_theirs_and_stays() -> None:
    service, conv, _ = await _to_page()
    await _act(conv, 1, action="set_size", band="large")
    size = (await _page(service, conv))["size"]
    assert (size["band"], size["set_by_user"]) == ("large", True)


async def test_a_feature_answer_changed_later_changes_the_package_and_asks_nothing() -> None:
    service, conv, cards = await _to_page()
    card = next(c for c in cards if c.type == "features")
    page = await _page(service, conv)
    names = set(_features(page).values())
    option = next(
        o
        for o in card.options
        if o.group == "safety" and o.label.replace("[mock]", "").strip() in names
    )
    value: Any = {o.id: o.decision or "first" for o in card.options} | {option.id: "no"}
    out = await conv.send(AnswerEdit(event_id="evt_e1", card_id=card.id, value=value))
    assert not [e for e in out.events if e.type in ("question_batch", "card")]
    assert option.label not in _features(await _page(service, conv)).values()


async def test_a_look_answer_changed_later_keeps_the_page_changes() -> None:
    service, conv, cards = await _to_page()
    page = await _page(service, conv)
    target = next(f["id"] for g in page["groups"] if g["id"] == "safety" for f in g["features"])
    await _act(conv, 1, action="leave_out", target=target, decision="no")
    colours = next(c for c in cards if c.look_part == "colours")
    other = colours.options[1]
    assert other.look is not None and other.look.colours is not None
    await conv.send(
        AnswerEdit(event_id="evt_e1", card_id=colours.id, value=other.id, strength="rule")
    )
    raw = await service.get_brief(conv.caller, conv.session_id)
    look = raw["package"]["look"]
    assert look["palette"]["main"] == other.look.colours.main
    assert look["colours"]["strength"] == "rule"
    assert target not in [f["id"] for f in raw["package"]["features"]]


async def test_the_older_sections_change_only_through_the_package() -> None:
    service, conv, _ = await _to_page()
    before = await service.get_brief(conv.caller, conv.session_id)
    path = f"scope.{before['scope'][0]['id']}.name"
    out = await conv.send(BriefEdit(event_id="evt_e", item_id=path, value="Something else"))
    assert "edit_unavailable" in [e.payload.get("code") for e in out.events]
    after = await service.get_brief(conv.caller, conv.session_id)
    assert after["_hash"] == before["_hash"]


async def test_approve_all_freezes_the_page_as_it_stands() -> None:
    service, conv, _ = await _to_page()
    page = await _page(service, conv)
    await conv.send(
        ApproveAll(event_id="evt_all", version=page["version"], brief_hash=page["brief_hash"])
    )
    assert await conv.state() == "APPROVED"
    assert (await service.get_session(conv.caller, conv.session_id)).approved_hash == page[
        "brief_hash"
    ]


async def test_there_is_no_page_before_the_end_of_the_talk() -> None:
    service = build_service(memory=True)
    conv = await Conversation.start(service)
    await conv.say(IDEA)
    with pytest.raises(NotFound):
        await _page(service, conv)


async def test_secrets_typed_into_a_batch_are_not_stored() -> None:
    service = build_service(memory=True)
    conv = await Conversation.start(service)
    await conv.say(IDEA)
    batch = next(cast(Any, e.payload) for e in reversed(conv.events) if e.type == "question_batch")
    shown = [Card.model_validate(c) for g in batch["groups"] for c in g["cards"]]
    key = "sk-proj-" + "Ab1" * 14
    answers = [_answer(c) for c in shown]
    answers[-1] = answers[-1].model_copy(update={"custom_text": f"our key is {key}"})
    await conv.send(BatchAnswer(event_id="evt_b", batch_id=batch["batch_id"], answers=answers))
    assert key not in str(await service.export_full(conv.caller, conv.session_id))


async def test_a_picture_is_answered_and_not_kept() -> None:
    service = build_service(memory=True)
    conv = await Conversation.start(service)
    await conv.say(IDEA)
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    out = await service.ingest_upload(conv.caller, conv.session_id, "look.png", png)
    assert "pictures" in " ".join(str(e.payload.get("text")) for e in out.events)
    assert (await conv.brief())["sources"] == []


async def test_a_typed_wish_changes_the_page_and_a_typed_yes_freezes_it() -> None:
    service, conv, _ = await _to_page()
    first = await _page(service, conv)
    name = next(f["name"] for g in first["groups"] if g["id"] == "safety" for f in g["features"])
    await conv.say(f"Please leave out: {name}")
    page = await _page(service, conv)
    assert name not in _features(page).values()
    assert any(x["what"] == name and x["kind"] == "refused" for x in page["left_out"])
    await conv.say("yes")
    assert await conv.state() == "APPROVED"


async def test_what_the_talk_hands_to_the_package() -> None:
    """Words about the look refuse nothing in the app, ticks are not quoted as sentences, "you decide" is no rule, and
    what we took for a question left to us is named."""

    def answer(card: Card) -> BatchAnswerItem:
        item = _answer(card)
        if card.type == "features":
            value = {**cast(Any, item.value), card.options[-1].id: "no"}
            return item.model_copy(update={"value": value})
        if card.look_part == "colours":
            return item.model_copy(update={"custom_text": "soft, no neon"})
        if card.origin == "planner":
            return BatchAnswerItem(card_id=card.id, action="you_decide")
        return item

    service, conv, cards = await _to_page(f"{IDEA} You decide everything else.", answer)
    package = (await service.export_full(conv.caller, conv.session_id))["brief"]["package"]
    refused = {n["what"].casefold(): n for n in package["not_included"] if n["kind"] == "refused"}
    assert "chat" in refused and not [w for w in refused if "neon" in w]
    gone = next(c for c in cards if c.type == "features").options[-1].label
    assert refused[gone.casefold()]["quote"] == "" and refused[gone.casefold()]["words"]
    assert not [w for w in package["user_words"] if w["answer"].startswith("You decide")]
    assert not [r for r in package["rules"] if "You decide" in r["text"]]


async def test_we_say_back_only_what_they_said() -> None:
    conv = await Conversation.start(build_service(memory=True))
    await conv.say(IDEA)
    said = next(cast(Any, e.payload) for e in conv.events if e.type == "playback")
    rows = {i["key"]: i for i in said["items"]}
    assert "chat" in rows["scope.must_not"]["value"].casefold()
    assert set(rows) <= {"idea.summary", "idea.category", "scope.must_not"}
    assert rows["idea.category"]["basis"] == "suggestion"
