"""Approve all must not accept a contradiction (prompt 13, fix 6, CMP-05), through the real Service in mock mode.

The review's findings that something does not fit together (assumptions with basis ``review``) stay ``proposed`` when
the person taps Approve all. A high-impact one keeps Gate 1 closed until the person decides it; a Brief without one is
still approved with one tap, and a low-impact one is left open in the approved Brief."""

from __future__ import annotations

from typing import Any

from mde_compass.compose import build_service
from mde_compass.domain.brief import Brief
from mde_compass.domain.events import ApproveAll, AssumptionDecision, BatchAnswer
from mde_compass.engine.compile_types import ReviewFinding
from mde_compass.engine.service import Service
from mde_compass.testing import Conversation
from mde_core.clock import FakeClock

IDEA = "I want an app for my tiffin delivery service in Pune. Office workers order a daily lunch."
HIGH = ReviewFinding(slot_id="context.geo", text="Pune / Mumbai", kind="conflicting")  # impact 5
LOW = ReviewFinding(slot_id=None, text="150% of users return", kind="unrealistic")


class Scanner:
    """The review scan reports the same findings every time it runs."""

    def __init__(self, findings: list[ReviewFinding]) -> None:
        self.findings = findings

    async def scan_review(self, ctx: Any, brief: Any) -> list[ReviewFinding]:
        return list(self.findings)


async def at_review(findings: list[ReviewFinding]) -> tuple[Service, Conversation]:
    svc = build_service(memory=True, clock=FakeClock())
    assert svc.ports is not None
    object.__setattr__(svc.ports, "ambiguity_scanner", Scanner(findings))
    conv = await Conversation.start(svc)
    await conv.say(IDEA)
    batch = [e.payload for e in conv.events if e.type == "question_batch"][-1]
    await conv.send(
        BatchAnswer(
            event_id=conv._id(), batch_id=str(batch["batch_id"]), answers=[], decide_rest=True
        )
    )
    assert (await svc.get_session(conv.caller, conv.session_id)).state == "BRIEF_REVIEW"
    return svc, conv


async def stored(svc: Service, conv: Conversation) -> Any:
    async with svc.store.begin("t1") as uow:
        return await uow.briefs.get(conv.session_id)


async def approve_all(svc: Service, conv: Conversation) -> str:
    rec = await stored(svc, conv)
    await conv.send(ApproveAll(event_id=conv._id(), version=rec.version, brief_hash=rec.hash))
    return (await svc.get_session(conv.caller, conv.session_id)).state


def contradictions(brief: Brief) -> list[Any]:
    return [a for a in brief.assumptions if a.basis == "review"]


async def test_an_open_high_impact_contradiction_waits_for_the_persons_decision() -> None:
    svc, conv = await at_review([HIGH])
    found = contradictions((await stored(svc, conv)).brief)
    assert [(a.impact, a.decision) for a in found] == [("high", "proposed")]

    assert await approve_all(svc, conv) == "BRIEF_REVIEW", "not approved over an open contradiction"
    brief: Brief = (await stored(svc, conv)).brief
    assert [a.decision for a in contradictions(brief)] == ["proposed"]
    assert all(a.decision == "accepted" for a in brief.assumptions if a.basis != "review")
    ready = [e.payload for e in conv.events if e.type == "brief_ready"][-1]
    assert ready["approvable"] is False and ready["blockers"]

    # the person decides it; then one tap approves
    await conv.send(AssumptionDecision(event_id=conv._id(), id=found[0].id, decision="accept"))
    assert await approve_all(svc, conv) == "APPROVED"
    assert not [e for e in conv.events if e.type == "error"]


async def test_a_brief_without_a_contradiction_is_approved_in_one_tap() -> None:
    svc, conv = await at_review([])
    assert await approve_all(svc, conv) == "APPROVED"
    brief: Brief = (await stored(svc, conv)).brief
    assert all(a.decision in ("accepted", "rejected") for a in brief.assumptions)


async def test_a_low_impact_contradiction_never_blocks_and_is_left_open() -> None:
    svc, conv = await at_review([LOW])
    assert await approve_all(svc, conv) == "APPROVED"
    brief: Brief = (await stored(svc, conv)).brief
    assert [(a.impact, a.decision) for a in contradictions(brief)] == [("low", "proposed")]
    assert all(a.decision == "accepted" for a in brief.assumptions if a.basis != "review")
