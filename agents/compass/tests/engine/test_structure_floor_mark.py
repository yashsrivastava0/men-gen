"""A failed draft must not pass as the plan (prompt 13, fix 1, CMP-01).

Briefs saved before the complete package can hold screens and entities that a fallback wrote because its call had
failed. Those records carry their own provenance ref (``domain.structure.FLOOR_REF``) instead of ``DRAFT_REF``, and
"Approve all" leaves a module that still holds them, and everything in it, for the person."""

from __future__ import annotations

from datetime import UTC, datetime

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.common import Provenance
from mde_compass.domain.structure import DRAFT_REF, FLOOR_REF
from mde_compass.engine import structure_actions as act
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.structure_testing import sample_app

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
CAT = load_catalog()
NO_EVIDENCE = act.not_evidence("evt_1")


def test_the_mark_is_the_exact_string_the_spec_agent_reads() -> None:
    assert FLOOR_REF == "structure:floor" and DRAFT_REF == "structure:draft"


def floor_marked(brief: Brief, module_id: str) -> Brief:
    """``sample_app`` with the screens and entities of one module written by the floor."""
    mark = [Provenance(type="model_knowledge", ref=FLOOR_REF, date=NOW)]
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
    assert act.accept_all_ops(b, NO_EVIDENCE) == []  # nothing left to do for Approve all


def test_without_marks_approve_all_covers_everything_as_before() -> None:
    brief = sample_app()
    assert act.undrafted_modules(brief) == []
    b = apply_ops(brief, act.accept_all_ops(brief, NO_EVIDENCE), CAT, now=NOW, turn_id="e").brief
    assert all(r.decision == "accepted" for sec in act.SECTION_ROOTS for r in getattr(b, sec))


def test_a_marked_module_record_holds_the_whole_module_back() -> None:
    brief = sample_app()
    brief.modules = [
        m.model_copy(update={"provenance": [Provenance(type="model_knowledge", ref=FLOOR_REF)]})
        if m.id == "MOD-001"
        else m
        for m in brief.modules
    ]
    assert act.undrafted_modules(brief) == ["MOD-001"]
    b = apply_ops(brief, act.accept_all_ops(brief, NO_EVIDENCE), CAT, now=NOW, turn_id="e").brief
    assert all(s.decision == "proposed" for s in b.screens if s.module == "MOD-001")
