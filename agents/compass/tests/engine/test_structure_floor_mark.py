"""A failed draft must not pass as the plan (prompt 13, fix 1, CMP-01).

When a structure call fails, the deterministic floor answers with template screens and entities. Those records carry
their own provenance ref (``structure:floor``, ``structure_merge.FLOOR_REF``) instead of ``structure:draft``; the
digest of a module or outline that fell back is not stored, so the next run drafts it again and a model's draft removes
the mark; Approve all leaves a module that still holds marked records (and everything in it) for the person. A normal
mock run has no marks."""

from __future__ import annotations

import dataclasses
import logging
from datetime import UTC, datetime
from typing import Any

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.registry import all_specs, build_ports
from mde_compass.calls.testing import make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.size_bands import get_band
from mde_compass.domain.brief import Brief, FeatureRecord
from mde_compass.domain.common import Provenance
from mde_compass.domain.ids import IdLedger
from mde_compass.engine import structure_actions as act
from mde_compass.engine import structure_checks as checks
from mde_compass.engine import structure_draft as sd
from mde_compass.engine import structure_merge as merge
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.ports import Ports, TurnContext
from mde_compass.engine.structure_testing import sample_app
from mde_compass.engine.structure_wire import ModuleOutput, ScreenOut

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
LATER = datetime(2026, 12, 24, 12, 0, tzinfo=UTC)
CTX = TurnContext(session_id="ses_1", tenant_id="t1")
CAT = load_catalog()
NO_EVIDENCE = act.not_evidence("evt_1")
FAMILIES = ["booking_scheduling", "communication", "health_wellness", "payments_wallet"]


@pytest.fixture(autouse=True)
def _quiet() -> None:
    logging.getLogger().setLevel(logging.ERROR)


def test_the_mark_is_the_exact_string_the_spec_agent_reads() -> None:
    assert merge.FLOOR_REF == "structure:floor" and merge.DRAFT_REF == "structure:draft"


# ------------------------------------------------------------------------------------------------- helpers


def real_ports() -> Ports:
    return build_ports(CallRunner(make_client(all_specs())), CAT)


def bare(n: int = 7) -> Brief:
    """The clinic's roles and apps with ``n`` features and NO structure (as in ``test_structure_draft``)."""
    b = sample_app()
    b.modules, b.screens, b.flows, b.entities, b.domain_facts = [], [], [], [], []
    b.ids = IdLedger()
    for a in b.apps:
        b.ids.note_existing(a.id)
    for r in b.roles:
        b.ids.note_existing(r.id)
    b.data, b.access, b.experience = {}, {}, {}
    b.scope = [
        FeatureRecord(
            id=f"FTR-{i:03d}",
            name=f"Thing{i}",
            intent=f"Do thing {i}",
            priority="must" if i <= 3 else "nice",
            family=FAMILIES[i % 4],
        )
        for i in range(1, n + 1)
    ]
    return b


def make_input(brief: Brief, band: str = "medium", **kw: Any) -> sd.StructureInput:
    return sd.StructureInput(
        brief=brief,
        facts=[],
        language="en",
        band=get_band(band),
        project_card="Idea",
        org="",
        fact_digest="",
        now=kw.pop("now", NOW),
        **kw,
    )


async def draft(
    brief: Brief, band: str = "medium", ports: Ports | None = None, **kw: Any
) -> sd.StructureResult:
    return await sd.compute_structure(make_input(brief, band, **kw), ports or real_ports(), CTX)


def settled(res: sd.StructureResult) -> Brief:
    """The working copy as the controller leaves it: stored digests are exactly the result's (a missing one is gone)."""
    out = res.work.model_copy(deep=True)
    for key in [k for k in out.meta.compile_digests if k.startswith("structure:")]:
        if key not in res.digests:
            del out.meta.compile_digests[key]
    out.meta.compile_digests.update(res.digests)
    return out


def marked(brief: Brief) -> dict[str, list[str]]:
    return {
        sec: [r.id for r in getattr(brief, sec) if merge.is_floor(r)]
        for sec in ("modules", "screens", "flows", "entities")
    }


def no_marks(brief: Brief) -> bool:
    return not any(marked(brief).values())


class FailsFor:
    """A module port that fails every call naming one of ``names`` (alone or in a group) while ``failing`` is set, and
    answers everything else with the real mock handler: the live case of one module whose call times out."""

    def __init__(self, inner: Any, names: set[str]) -> None:
        self.inner, self.names, self.failing = inner, names, True
        self.asked: list[list[str]] = []

    async def draft(self, ctx: TurnContext, inp: Any) -> Any:
        self.asked.append([m.name for m in inp.modules])
        res = await self.inner.draft(ctx, inp)
        if self.failing and any(m.name in self.names for m in inp.modules):
            return res.model_copy(update={"used_fallback": True, "reason": "timed out"})
        return res


class OutlineFails:
    def __init__(self, inner: Any) -> None:
        self.inner, self.failing, self.n = inner, True, 0

    async def outline(self, ctx: TurnContext, inp: Any) -> Any:
        self.n += 1
        res = await self.inner.outline(ctx, inp)
        if self.failing:
            return res.model_copy(update={"used_fallback": True, "reason": "timed out"})
        return res


def with_drafter(drafter: Any) -> Ports:
    return dataclasses.replace(real_ports(), structure_drafter=drafter)


async def victim_name() -> str:
    """The name of a module with a feature in a normal mock draft (the module names come from the features)."""
    first = await draft(bare())
    return next(m.name for m in first.work.modules if m.features)


# ---------------------------------------------------------------------------------------------- the draft


async def test_a_normal_mock_run_has_no_marks_and_stores_every_digest() -> None:
    res = await draft(bare(), "large")
    assert res.fallbacks == 0 and no_marks(res.work)
    records = [*res.work.modules, *res.work.screens, *res.work.flows, *res.work.entities]
    assert records and all(r.provenance[0].ref == merge.DRAFT_REF for r in records)
    assert sd.OUTLINE_KEY in res.digests
    assert {sd.MODULE_KEY + m.id for m in res.work.modules} <= set(res.digests)


async def test_a_module_whose_call_fails_is_marked_and_its_digest_is_not_stored() -> None:
    name = await victim_name()
    port = FailsFor(real_ports().structure_drafter, {name})
    res = await draft(bare(), ports=with_drafter(port))
    assert res.fallbacks >= 1
    victim = next(m for m in res.work.modules if m.name == name)
    mine = act.records_in_module(res.work, victim.id)
    assert mine["screens"] and mine["entities"]
    got = marked(res.work)
    assert set(mine["screens"]) <= set(got["screens"]) and set(mine["entities"]) <= set(
        got["entities"]
    )
    # nothing outside the failed module is marked except a journey that runs through its screens
    others = {s.id for s in res.work.screens if s.module != victim.id}
    assert not set(got["screens"]) & others
    assert not got["modules"], "the outline did not fail: the module record itself is the model's"
    for fid in got["flows"]:
        flow = next(f for f in res.work.flows if f.id == fid)
        assert any(st.screen in mine["screens"] for st in flow.steps)
    # the failed module is drafted again next time; the others and the outline are settled
    assert sd.MODULE_KEY + victim.id not in res.digests
    assert sd.OUTLINE_KEY in res.digests
    assert all(sd.MODULE_KEY + m.id in res.digests for m in res.work.modules if m.id != victim.id)
    assert checks.errors(res.issues) == []  # the floor is still a valid structure


async def test_a_second_run_drafts_only_the_failed_module_again_and_removes_the_mark() -> None:
    name = await victim_name()
    port = FailsFor(real_ports().structure_drafter, {name})
    first = await draft(bare(), ports=with_drafter(port))
    victim = next(m for m in first.work.modules if m.name == name)
    assert not no_marks(first.work)
    port.failing = False
    again = await draft(settled(first), ports=with_drafter(port), now=LATER)
    assert again.drafted == [victim.id], "only the module that fell back is asked again"
    assert again.fallbacks == 0 and no_marks(again.work)
    assert sd.MODULE_KEY + victim.id in again.digests
    # the records the model wrote carry the normal draft ref, once
    for s in again.work.screens:
        refs = [p.ref for p in s.provenance]
        assert merge.FLOOR_REF not in refs and refs.count(merge.DRAFT_REF) == 1
    # and a third run is a no-op again
    third = await draft(settled(again), ports=with_drafter(port), now=LATER)
    assert third.calls == 0 and third.changed is False


async def test_a_run_for_another_module_never_settles_a_module_that_still_holds_marks() -> None:
    name = await victim_name()
    port = FailsFor(real_ports().structure_drafter, {name})
    first = await draft(bare(), ports=with_drafter(port))
    victim = next(m for m in first.work.modules if m.name == name)
    other = next(m for m in first.work.modules if m.id != victim.id and m.features)
    port.failing = False
    again = await draft(settled(first), ports=with_drafter(port), only_modules=(other.id,))
    assert again.drafted == [other.id]
    assert sd.MODULE_KEY + victim.id not in again.digests
    assert set(act.records_in_module(again.work, victim.id)["screens"]) <= set(
        marked(again.work)["screens"]
    )


async def test_a_failed_outline_marks_its_modules_and_entities_and_is_outlined_again() -> None:
    outliner = OutlineFails(real_ports().structure_outliner)
    ports = dataclasses.replace(real_ports(), structure_outliner=outliner)
    first = await draft(bare(), ports=ports)
    assert outliner.n == 2 and first.fallbacks >= 1  # asked once more, then the floor
    got = marked(first.work)
    assert set(got["modules"]) == {m.id for m in first.work.modules}
    assert set(got["flows"]) == {f.id for f in first.work.flows}, "its journeys are the floor's"
    # an entity the outline named keeps the mark until a model writes it (here every module call did)
    assert set(got["entities"]) <= {e.id for e in first.work.entities}
    assert act.undrafted_modules(first.work) == [m.id for m in first.work.modules]
    assert sd.OUTLINE_KEY not in first.digests
    outliner.failing = False
    again = await draft(settled(first), ports=ports, now=LATER)
    assert outliner.n == 3, "the outline is asked again on the next run"
    assert again.fallbacks == 0 and no_marks(again.work)
    assert sd.OUTLINE_KEY in again.digests


async def test_a_module_the_person_accepted_by_hand_is_never_asked_again() -> None:
    name = await victim_name()
    port = FailsFor(real_ports().structure_drafter, {name})
    first = settled(await draft(bare(), ports=with_drafter(port)))
    victim = next(m for m in first.modules if m.name == name)
    res = apply_ops(
        first, act.accept_ops(first, "modules", victim.id, NO_EVIDENCE), CAT, now=NOW, turn_id="e"
    )
    assert res.errors == []
    port.failing = False
    again = await draft(res.brief.model_copy(deep=True), ports=with_drafter(port))
    assert victim.id not in again.drafted and again.calls == 0
    assert sd.MODULE_KEY + victim.id in again.digests  # the person owns it now: no redraft loop
    # the mark says where the records came from, even after the person accepted them
    assert set(act.records_in_module(again.work, victim.id)["screens"]) <= set(
        marked(again.work)["screens"]
    )


# ---------------------------------------------------------------------------------------------- the merge


def one_screen() -> ModuleOutput:
    """A model's answer for MOD-003 that returns one of its screens and nothing else."""
    screen = ScreenOut(
        ref="SCR-011",
        module="MOD-003",
        name="Consultation room",
        purpose="Talk",
        pattern="chat",
        apps=[],
        roles=[],
        serves=[],
    )
    return ModuleOutput(
        screens=[screen],
        uses=[],
        entries=[],
        segments=[],
        entities=[],
        fields=[],
        access=[],
        journeys=[],
    )


def test_a_model_draft_replaces_the_mark_and_keeps_the_other_provenance() -> None:
    brief = sample_app()
    look = Provenance(type="assumed", ref="evt_9")
    brief.screens = [
        s.model_copy(
            update={
                "provenance": [
                    Provenance(type="model_knowledge", ref=merge.FLOOR_REF, date=NOW),
                    look,
                ]
            }
        )
        if s.module == "MOD-003"
        else s
        for s in brief.screens
    ]
    out = one_screen()
    merge.merge_modules(brief, out, ["MOD-003"], patch=True, now=LATER)
    room = next(s for s in brief.screens if s.id == "SCR-011")
    assert [p.ref for p in room.provenance] == [merge.DRAFT_REF, "evt_9"]
    kept = next(
        s for s in brief.screens if s.id == "SCR-012"
    )  # patch: not returned, kept as it was
    assert merge.is_floor(kept)
    merge.merge_modules(brief, out, ["MOD-003"], patch=True, now=LATER, floor=True)
    room = next(s for s in brief.screens if s.id == "SCR-011")
    assert [p.ref for p in room.provenance] == [merge.FLOOR_REF, "evt_9"]


def test_an_unmarked_record_keeps_its_provenance_exactly_when_a_model_redrafts_it() -> None:
    brief = sample_app()
    before = next(s for s in brief.screens if s.id == "SCR-011").provenance
    out = one_screen()
    merge.merge_modules(brief, out, ["MOD-003"], patch=True, now=LATER)
    assert next(s for s in brief.screens if s.id == "SCR-011").provenance == before


# ---------------------------------------------------------------------------------------------- approve all


def floor_marked(brief: Brief, module_id: str) -> Brief:
    """``sample_app`` with the screens and entities of one module written by the floor."""
    mark = [Provenance(type="model_knowledge", ref=merge.FLOOR_REF, date=NOW)]
    out = brief.model_copy(deep=True)
    out.screens = [
        s.model_copy(update={"provenance": mark}) if s.module == module_id else s
        for s in out.screens
    ]
    out.entities = [
        e.model_copy(update={"provenance": mark}) if e.module == module_id else e
        for e in out.entities
    ]
    return out


def test_approve_all_leaves_a_module_holding_floor_records_and_everything_in_it() -> None:
    brief = floor_marked(sample_app(), "MOD-003")
    assert act.undrafted_modules(brief) == ["MOD-003"]
    res = apply_ops(brief, act.accept_all_ops(brief, NO_EVIDENCE), CAT, now=NOW, turn_id="evt_1")
    assert res.errors == []
    b = res.brief
    held = act.records_in_module(brief, "MOD-003")
    assert next(m for m in b.modules if m.id == "MOD-003").decision == "proposed"
    for sec in ("screens", "entities", "flows"):
        for rec in getattr(b, sec):
            if rec.id in held[sec]:
                assert rec.decision == "proposed", rec.id
    # a journey that runs through the held module is left too: accepting it would pin steps that are redrafted
    assert next(f for f in b.flows if f.id == "FLW-002").decision == "proposed"
    # everything else is accepted as before
    assert {m.id for m in b.modules if m.decision == "accepted"} == {"MOD-001", "MOD-002"}
    assert next(f for f in b.flows if f.id == "FLW-001").decision == "accepted"
    assert all(s.decision == "accepted" for s in b.screens if s.module != "MOD-003")
    # nothing left to do for Approve all, and the person can still accept the module by hand
    assert act.accept_all_ops(b, NO_EVIDENCE) == []
    by_hand = apply_ops(
        b, act.accept_ops(b, "modules", "MOD-003", NO_EVIDENCE), CAT, now=NOW, turn_id="evt_2"
    ).brief
    assert act.undrafted_modules(by_hand) == []
    assert all(s.decision == "accepted" for s in by_hand.screens)


def test_without_marks_approve_all_covers_everything_as_before() -> None:
    brief = sample_app()
    assert act.undrafted_modules(brief) == []
    b = apply_ops(brief, act.accept_all_ops(brief, NO_EVIDENCE), CAT, now=NOW, turn_id="e").brief
    assert all(r.decision == "accepted" for sec in act.SECTION_ROOTS for r in getattr(b, sec))


def test_a_marked_module_record_holds_the_whole_module_back() -> None:
    brief = sample_app()
    brief.modules = [
        m.model_copy(
            update={"provenance": [Provenance(type="model_knowledge", ref=merge.FLOOR_REF)]}
        )
        if m.id == "MOD-001"
        else m
        for m in brief.modules
    ]
    assert act.undrafted_modules(brief) == ["MOD-001"]
    b = apply_ops(brief, act.accept_all_ops(brief, NO_EVIDENCE), CAT, now=NOW, turn_id="e").brief
    assert all(s.decision == "proposed" for s in b.screens if s.module == "MOD-001")


# ------------------------------------------------------------------------------------- through the service


class FailsOneArea:
    """A module port that fails every call naming the first module with a feature it is asked about (the live case of
    one area whose call keeps timing out) while ``failing`` is set."""

    def __init__(self, inner: Any) -> None:
        self.inner, self.failing, self.victim = inner, True, ""

    async def draft(self, ctx: TurnContext, inp: Any) -> Any:
        if not self.victim:
            self.victim = next((m.name for m in inp.modules if m.features), "")
        res = await self.inner.draft(ctx, inp)
        if self.failing and any(m.name == self.victim for m in inp.modules):
            return res.model_copy(update={"used_fallback": True, "reason": "timed out"})
        return res


async def failing_review(tier: str) -> tuple[Any, Any, FailsOneArea]:
    from dataclasses import replace

    from mde_compass.compose import build_service
    from mde_compass.config import DEFAULT_CONFIG
    from mde_compass.domain.events import BatchAnswer, Command
    from mde_compass.testing import Conversation
    from mde_core.clock import FakeClock

    config = replace(
        DEFAULT_CONFIG, interview=replace(DEFAULT_CONFIG.interview, structure_enabled=True)
    )
    svc = build_service(memory=True, clock=FakeClock(), compass_config=config)
    assert svc.ports is not None
    port = FailsOneArea(svc.ports.structure_drafter)
    object.__setattr__(svc.ports, "structure_drafter", port)
    conv = await Conversation.start(svc)
    await conv.send(Command(event_id=conv._id(), name=f"budget_{tier}"))  # type: ignore[arg-type]
    await conv.say(
        "I want an app for my tiffin delivery service in Pune. Office workers order lunch."
    )
    batch = [e.payload for e in conv.events if e.type == "question_batch"][-1]
    await conv.send(
        BatchAnswer(
            event_id=conv._id(), batch_id=str(batch["batch_id"]), answers=[], decide_rest=True
        )
    )
    return svc, conv, port


async def stored_brief(svc: Any, conv: Any) -> Any:
    async with svc.store.begin("t1") as uow:
        return await uow.briefs.get(conv.session_id)


def notice_codes(conv: Any) -> list[str]:
    return [e.payload.get("code", "") for e in conv.events if e.type == "notice"]


async def test_a_large_app_with_one_failed_area_is_not_approved_until_it_is_drafted() -> None:
    from mde_compass.domain.events import ApproveAll

    svc, conv, port = await failing_review("thorough")
    rec = await stored_brief(svc, conv)
    b: Brief = rec.brief
    victim = next(m for m in b.modules if m.name == port.victim)
    assert "structure_floor" in notice_codes(conv)
    assert act.undrafted_modules(b) == [victim.id]
    assert set(act.records_in_module(b, victim.id)["screens"]) <= set(marked(b)["screens"])
    assert sd.MODULE_KEY + victim.id not in b.meta.compile_digests

    # the call works again; Approve all leaves the failed area, the gate waits, and the review drafts it again
    port.failing = False
    await conv.send(ApproveAll(event_id=conv._id(), version=rec.version, brief_hash=rec.hash))
    assert (await svc.get_session(conv.caller, conv.session_id)).state == "BRIEF_REVIEW"
    assert "structure_not_drafted" in notice_codes(conv)
    after: Brief = (await stored_brief(svc, conv)).brief
    assert no_marks(after), "the second run replaced the template and removed the mark"
    assert sd.MODULE_KEY + victim.id in after.meta.compile_digests
    assert next(m for m in after.modules if m.id == victim.id).decision == "proposed"
    assert all(m.decision == "accepted" for m in after.modules if m.id != victim.id)

    # one more tap approves the real draft
    rec2 = await stored_brief(svc, conv)
    await conv.send(ApproveAll(event_id=conv._id(), version=rec2.version, brief_hash=rec2.hash))
    assert (await svc.get_session(conv.caller, conv.session_id)).state == "APPROVED"
    final: Brief = (await stored_brief(svc, conv)).brief
    records = [*final.modules, *final.screens, *final.flows, *final.entities]
    assert records and all(r.decision == "accepted" and r.tier == "Default" for r in records)
    assert not [e for e in conv.events if e.type == "error"]


async def test_a_medium_app_is_still_approved_in_one_tap_and_the_failed_area_stays_proposed() -> (
    None
):
    from mde_compass.domain.events import ApproveAll

    svc, conv, port = await failing_review("standard")
    rec = await stored_brief(svc, conv)
    victim = next(m for m in rec.brief.modules if m.name == port.victim)
    await conv.send(ApproveAll(event_id=conv._id(), version=rec.version, brief_hash=rec.hash))
    assert (await svc.get_session(conv.caller, conv.session_id)).state == "APPROVED"
    assert "structure_not_drafted" in notice_codes(conv)
    b: Brief = (await stored_brief(svc, conv)).brief
    held = act.records_in_module(b, victim.id)
    for sec, ids in held.items():
        for rec_ in getattr(b, sec):
            if rec_.id in ids:
                assert rec_.decision == "proposed", rec_.id
    assert next(m for m in b.modules if m.id == victim.id).decision == "proposed"
    assert set(held["screens"]) <= set(marked(b)["screens"]), (
        "the approved Brief says what is a template"
    )
    assert all(m.decision == "accepted" for m in b.modules if m.id != victim.id)
