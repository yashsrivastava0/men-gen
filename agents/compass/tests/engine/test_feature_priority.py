"""Prompt 13, fix 3 (CMP-04): "ready on day one" and "can follow later" set the features' priority.

The pure rules of ``engine/feature_priority`` first, then the service in mock mode: the priorities are set after the
Brief is compiled, they survive ``_seed`` (which rebuilds the Brief from the slots), the structure draft reads them, and
a priority the person set by hand in the review is never overwritten."""

from __future__ import annotations

import dataclasses
from datetime import UTC, datetime
from typing import Any

import pytest

from mde_compass.calls.compile_brief.ledger import parse_ledger
from mde_compass.catalog.loader import load_catalog
from mde_compass.compose import build_service
from mde_compass.config import DEFAULT_CONFIG
from mde_compass.domain.brief import Brief, DomainFact, FeatureRecord
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.common import Provenance
from mde_compass.domain.events import UserMessage
from mde_compass.domain.interview import Fact
from mde_compass.engine import feature_priority as fp
from mde_compass.engine import patch as patch_mod
from mde_compass.engine.brief_builder import apply_slots, empty_brief, slots_from_brief
from mde_compass.engine.compile_types import DetailPlacement, SectionRequest, SectionResult
from mde_compass.engine.service import Service, _Turn
from mde_compass.engine.slots import SlotStore
from mde_compass.testing import Conversation
from mde_core.clock import FakeClock

NOW = datetime(2026, 12, 23, 9, 0, tzinfo=UTC)
CAT = load_catalog()
MUST = "scope.priority:must_have"
WAIT = "scope.priority:can_wait"


def fact(n: int, statement: str, *aspects: str, **changes: Any) -> Fact:
    return Fact.model_validate(
        {
            "id": f"FCT-{n:03d}",
            "type": "requirement",
            "statement": statement,
            "quote": statement,
            "confidence": 0.9,
            "aspects": list(aspects),
            "created_at": NOW,
            "updated_at": NOW,
            **changes,
        }
    )


def brief_with(features: dict[str, str], rows: dict[str, list[str]]) -> Brief:
    """A Brief with features (id -> name, all ``nice`` and in scope) and ``domain_facts`` rows (fact id -> refs)."""
    brief = empty_brief("ses_test", "guided", "en")
    brief.scope = [
        FeatureRecord(id=fid, name=name, status="volunteered", tier="Default", confidence=0.9)
        for fid, name in features.items()
    ]
    brief.domain_facts = [
        DomainFact(id=fid, type="requirement", statement="s", refs=refs)
        for fid, refs in rows.items()
    ]
    return brief


FEATURES = {"FTR-001": "Dispatch board", "FTR-002": "Branch reports", "FTR-003": "Billing"}


# ------------------------------------------------------------------------------------------------ the rules
def test_must_have_sets_must_and_can_wait_sets_later_without_touching_scope_status() -> None:
    brief = brief_with(FEATURES, {"FCT-001": ["FTR-001"], "FCT-002": ["FTR-002"]})
    facts = [
        fact(1, "The dispatch board must be ready on day one", MUST),
        fact(2, "Branch reports can follow later", WAIT),
    ]
    assert fp.priority_changes(brief, facts) == {"FTR-001": "must", "FTR-002": "later"}
    slots = SlotStore(CAT, clock=FakeClock())
    assert fp.apply(brief, slots, facts) == {"FTR-001": "must", "FTR-002": "later"}
    assert [(f.priority, f.scope_status) for f in brief.scope] == [
        ("must", "in"),
        ("later", "in"),
        ("nice", "in"),
    ]


def test_the_later_statement_wins_whatever_the_order_of_the_list() -> None:
    brief = brief_with(FEATURES, {"FCT-001": ["FTR-001"], "FCT-007": ["FTR-001"]})
    first, then = (
        fact(1, "The dispatch board must be ready on day one", MUST),
        fact(7, "The dispatch board can wait after all", WAIT),
    )
    assert fp.stated_priorities(brief, [first, then]) == {"FTR-001": "later"}
    assert fp.stated_priorities(brief, [then, first]) == {"FTR-001": "later"}


def test_only_active_statements_in_the_persons_own_words_count() -> None:
    brief = brief_with(
        FEATURES, {"FCT-001": ["FTR-001"], "FCT-002": ["FTR-002"], "FCT-003": ["FTR-003"]}
    )
    facts = [
        fact(1, "Dispatch board can wait", WAIT, status="superseded"),
        fact(2, "Branch reports must be ready", MUST, origin="assumption", quote=""),
        fact(3, "Billing must be ready, reports can wait", MUST, WAIT),  # which is which? ignored
    ]
    assert fp.stated_priorities(brief, facts) == {}


def test_refs_that_are_not_features_and_facts_without_a_row_change_nothing() -> None:
    brief = brief_with(FEATURES, {"FCT-001": ["ROL-001", "APP-001", "FTR-999"]})
    facts = [fact(1, "Dispatchers must be ready", MUST), fact(2, "Billing can wait", WAIT)]
    assert fp.stated_priorities(brief, facts) == {}


def test_a_feature_already_at_the_stated_priority_is_not_a_change() -> None:
    brief = brief_with(FEATURES, {"FCT-001": ["FTR-001"]})
    brief.scope[0].priority = "must"
    assert fp.priority_changes(brief, [fact(1, "The dispatch board must be ready", MUST)]) == {}


def test_a_priority_the_person_set_by_hand_always_wins() -> None:
    brief = brief_with(FEATURES, {"FCT-005": ["FTR-001"], "FCT-006": ["FTR-002"]})
    res = patch_mod.apply_ops(
        brief,
        [PatchOp(op="set", path="scope.FTR-001.priority", value="nice")],
        CAT,
        now=NOW,
        turn_id="evt_edit",
    )
    assert res.ok, res.errors
    edited = res.brief
    assert fp.set_by_hand(edited.scope[0]) and not fp.set_by_hand(edited.scope[1])
    facts = [
        fact(
            5, "The dispatch board must be ready on day one", MUST
        ),  # said after the edit: still the edit
        fact(6, "Branch reports can follow later", WAIT),
    ]
    assert fp.priority_changes(edited, facts) == {"FTR-002": "later"}


def test_the_slot_value_gets_the_priority_and_keeps_everything_else() -> None:
    value: Any = [
        {
            "name": "Dispatch board",
            "intent": "assign trucks",
            "priority": "nice",
            "_meta": {"x": 1},
        },
        "  Branch reports ",
        {"name": "Billing", "priority": "nice"},
    ]
    out = fp.with_priorities(value, {"dispatch board": "must", "branch reports": "later"})
    assert out == [
        {
            "name": "Dispatch board",
            "intent": "assign trucks",
            "priority": "must",
            "_meta": {"x": 1},
        },
        {"name": "Branch reports", "priority": "later"},
        {"name": "Billing", "priority": "nice"},
    ]
    assert fp.with_priorities("not a list", {"x": "must"}) == "not a list"


def test_apply_writes_the_slot_value_only_and_a_rebuild_keeps_the_priorities() -> None:
    clock = FakeClock()
    brief = brief_with(FEATURES, {"FCT-001": ["FTR-001"], "FCT-002": ["FTR-002"]})
    slots = SlotStore(CAT, clock=clock)
    slots.load(slots_from_brief(brief, CAT, clock))
    meta = slots.get("scope.features").model_dump(exclude={"value"})  # type: ignore[union-attr]
    facts = [fact(1, "Dispatch board on day one", MUST), fact(2, "Reports can wait", WAIT)]
    fp.apply(brief, slots, facts)
    assert slots.get("scope.features").model_dump(exclude={"value"}) == meta  # type: ignore[union-attr]
    rebuilt = apply_slots(brief, slots, CAT)
    assert [f.priority for f in rebuilt.scope] == ["must", "later", "nice"]


def test_nothing_stated_leaves_the_brief_and_the_slots_untouched() -> None:
    clock = FakeClock()
    brief = brief_with(FEATURES, {"FCT-001": ["FTR-001"]})
    slots = SlotStore(CAT, clock=clock)
    slots.load(slots_from_brief(brief, CAT, clock))
    rec = slots.get("scope.features")
    before = brief.model_dump()
    assert fp.apply(brief, slots, [fact(1, "Dispatchers use a tablet")]) == {}
    assert brief.model_dump() == before
    assert slots.get("scope.features") is rec


# ---------------------------------------------------------------------------------- the service, in mock mode
def planner_service() -> Service:
    """The planner engine with the structure draft on (it is off by default so other tests keep their call counts)."""
    interview = dataclasses.replace(
        DEFAULT_CONFIG.interview, engine="planner", structure_enabled=True
    )
    config = dataclasses.replace(DEFAULT_CONFIG, interview=interview)
    return build_service(memory=True, clock=FakeClock(), compass_config=config)


class LinkingCompiler:
    """A scripted ``SectionCompiler``: places every fact and links it to the features named in ``links``."""

    def __init__(self, links: dict[str, list[str]]) -> None:
        self.links = links

    async def compile_section(self, ctx: Any, request: SectionRequest) -> SectionResult:
        if request.task == "typical":
            return SectionResult()
        ids = [f.fact_id for f in parse_ledger(request.ledger)]
        return SectionResult(
            placements=[
                DetailPlacement(
                    fact_id=i, topic="scope", consumers=["blueprint"], refs=self.links.get(i, [])
                )
                for i in ids
            ]
        )


STATED = [
    fact(1, "The dispatch board must be ready on day one", MUST),
    fact(2, "Branch reports can follow in the second version", WAIT),
]
WANTED = {"Dispatch board": "must", "Branch reports": "later", "Billing": "nice"}


async def stated_turn(svc: Service) -> _Turn:
    """A turn whose ledger says what must be ready and what can wait; the features slot carries the priority the
    compile gave (``nice``) on every element, as a slot loaded from a stored Brief does."""
    assert svc.ports is not None
    object.__setattr__(
        svc.ports,
        "brief_compiler",
        LinkingCompiler({"FCT-001": ["Dispatch board"], "FCT-002": ["Branch reports"]}),
    )
    conv = await Conversation.start(svc)
    turn = await svc._load("t1", conv.session_id, UserMessage(event_id="evt_test", text="x"))
    for f in STATED:
        turn.memory.add_fact(f)
    turn.slots.write(
        "scope.features",
        [{"name": name, "priority": "nice"} for name in WANTED],
        state="confirmed",
        provenance=Provenance(type="user_tap", ref="FCT-001", quote="said so", date=NOW),
        turn_id="evt_test",
    )
    svc._rebuild(turn)
    return turn


def priorities(turn: _Turn) -> dict[str, str]:
    return {f.name: f.priority for f in turn.brief.scope}


async def test_the_compiled_brief_gets_the_stated_priorities_and_seeding_keeps_them() -> None:
    svc = planner_service()
    turn = await stated_turn(svc)
    assert priorities(turn) == dict.fromkeys(WANTED, "nice")
    await svc._compile_brief(turn)
    assert priorities(turn) == WANTED
    await svc._seed(turn)  # rebuilds the Brief from the slots
    assert priorities(turn) == WANTED
    assert {f.scope_status for f in turn.brief.scope} == {"in"}


async def test_the_structure_draft_reads_the_stated_priorities(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    svc = planner_service()
    turn = await stated_turn(svc)
    seen: list[dict[str, str]] = []
    original = svc.structure._input

    def spy(t: _Turn, **kwargs: Any) -> Any:
        inp = original(t, **kwargs)
        seen.append({f.name: f.priority for f in inp.brief.scope})
        return inp

    monkeypatch.setattr(svc.structure, "_input", spy)
    turn.state = "SEEDING"
    await svc._advance(turn)
    assert seen and seen[0] == WANTED  # the draft of the seeding wave
    assert priorities(turn) == WANTED


async def test_a_hand_set_priority_survives_a_later_compile() -> None:
    svc = planner_service()
    turn = await stated_turn(svc)
    await svc._compile_brief(turn)
    board = next(f.id for f in turn.brief.scope if f.name == "Dispatch board")
    ops = [PatchOp(op="set", path=f"scope.{board}.priority", value="nice")]
    assert await svc._apply_change(turn, ops, source="chat", what="Dispatch board")
    assert priorities(turn)["Dispatch board"] == "nice"
    await svc._compile_brief(turn)
    await svc._seed(turn)
    assert priorities(turn) == {**WANTED, "Dispatch board": "nice"}
