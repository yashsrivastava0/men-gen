"""A whole talk with the complete package (D-285), through the real service in mock mode: the questions, the look, the
writing, the approval page, one touch, undo, the yes and the export."""

from __future__ import annotations

import itertools
from pathlib import Path
from typing import Any

import pytest

from mde_compass.compose import build_service, product_config
from mde_compass.domain.events import (
    AnswerEdit,
    AssumptionDecision,
    BatchAnswer,
    BriefEdit,
    CardOthers,
    Command,
    GateDecision,
    PackageAction,
    UserMessage,
)
from mde_compass.domain.package import Package
from mde_compass.engine.look_contrast import with_status
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_project import project
from mde_compass.engine.ports import Caller
from mde_compass.engine.service import Service
from mde_core.errors import NotFound

ME = Caller(tenant_id="ten_a", user_id="usr_a")
EXAMPLE = Path(__file__).parents[1] / "fixtures" / "package" / "example-package.json"
IDEA = "An app where people in our village borrow tools from each other."


class Walk:
    """One person at the page: answers every form the same way and keeps what came back."""

    def __init__(self, svc: Service, sid: str) -> None:
        self.svc, self.sid = svc, sid
        self.n = itertools.count(1)
        self.cards: dict[str, Any] = {}
        self.events: list[Any] = []

    @classmethod
    async def start(cls) -> Walk:
        svc = build_service(memory=True, compass_config=product_config())
        s = await svc.create_session(ME, mode="guided", locale="en", user_label="A")
        return cls(svc, s.id)

    def eid(self) -> str:
        return f"evt_{next(self.n):04d}"

    async def send(self, event: Any) -> list[Any]:
        got = (await self.svc.handle_event(ME, self.sid, event)).events
        self.events += got
        assert not [e for e in got if e.type == "error"], got
        return list(got)

    async def open_cards(self) -> list[Any]:
        async with self.svc.store.begin(ME.tenant_id) as uow:
            qa = await uow.qa.list(self.sid)
        return [q for q in qa if q.status == "open" and q.asked_at is not None]

    async def state(self) -> str:
        return (await self.svc.get_session(ME, self.sid)).state

    async def record(self) -> Any:
        async with self.svc.store.begin(ME.tenant_id) as uow:
            return await uow.briefs.get(self.sid)

    async def with_example(self) -> Any:
        """The same session with the full example package in it (the mock writes a thin one)."""
        brief = (await self.record()).brief
        brief.package = Package.model_validate_json(EXAMPLE.read_text(encoding="utf-8"))
        brief = project(brief)
        brief.version += 1
        async with self.svc.store.begin(ME.tenant_id) as uow:
            await uow.briefs.save_version(self.sid, brief)
        return await self.record()

    async def answer(self, *, decide: bool = False) -> None:
        rows = await self.open_cards()
        answers: list[dict[str, Any]] = []
        for q in rows:
            self.cards[q.card_id] = q.card
            row: dict[str, Any] = {"card_id": q.card_id, "action": "answer"}
            if decide:
                row["action"] = "you_decide"
            elif q.card.type == "features":
                row["value"] = {o.id: o.choice for o in q.card.options}
            elif q.card.options:
                row["value"] = q.card.options[0].id
            else:
                row["custom_text"] = "like a paper notebook, calm and clear"
            answers.append(row)
        await self.send(
            BatchAnswer.model_validate(
                {"event_id": self.eid(), "batch_id": rows[0].batch_id, "answers": answers}
            )
        )

    async def to_review(self, idea: str = IDEA, *, decide: bool = False) -> None:
        await self.send(UserMessage(event_id=self.eid(), text=idea))
        for _ in range(8):
            if await self.state() == "BRIEF_REVIEW":
                return
            await self.answer(decide=decide)
        raise AssertionError(f"never got to the review: {await self.state()}")

    async def to_look(self) -> list[Any]:
        await self.send(UserMessage(event_id=self.eid(), text=IDEA))
        for _ in range(6):
            rows = await self.open_cards()
            if rows and rows[0].card.origin == "look":
                return rows
            await self.answer()
        raise AssertionError("no look batch")


async def test_a_whole_talk_from_the_first_line_to_the_yes() -> None:
    w = await Walk.start()
    await w.to_review()
    asked = [c for c in w.cards.values() if c.origin != "look"]
    look = [c for c in w.cards.values() if c.origin == "look"]
    assert 5 <= len(asked) <= 8
    assert 4 <= len(look) <= 5
    assert asked[0].type == "features"
    assert not any(e.type == "probe_result" for e in w.events)

    rec = await w.record()
    pack = rec.brief.package
    assert pack.written and run_checks(pack) == []
    assert any(u.text == IDEA for u in pack.words)
    chosen = next(c for c in look if c.look_question == "colours").options[0]
    assert chosen.look.palette is not None  # the four status colours are added by code
    assert pack.look.palette == with_status(chosen.look.palette)
    assert pack.look.colours.mark == "said"
    # the older sections say the same, for the agents behind this one
    assert {f.name for f in rec.brief.scope if f.scope_status == "in"} == {
        f.name for f in pack.features
    }
    assert len(rec.brief.screens) == len(pack.screens)
    assert rec.brief.meta.plan.interview_budget == "quick"

    view = await w.svc.package_view(ME, w.sid)
    assert view["ready"] is True and view["brief_hash"] == rec.hash
    document = await w.svc.package_document(ME, w.sid)
    assert IDEA in str(document["markdown"])

    out = await w.send(
        GateDecision(
            event_id=w.eid(),
            decision="approve",
            version=rec.version,
            brief_hash=rec.hash,
            section_hashes=rec.section_hashes,
        )
    )
    assert any(e.type == "brief_approved" for e in out)
    export = await w.svc.export_full(ME, w.sid)
    assert export["brief"]["package"]["written"] is True  # type: ignore[index,call-overload]


async def test_one_touch_is_one_change_and_undo_gives_the_same_hash() -> None:
    w = await Walk.start()
    await w.to_review()
    before = await w.record()
    out_goes = before.brief.package.features[1]
    await w.send(
        PackageAction(event_id=w.eid(), action="set_feature", target=out_goes.id, value="no")
    )
    after = await w.record()
    pack = after.brief.package
    assert out_goes.name not in [f.name for f in pack.features]
    assert any(n.what == out_goes.name and n.kind == "refused" for n in pack.not_included)
    assert any(d.what == out_goes.name for d in after.brief.declined)
    assert out_goes.name not in [f.name for f in after.brief.scope if f.scope_status == "in"]
    await w.send(Command(event_id=w.eid(), name="undo"))
    again = await w.record()
    assert again.hash == before.hash
    assert again.section_hashes == before.section_hashes


async def test_a_change_after_the_yes_needs_a_new_yes() -> None:
    w = await Walk.start()
    await w.to_review()
    rec = await w.record()
    yes = {"decision": "approve", "version": rec.version, "brief_hash": rec.hash}
    await w.send(GateDecision.model_validate({"event_id": w.eid(), **yes}))
    assert await w.state() == "APPROVED"
    await w.send(
        PackageAction(event_id=w.eid(), action="change_line", target="app.name", text="Leihkreis")
    )
    assert await w.state() == "BRIEF_REVIEW"
    now = await w.record()
    assert now.hash != rec.hash and now.brief.package.app.name.text == "Leihkreis"
    out = await w.send(GateDecision.model_validate({"event_id": w.eid(), **yes}))  # the old yes
    assert not any(e.type == "brief_approved" for e in out)


async def test_show_me_others_never_repeats_a_palette_and_keeps_the_question() -> None:
    w = await Walk.start()
    rows = await w.to_look()
    card = next(q.card for q in rows if q.card.look_question == "colours")
    seen = [o.look.palette.main for o in card.options]
    for _ in range(3):
        await w.send(CardOthers(event_id=w.eid(), card_id=card.id))
        rows = await w.open_cards()
        fresh = next(q.card for q in rows if q.card_id == card.id)
        colours = [o.look.palette.main for o in fresh.options]
        assert len(colours) == 4 and not set(colours) & set(seen)
        seen += colours
    assert len(rows) >= 3  # the other questions of the look are still there
    await w.answer()
    assert (await w.record()).brief.package.look.palette.main in seen[-4:]
    with pytest.raises(NotFound):
        await w.send(CardOthers(event_id=w.eid(), card_id=card.id))  # it is answered


async def test_finish_with_defaults_writes_at_once_and_asks_nothing_more() -> None:
    w = await Walk.start()
    await w.send(UserMessage(event_id=w.eid(), text=IDEA))
    await w.send(Command(event_id=w.eid(), name="finish_with_defaults"))
    assert await w.state() == "BRIEF_REVIEW"
    pack = (await w.record()).brief.package
    assert run_checks(pack) == []
    assert not any(f.mark == "said" and not f.words for f in pack.features)


async def test_a_talk_that_stopped_while_writing_goes_on_with_the_next_message() -> None:
    w = await Walk.start()
    await w.to_look()
    async with w.svc.store.begin(
        ME.tenant_id
    ) as uow:  # the process died before the package was written
        session = await uow.sessions.get(w.sid)
        session.state = "SEEDING"
        await uow.sessions.save(session)
    await w.send(UserMessage(event_id=w.eid(), text="are you still there and is it ready"))
    assert (await w.record()).brief.package is not None
    assert await w.state() in ("BRIEF_REVIEW", "INTERVIEWING")


async def test_the_older_ways_to_edit_change_the_package_and_are_never_lost() -> None:
    w = await Walk.start()
    await w.to_review()
    rec = await w.with_example()
    row = rec.brief.package.assumed[0]
    assert row.ref in [a.id for a in rec.brief.assumptions]
    await w.send(AssumptionDecision(event_id=w.eid(), id=row.ref, decision="accept"))
    pack = (await w.record()).brief.package
    assert next(a for a in pack.assumed if a.id == row.id).state == "accepted"
    words = len(pack.words)
    first = rec.brief.package.features[0]
    await w.send(
        BriefEdit(event_id=w.eid(), item_id=f"scope.{first.ref}.name", value="A quite new name")
    )
    assert (await w.record()).brief.package.features[0].name == "A quite new name"
    asked = next(c for c in w.cards.values() if c.origin == "question" or c.type == "choose_one")
    await w.send(AnswerEdit(event_id=w.eid(), card_id=asked.id, value=asked.options[1].id))
    assert "A quite new name" in [u.text for u in (await w.record()).brief.package.words[words:]]
    # without a model a new answer cannot be read into the package: it is said, never silently dropped
    notices = [e for e in w.events[-6:] if e.type == "notice"]
    assert notices and asked.options[1].label[:20] in str([e.payload for e in notices])
