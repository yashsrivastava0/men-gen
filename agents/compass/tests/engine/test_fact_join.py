"""Prompt 13 fix 2: parts of one answer must not overwrite each other (unit level; the saved runs are replayed in
``tests/replay/test_fix2_facts_join.py``).

* Two facts of ONE answer (same ``qa_card_id``, same non-empty ``source_ref``) that ``set`` a plain list slot join.
* A later answer, a free message, or an edit of the answer still replaces (``test_fact_contributors`` pins that too).
* A "nothing" option (``no_sign_in``, ``none``) is never joined with another option.
* ``reproject`` gives the same value the answer did.
* Language names become locale codes before the slot check; a stated value that is still refused becomes ONE
  non-blocking open question with the person's words.
"""

from __future__ import annotations

import dataclasses
import json
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from pydantic import JsonValue

from mde_compass.catalog.loader import Catalog, load_catalog
from mde_compass.domain.interview import Fact
from mde_compass.engine.fact_projector import (
    ProjectionResult,
    locale_codes,
    project,
    reproject,
    same_answer,
)
from mde_compass.engine.facts import supersede
from mde_compass.engine.slots import SlotStore
from mde_core.clock import FakeClock

NOW = datetime(2026, 12, 23, 10, 0, tzinfo=UTC)
CATALOG: Catalog = load_catalog()


def mk(
    n: int,
    slot: str,
    value: object,
    *,
    card: str | None = "Q-001",
    ref: str = "evt_1",
    mode: str = "set",
    origin: str = "stated",
) -> Fact:
    return Fact.model_validate(
        {
            "id": f"FCT-{n:03d}",
            "type": "requirement",
            "statement": f"statement {n}",
            "quote": f"quote {n}",
            "origin": origin,
            "qa_card_id": card,
            "source_ref": ref,
            "created_at": NOW + timedelta(seconds=n),
            "effects": [{"slot_id": slot, "value_json": json.dumps(value), "mode": mode}],
        }
    )


class Ledger:
    """A slot store fed fact by fact, as ``ingest`` does, with the ledger to look facts up."""

    def __init__(self) -> None:
        self.slots = SlotStore(CATALOG, clock=FakeClock())
        self.facts: dict[str, Fact] = {}

    def add(self, fact: Fact, *, join: bool = True) -> ProjectionResult:
        self.facts[fact.id] = fact
        return project(
            fact,
            self.slots,
            CATALOG,
            turn_id="evt_1",
            now=NOW,
            fact_of=self.facts.get if join else None,
        )

    def value(self, slot: str) -> Any:
        rec = self.slots.get(slot)
        return rec.value if rec is not None and self.slots.filled(slot) else None


# ------------------------------------------------------------------------------------------ the rule
def test_same_answer_needs_the_same_question_and_the_same_message() -> None:
    a = mk(1, "auth.methods", ["phone_otp"])
    assert same_answer(a, mk(2, "auth.methods", ["email_password"]))
    assert not same_answer(a, mk(2, "auth.methods", ["x"], ref="evt_2"))  # a later message
    assert not same_answer(a, mk(2, "auth.methods", ["x"], card="Q-002"))  # another question
    assert not same_answer(mk(1, "x", [], card=None), mk(2, "x", [], card=None))  # a free message
    assert not same_answer(mk(1, "x", [], ref=""), mk(2, "x", [], ref=""))  # no source to compare


def test_two_parts_of_one_answer_keep_both_sign_in_methods() -> None:
    led = Ledger()
    led.add(mk(1, "auth.methods", ["phone_otp"]))
    res = led.add(mk(2, "auth.methods", ["email_password"]))
    assert led.value("auth.methods") == ["phone_otp", "email_password"]
    assert res.written == ["auth.methods"] and not res.rejected


def test_a_later_answer_still_replaces() -> None:
    led = Ledger()
    led.add(mk(1, "auth.methods", ["phone_otp"]))
    led.add(mk(2, "auth.methods", ["email_password"], ref="evt_2"))  # the next message
    assert led.value("auth.methods") == ["email_password"]


def test_an_edit_of_the_answer_still_replaces() -> None:
    led = Ledger()
    led.add(mk(1, "locales", ["en"]))
    led.add(mk(2, "locales", ["hi"], ref="evt_9"))  # the same question, answered again later
    assert led.value("locales") == ["hi"]


def test_a_free_message_is_never_joined() -> None:
    led = Ledger()
    led.add(mk(1, "locales", ["en"], card=None))
    led.add(mk(2, "locales", ["hi"], card=None))
    assert led.value("locales") == ["hi"]


def test_without_the_ledger_every_set_replaces_as_before() -> None:
    led = Ledger()
    led.add(mk(1, "auth.methods", ["phone_otp"]), join=False)
    led.add(mk(2, "auth.methods", ["email_password"]), join=False)
    assert led.value("auth.methods") == ["email_password"]


@pytest.mark.parametrize(
    ("first", "second"),
    [(["phone_otp"], ["no_sign_in"]), (["no_sign_in"], ["email_password"])],
)
def test_no_sign_in_is_never_joined_with_a_sign_in_method(
    first: list[str], second: list[str]
) -> None:
    led = Ledger()
    led.add(mk(1, "auth.methods", first))
    led.add(mk(2, "auth.methods", second))
    assert led.value("auth.methods") == second  # the later part replaces, as before


def test_none_is_never_joined_with_a_kind_of_sensitive_data() -> None:
    led = Ledger()
    led.add(mk(1, "data.sensitive", ["health"]))
    led.add(mk(2, "data.sensitive", ["none"]))
    assert led.value("data.sensitive") == ["none"]


def test_text_lists_join_and_repeated_items_are_kept_once() -> None:
    led = Ledger()
    led.add(mk(1, "brand.assets", ["Logo file"]))
    led.add(mk(2, "brand.assets", ["Brand colors", "Logo file"]))
    assert led.value("brand.assets") == ["Logo file", "Brand colors"]


def test_a_superseded_part_is_not_joined() -> None:
    led = Ledger()
    first = mk(1, "auth.methods", ["phone_otp"])
    led.add(first)
    led.facts[first.id] = first.model_copy(update={"status": "superseded"})
    led.add(mk(2, "auth.methods", ["email_password"]))
    assert led.value("auth.methods") == ["email_password"]


def test_an_assumed_value_is_not_joined() -> None:
    led = Ledger()
    led.add(mk(1, "auth.methods", ["phone_otp"], origin="assumption"))
    led.add(mk(2, "auth.methods", ["email_password"]))
    assert led.value("auth.methods") == ["email_password"]


def test_reproject_gives_the_same_joined_value_and_drops_a_superseded_part() -> None:
    led = Ledger()
    one, two = mk(1, "auth.methods", ["phone_otp"]), mk(2, "auth.methods", ["email_password"])
    led.add(one)
    led.add(two)
    fresh = SlotStore(CATALOG, clock=FakeClock())
    reproject(["auth.methods"], [one, two], fresh, CATALOG, turn_id=None, now=NOW)
    assert (rec := fresh.get("auth.methods")) is not None
    assert rec.value == led.value("auth.methods") == ["phone_otp", "email_password"]
    # nothing to do when the slot already holds what the facts give (no history churn)
    res = reproject(["auth.methods"], [one, two], led.slots, CATALOG, turn_id=None, now=NOW)
    assert res.touched == []
    # the person corrects the phone part later: only the other part is left
    old, new = supersede(one, mk(3, "auth.methods", ["email_password"], ref="evt_2"), now=NOW)
    reproject(["auth.methods"], [old, two, new], led.slots, CATALOG, turn_id=None, now=NOW)
    assert led.value("auth.methods") == ["email_password"]


# --------------------------------------------------------------------------------- language names
@pytest.mark.parametrize(
    ("given", "codes"),
    [
        (["Marathi"], ["mr"]),
        (["मराठी"], ["mr"]),
        (["English", "Hindi"], ["en", "hi"]),
        (["en", "English"], ["en"]),
        (["EN", "Español", "Kiswahili", "日本語"], ["en", "es", "sw", "ja"]),
        (["en", "pt-BR"], ["en", "pt-BR"]),
        (["other"], ["other"]),
    ],
)
def test_language_names_become_codes(given: list[JsonValue], codes: list[str]) -> None:
    assert locale_codes(given) == codes


def test_a_value_without_names_is_returned_as_it_is() -> None:
    value: JsonValue = ["en", "hi"]
    assert locale_codes(value) is value
    assert locale_codes({"chat": "en", "app": ["en"]}) == {"chat": "en", "app": ["en"]}


def test_marathi_next_to_english_and_hindi_in_one_answer_is_kept() -> None:
    led = Ledger()
    led.add(mk(1, "locales", ["en", "hi"]))
    res = led.add(mk(2, "locales", ["Marathi"]))
    assert not res.rejected
    assert led.value("locales") == ["en", "hi", "mr"]


def test_an_unknown_language_name_is_still_refused() -> None:
    led = Ledger()
    res = led.add(mk(1, "locales", ["Klingon"]))
    assert [r.reason for r in res.rejected] == ["value_not_valid_for_slot"]
    assert led.value("locales") is None


def test_a_language_named_in_a_removal_removes_its_code() -> None:
    led = Ledger()
    led.add(mk(1, "locales", ["en", "hi", "mr"]))
    led.add(mk(2, "locales", ["Marathi"], ref="evt_2", mode="remove"))
    assert led.value("locales") == ["en", "hi"]


# ------------------------------------------------------------------ a refused value is not silent
def _service() -> Any:
    from mde_compass.compose import build_service
    from mde_compass.config import DEFAULT_CONFIG

    interview = dataclasses.replace(
        DEFAULT_CONFIG.interview, engine="planner", default_ui_mode="one_at_a_time"
    )
    config = dataclasses.replace(DEFAULT_CONFIG, interview=interview)
    return build_service(memory=True, clock=FakeClock(), compass_config=config)


ANSWER = "Farmers use a phone code, the manager uses email and password, staff use company single sign-on"


async def test_parts_of_an_answer_join_and_a_refused_value_becomes_an_open_question() -> None:
    from mde_compass.engine.ports import ExtractedFact, TurnUnderstanding
    from mde_compass.testing import Conversation

    svc = _service()
    real = svc.ports.understander

    def part(slot: str, value: object, quote: str) -> ExtractedFact:
        return ExtractedFact.model_validate(
            {
                "type": "requirement",
                "statement": quote,
                "quote": quote,
                "effects": [{"slot_id": slot, "value_json": json.dumps(value)}],
            }
        )

    class Parts:
        async def understand(self, ctx, text, **kw):  # type: ignore[no-untyped-def]
            if text != ANSWER:
                return await real.understand(ctx, text, **kw)
            return TurnUnderstanding(
                intent="answer",
                facts=[
                    part("auth.methods", ["phone_otp"], "Farmers use a phone code"),
                    part("auth.methods", ["email_password"], "the manager uses email and password"),
                    part("auth.methods", ["company_sso"], "staff use company single sign-on"),
                ],
            )

    object.__setattr__(svc.ports, "understander", Parts())
    conv = await Conversation.start(svc)
    await conv.say("I want an app where farmers sell vegetables to restaurants in Nashik.")
    card = conv.last_card()
    assert card is not None
    await conv.answer(ANSWER, card=card)
    async with svc.store.begin("t1") as uow:
        brief = (await uow.briefs.get(conv.session_id)).brief
        facts = [f for f in await uow.facts.list(conv.session_id) if f.qa_card_id == card.id]
    assert len({f.source_ref for f in facts}) == 1  # one answer, one message
    assert brief.access["auth_methods"].value == ["phone_otp", "email_password"]
    asked = [q for q in brief.open_questions if q.slot_id == "auth.methods"]
    assert len(asked) == 1 and not asked[0].blocking and asked[0].owner == "user"
    assert "staff use company single sign-on" in asked[0].text  # the person's own words
    # the same answer again does not ask the same question twice
    await conv.answer(ANSWER, card=card)
    async with svc.store.begin("t1") as uow:
        again = (await uow.briefs.get(conv.session_id)).brief
    assert len([q for q in again.open_questions if q.slot_id == "auth.methods"]) == 1
