"""People who do not talk the way a form expects: what ten test users broke, and what happens now (D-285)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import pytest

from mde_compass.domain.events import (
    BatchAnswer,
    BatchAnswerItem,
    Command,
    GateDecision,
    PackageAction,
    UserMessage,
)

sys.path.insert(0, str(Path(__file__).parent))
from test_package_whole_talk import IDEA, ME, Walk


async def _say(w: Walk, text: str) -> list[Any]:
    return await w.send(UserMessage(event_id=w.eid(), text=text))


async def _do(w: Walk, name: Any) -> list[Any]:
    return await w.send(Command(event_id=w.eid(), name=name))


def _yes(w: Walk, rec: Any) -> GateDecision:
    return GateDecision(
        event_id=w.eid(),
        decision="approve",
        version=rec.version,
        brief_hash=rec.hash,
        section_hashes=rec.section_hashes,
    )


def _codes(events: list[Any]) -> list[str]:
    return [str(e.payload.get("code")) for e in events if e.type == "notice"]


@pytest.mark.parametrize("approved", [False, True])
async def test_a_pause_on_the_page_comes_back_to_the_page(approved: bool) -> None:
    w = await Walk.start()
    await w.to_review()
    before = await w.record()
    if approved:
        await w.send(_yes(w, before))
    was = await w.state()
    await _say(w, "brb")
    assert await w.state() == "PAUSED"
    await _do(w, "resume")
    assert await w.state() == was
    await _say(w, "wait")
    await _say(w, "hello?")
    assert await w.state() == was
    assert (await w.record()).hash == before.hash
    assert "brb" not in [u.text for u in (await w.record()).brief.package.words]


async def test_undo_with_nothing_to_undo_says_so() -> None:
    w = await Walk.start()
    await w.to_review()
    out = await _do(w, "undo")
    assert "nothing_to_undo" in _codes(out)
    assert await w.state() == "BRIEF_REVIEW"
    await w.send(_yes(w, await w.record()))
    await _do(w, "undo")
    assert await w.state() == "APPROVED"


async def test_hello_in_the_middle_shows_the_question_again_not_the_first_page() -> None:
    w = await Walk.start()
    await _say(w, IDEA)
    first = (await w.open_cards())[0].card_id
    out = await _say(w, "hello?")
    cards = [e.payload["card"] for e in out if e.type == "card"]
    assert [c["id"] for c in cards] == [first]


@pytest.mark.parametrize(
    "text",
    [
        "stop asking",
        "just build it",
        "enough",
        "you decide everything",
        "और सवाल मत पूछो",
        "आप ही सब तय करो",
        "ab aur sawaal mat pucho",
    ],
)
async def test_enough_means_enough(text: str) -> None:
    w = await Walk.start()
    await _say(w, IDEA)
    await _say(w, text)
    assert await w.state() == "BRIEF_REVIEW"


async def test_you_decide_everything_on_the_look_and_on_the_page() -> None:
    w = await Walk.start()
    await w.to_look()
    await _say(w, "you decide everything")
    assert await w.state() == "BRIEF_REVIEW"
    before = (await w.record()).hash
    out = await _say(w, "you decide everything")
    assert "marked as our guess" in str([e.payload for e in out])
    assert (await w.record()).hash == before


async def test_a_question_back_is_about_the_first_question_on_screen() -> None:
    w = await Walk.start()
    await _say(w, IDEA)
    rows = await w.open_cards()
    out = await _say(w, "what do you mean?")
    assert [e.payload["card"]["id"] for e in out if e.type == "card"] == [rows[0].card_id]
    assert len(await w.open_cards()) == len(rows)


@pytest.mark.parametrize(
    ("name", "data"), [("empty.md", b""), ("photo.png", b"\x89PNG\r\n\x1a\n" + b"0" * 64)]
)
async def test_a_file_that_cannot_be_read_changes_nothing(name: str, data: bytes) -> None:
    w = await Walk.start()
    await w.to_review()
    await w.send(_yes(w, await w.record()))
    before = await w.record()
    out = (await w.svc.ingest_upload(ME, w.sid, name, data)).events
    said = [str(e.payload.get("text")) for e in out if e.type in ("assistant_message", "notice")]
    assert said and not any(".." in x for x in said)
    assert await w.state() == "APPROVED"
    assert (await w.record()).hash == before.hash


async def test_one_letter_is_no_yes_and_an_old_window_gets_none() -> None:
    w = await Walk.start()
    await w.to_review()
    old = await w.record()
    await _say(w, "k")
    assert await w.state() == "BRIEF_REVIEW"
    f = old.brief.package.features[1]
    await w.send(PackageAction(event_id=w.eid(), action="set_feature", target=f.id, value="no"))
    await w.send(_yes(w, await w.record()))
    out = await w.send(_yes(w, old))
    assert "gate_blocked" in _codes(out)
    lines = [e.payload["blockers"] for e in out if e.type == "brief_ready"][-1]
    assert len(lines) == len(set(lines))


async def test_a_second_window_hears_that_the_first_answers_count() -> None:
    w = await Walk.start()
    await _say(w, IDEA)
    rows = await w.open_cards()
    await w.answer()
    late = [BatchAnswerItem(card_id=rows[1].card_id, custom_text="quite another answer")]
    out = await w.send(BatchAnswer(event_id=w.eid(), batch_id=rows[0].batch_id or "", answers=late))
    assert "answered_already" in _codes(out)


@pytest.mark.parametrize("name", ["back", "finish_with_defaults", "ask_more"])
async def test_the_questions_do_not_open_again_over_what_was_changed_by_hand(name: str) -> None:
    w = await Walk.start()
    await w.to_review()
    f = (await w.record()).brief.package.features[1]
    await w.send(
        PackageAction(event_id=w.eid(), action="change_line", target=f"{f.id}.name", text="My own")
    )
    before = await w.record()
    await _do(w, name)
    assert await w.state() == "BRIEF_REVIEW"
    assert (await w.record()).hash == before.hash


async def test_what_was_taken_out_comes_back_whole_in_the_talk() -> None:
    w = await Walk.start()
    await w.to_review()
    pack = (await w.record()).brief.package
    f = pack.features[1]
    for value in ("no", "first"):
        now = (await w.record()).brief.package
        target = f.id if value == "no" else next(n.id for n in now.not_included if n.what == f.name)
        await w.send(
            PackageAction(event_id=w.eid(), action="set_feature", target=target, value=value)
        )
    now = (await w.record()).brief.package
    assert [x.id for x in now.features] == [x.id for x in pack.features]
    assert [x.id for x in now.screens] == [x.id for x in pack.screens]
    assert [x.id for x in now.rules] == [x.id for x in pack.rules]
