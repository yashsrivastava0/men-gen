"""A whole package talk on the real database: written, read by a second process, changed there, undone, approved (D-285)."""

from __future__ import annotations

from typing import Any

import pytest
from sqlalchemy.engine import URL

from mde_compass.compose import build_service, product_config
from mde_compass.domain.events import BatchAnswer, BatchAnswerItem, Command, PackageAction
from mde_compass.engine.service import Service
from mde_compass.testing import Conversation

pytestmark = pytest.mark.integration


def _service(url: URL) -> Service:
    return build_service(
        database_url=url.render_as_string(hide_password=False), compass_config=product_config()
    )


async def test_a_package_survives_the_database_and_a_second_process(compass_database: URL) -> None:
    first = _service(compass_database)
    conv = await Conversation.start(first)
    await conv.say("An app where people in our village borrow tools from each other.")
    for n in range(8):
        if await conv.state() != "INTERVIEWING":
            break
        form: Any = [e.payload for e in conv.events if e.type == "question_batch"][-1]
        answers: list[BatchAnswerItem] = []
        for card in (c for g in form["groups"] for c in g["cards"]):
            value: Any = card["options"][0]["id"] if card.get("options") else "calm and clear"
            if card["type"] == "features":
                value = {o["id"]: o["choice"] for o in card["options"]}
            answers.append(BatchAnswerItem(card_id=card["id"], value=value))
        event = BatchAnswer(event_id=f"evt_f{n}", batch_id=form["batch_id"], answers=answers)
        await conv.send(event)
    assert await conv.state() == "BRIEF_REVIEW"
    written: Any = await conv.brief()

    second = _service(compass_database)  # nothing is shared but the database
    conv.service = second
    again: Any = await conv.brief()
    assert again["package"] == written["package"] and again["_hash"] == written["_hash"]
    out = again["package"]["features"][-1]
    await conv.send(
        PackageAction(event_id="evt_no", action="set_feature", target=out["id"], value="no")
    )
    changed: Any = await conv.brief()
    assert out["name"] not in [f["name"] for f in changed["package"]["features"]]
    await conv.send(Command(event_id="evt_undo", name="undo"))
    undone: Any = await conv.brief()
    assert undone["_hash"] == written["_hash"]
    await conv.approve()
    assert await conv.state() == "APPROVED"
    export: Any = await first.export_full(conv.caller, conv.session_id)
    assert export["brief"]["package"]["written"] is True
