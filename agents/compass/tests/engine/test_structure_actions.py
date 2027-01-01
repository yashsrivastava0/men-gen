"""What still happens to the structure outside the package (ADR 0017): "Approve all" confirms without ever locking, a
typed edit locks, and a changed idea takes the old records with it."""

from __future__ import annotations

from datetime import UTC, datetime

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.common import Provenance
from mde_compass.domain.interview import InterviewBlock
from mde_compass.engine import structure_actions as act
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.structure_testing import sample_app

CAT = load_catalog()
NOW = datetime(2026, 11, 10, 12, 0, tzinfo=UTC)
NO_EVIDENCE = act.not_evidence("evt_1")
TYPED = [Provenance(type="user_text", ref="evt_1", quote="my words")]


def apply(brief: Brief, ops: list[PatchOp]):  # type: ignore[no-untyped-def]
    res = apply_ops(brief, ops, CAT, now=NOW, turn_id="evt_1")
    assert res.errors == [], res.errors
    return res


def test_a_module_holds_its_screens_its_data_and_the_journeys_that_stay_inside_it() -> None:
    ids = act.records_in_module(sample_app(), "MOD-002")
    assert ids["flows"] == ["FLW-001"] and ids["entities"] == ["ENT-001", "ENT-003"]
    assert "SCR-006" in ids["screens"]


def test_approve_all_confirms_every_record_without_locking_any() -> None:
    brief = sample_app()
    first = apply(brief, act.accept_all_ops(brief, NO_EVIDENCE)).brief
    records = [r for sec in act.SECTION_ROOTS for r in getattr(first, sec)]
    assert records
    for r in records:
        assert (r.decision, r.status, r.tier) == ("accepted", "confirmed", "Default"), r.id
        # "I looked at it" is not "I said it"
        assert not any(p.is_evidence() for p in r.provenance), r.id
    assert act.accept_all_ops(first, NO_EVIDENCE) == []


def test_a_typed_edit_is_the_persons_own_words_and_makes_the_record_locked() -> None:
    brief = sample_app()
    res = apply(
        brief, [PatchOp(op="set", path="screens.SCR-001.name", value="Welcome", provenance=TYPED)]
    )
    screen = next(s for s in res.brief.screens if s.id == "SCR-001")
    assert (screen.name, screen.tier, screen.status) == ("Welcome", "Locked", "confirmed")


def test_a_changed_idea_clears_the_records_and_never_reuses_their_ids() -> None:
    brief = sample_app()
    brief.meta.interview = InterviewBlock(
        size_band="large", size_source="user", structure_modules=3, structure_screens=13
    )
    brief.meta.compile_digests = {"structure:outline": "abc", "features": "def"}
    gone = {r.id for sec in act.SECTION_ROOTS for r in getattr(brief, sec)}
    assert act.clear(brief) is True
    assert all(getattr(brief, sec) == [] for sec in act.SECTION_ROOTS)
    assert gone <= set(brief.ids.tombstones)
    block = brief.meta.interview
    assert (block.size_band, block.size_source) == ("large", "user")  # the size is kept
    assert (block.structure_modules, block.structure_screens) == (0, 0)
    assert brief.meta.compile_digests == {"features": "def"}
    assert act.clear(brief) is False  # nothing left to clear
