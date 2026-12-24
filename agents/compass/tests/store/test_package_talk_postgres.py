"""The package talk on the real database, with the service started anew before every step: somebody leaves, the program
is restarted, they come back, and nothing is lost (prompt 14, 3.1)."""

from __future__ import annotations

from typing import Any

import pytest
from sqlalchemy.engine import URL

from mde_compass.compose import build_service
from mde_compass.domain.cards import Card
from mde_compass.domain.events import BatchAnswer, BatchAnswerItem, PackageAction
from mde_compass.engine.service import Service
from mde_compass.testing import Conversation

pytestmark = pytest.mark.integration


async def test_leave_and_come_back_at_every_step(
    compass_database: URL, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("COMPASS_TALK", "package")
    dsn = compass_database.render_as_string(hide_password=False)

    def fresh() -> Service:
        return build_service(database_url=dsn, migrate=False)

    conv = await Conversation.start(fresh(), user="returning")
    await conv.say("An app where the neighbours in my street lend each other tools.")
    asked: list[str] = []
    for step in range(6):
        if await conv.state() == "BRIEF_REVIEW":
            break
        batch: Any = [e.payload for e in conv.events if e.type == "question_batch"][-1]
        cards = [Card.model_validate(c) for g in batch["groups"] for c in g["cards"]]
        asked += [c.question for c in cards]
        answers = [
            BatchAnswerItem(card_id=c.id, value={o.id: o.decision or "first" for o in c.options})
            if c.type == "features"
            else BatchAnswerItem(card_id=c.id, value=c.options[0].id)
            if c.options and c.type != "pick_many"
            else BatchAnswerItem(card_id=c.id, action="you_decide")
            for c in cards
        ]
        conv.service = fresh()
        await conv.send(
            BatchAnswer(event_id=f"evt_{step}", batch_id=batch["batch_id"], answers=answers)
        )
    assert len(asked) == len(set(asked))
    conv.service = fresh()
    before: Any = await conv.service.package_page(conv.caller, conv.session_id)
    feature = before["groups"][-1]["features"][0]
    await conv.send(
        PackageAction(
            event_id="evt_out", action="leave_out", target=feature["id"], decision="later"
        )
    )
    conv.service = fresh()
    page: Any = await conv.service.package_page(conv.caller, conv.session_id)
    assert page["version"] > before["version"]
    assert feature["name"] in [x["what"] for x in page["left_out"]]
    await conv.approve()
    conv.service = fresh()
    export: Any = await conv.service.export_full(conv.caller, conv.session_id)
    assert await conv.state() == "APPROVED"
    assert export["session"]["approved_hash"] == page["brief_hash"] == export["brief"]["_hash"]
