"""What an independent review of the package found, each as the person met it (D-285)."""

from __future__ import annotations

import sys
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest

from mde_compass.compose import build_service, product_config
from mde_compass.domain.claims import Chunk
from mde_compass.domain.events import (
    AnswerEdit,
    BatchAnswer,
    BatchAnswerItem,
    BriefEdit,
    Command,
    GateDecision,
    PackageAction,
    UserMessage,
)
from mde_compass.domain.package import (
    FeatureCard,
    Line,
    NotIncluded,
    Package,
    RuleRecord,
    UserWords,
)
from mde_compass.engine import package_words
from mde_compass.engine.package_change import MAX_REPLY, short_plain
from mde_compass.engine.package_words import Talk, collect_words, keep_document
from mde_compass.engine.package_write import Run, strip_refused

sys.path.insert(0, str(Path(__file__).parent))
from test_package_whole_talk import IDEA, ME, Walk

KEY = "sk-" + "proj-" + "Ab1Cd2Ef3" * 5
UPLOAD = b"# Rules\n\n- A loan lasts 14 days.\n"


async def _touch(w: Walk, **k: Any) -> list[Any]:
    return await w.send(PackageAction(event_id=w.eid(), **k))


async def _pack(w: Walk) -> Any:
    return (await w.record()).brief.package


async def _upload(w: Walk) -> None:
    await w.svc.ingest_upload(ME, w.sid, "rules.md", UPLOAD)
    for _ in range(3):
        if await w.state() == "BRIEF_REVIEW":
            return
        await w.answer()
    raise AssertionError(await w.state())


async def test_a_document_after_the_writing_keeps_what_was_changed_by_hand() -> None:
    w = await Walk.start()
    await w.to_review()
    await _touch(w, action="change_line", target="app.name", text="Leihkreis")
    await _touch(w, action="change_line", target="app.place", text="Only in Porto")
    await _upload(w)
    app = (await _pack(w)).app
    assert (app.name.text, app.name.mark) == ("Leihkreis", "said")
    assert (app.place.text, app.place.mark) == ("Only in Porto", "said")


async def test_undo_stops_at_a_second_writing_and_works_after_it() -> None:
    w = await Walk.start()
    await w.to_review()
    await _touch(w, action="change_line", target="app.name", text="First name")
    await _upload(w)
    written = await w.record()
    out = await w.send(Command(event_id=w.eid(), name="undo"))
    assert any(e.payload.get("code") == "undo_failed" for e in out if e.type == "notice")
    assert (await w.record()).hash == written.hash
    await _touch(w, action="change_line", target="app.name", text="Second name")
    await w.send(Command(event_id=w.eid(), name="undo"))
    assert (await w.record()).hash == written.hash


async def test_undo_after_the_yes_asks_for_a_new_yes() -> None:
    w = await Walk.start()
    await w.to_review()
    f = (await _pack(w)).features[1]
    await _touch(w, action="set_feature", target=f.id, value="no")
    rec = await w.record()
    await w.send(
        GateDecision(
            event_id=w.eid(),
            decision="approve",
            version=rec.version,
            brief_hash=rec.hash,
            section_hashes=rec.section_hashes,
        )
    )
    assert await w.state() == "APPROVED"
    out = await w.send(Command(event_id=w.eid(), name="undo"))
    assert await w.state() == "BRIEF_REVIEW"
    assert any(e.type == "brief_ready" for e in out)


async def test_a_key_typed_into_a_form_or_an_edit_is_never_kept() -> None:
    w = await Walk.start()
    await w.send(UserMessage(event_id=w.eid(), text=IDEA))
    await w.answer()
    rows = await w.open_cards()
    answers = [BatchAnswerItem(card_id=q.card_id, custom_text=f"use {KEY}") for q in rows]
    await w.send(BatchAnswer(event_id=w.eid(), batch_id=rows[0].batch_id, answers=answers))
    for _ in range(4):
        if await w.state() == "BRIEF_REVIEW":
            break
        await w.answer()
    ref = (await _pack(w)).features[0].ref
    await w.send(
        BriefEdit(event_id=w.eid(), item_id=f"scope.{ref}.intent", value=f"It sends {KEY}")
    )
    async with w.svc.store.begin(ME.tenant_id) as uow:
        qa = await uow.qa.list(w.sid)
    kept = (await w.record()).brief.model_dump_json() + str([q.model_dump() for q in qa])
    assert KEY not in kept


async def test_a_second_click_on_a_line_that_is_gone_is_said_plainly() -> None:
    w = await Walk.start()
    await w.to_review()
    f = (await _pack(w)).features[-1]
    for value in ("later", "no"):
        out = (
            await w.svc.handle_event(
                ME,
                w.sid,
                PackageAction(event_id=w.eid(), action="set_feature", target=f.id, value=value),
            )
        ).events
        assert not [e for e in out if e.type == "error"]


def _kept(*texts: tuple[str, str]) -> Package:
    pack = Package()
    pack.words = [
        UserWords(id=f"U{n:02d}", asked=head, text=text, origin="document", source="SRC-001")
        for n, (head, text) in enumerate(texts, 1)
    ]
    return pack


def test_a_message_that_quotes_the_document_keeps_what_it_adds() -> None:
    line = "We deliver within 3 days across the whole city and its suburbs."
    rows = collect_words(
        Talk(messages=[("a", "An app"), ("b", f"{line} No longer true, never on Sundays!")]),
        _kept(("Delivery", line)),
    )
    assert "No longer true, never on Sundays!" in [u.text for u in rows]


def test_the_same_line_under_two_headings_is_two_lines() -> None:
    pack = _kept(("Delivery", "Free for members"), ("Returns", "Free for members"))
    assert [u.asked for u in collect_words(Talk(), pack)] == ["Delivery", "Returns"]


def test_a_document_that_is_too_long_is_not_cut_in_silence(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(package_words, "DOCUMENT_CHARS", 30)
    chunk = Chunk(
        id="CHK-1", source_id="SRC-001", index=0, text="A first short line.\nA second one."
    )
    assert keep_document(Package(), [chunk], []) == len("A second one.")


def test_a_line_the_person_said_is_never_taken_out() -> None:
    said = "The team reviews each new tool within 2 days"
    pack = Package(
        features=[
            FeatureCard(
                id="F01",
                name="Tools",
                what_if=[
                    Line(text=said, mark="said", words=["U01"]),
                    Line(text="People leave reviews", mark="guess"),
                ],
            )
        ],
        not_included=[NotIncluded(id="N01", what="Reviews", kind="refused")],
        words=[UserWords(id="U01", text=said, origin="message")],
    )
    none: Any = None
    strip_refused(pack, Run(ports=none, ctx=none))
    assert said in [x.text for x in pack.features[0].what_if]
    assert "People leave reviews" not in [x.text for x in pack.features[0].what_if]


async def test_resume_goes_on_with_the_writing() -> None:
    w = await Walk.start()
    await w.to_look()
    async with w.svc.store.begin(ME.tenant_id) as uow:
        session = await uow.sessions.get(w.sid)
        session.state = "SEEDING"
        await uow.sessions.save(session)
    await w.send(Command(event_id=w.eid(), name="resume"))
    assert (await _pack(w)).written


async def test_with_the_package_switched_off_a_document_does_not_start_the_writing() -> None:
    w = await Walk.start()
    await w.to_review()
    config = product_config()
    interview = replace(config.interview, package_enabled=False)
    off = replace(config, interview=interview)
    old = build_service(memory=True, compass_config=off)
    old.store = w.svc.store
    await old.ingest_upload(ME, w.sid, "rules.md", UPLOAD)
    assert await w.state() != "SEEDING"


def test_what_a_model_tells_the_person_is_plain_and_short() -> None:
    pack = Package(rules=[RuleRecord(id="R05", text="One tool at a time")])
    told = short_plain(pack, "I rewrote R05. " + "More words follow here. " * 200)
    assert "R05" not in told and len(told) <= MAX_REPLY


async def test_an_answer_changed_later_counts_and_undo_gives_the_old_one(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    w = await Walk.start()
    await w.to_review()
    card = next(c for c in w.cards.values() if c.type == "choose_one" and c.origin != "look")

    async def understood(turn: Any, text: str, *, about: str = "") -> None:
        """Without a model nothing can read a new answer: here it changes one line."""
        event = PackageAction(
            event_id="evt_x", action="change_line", target="app.goal", text=text[:200]
        )
        await w.svc.package.act(turn, event)

    async def stored() -> Any:
        async with w.svc.store.begin(ME.tenant_id) as uow:
            return next(q.answer for q in await uow.qa.list(w.sid) if q.card_id == card.id)

    before = await stored()
    monkeypatch.setattr(w.svc.package, "on_text", understood)
    await w.send(AnswerEdit(event_id=w.eid(), card_id=card.id, value=card.options[1].id))
    assert await stored() == card.options[1].id != before
    await w.send(Command(event_id=w.eid(), name="undo"))
    assert await stored() == before
