"""``read_research``: a research.v5 dict into a small typed ``ResearchView``; missing, partial or failed research is a
thin view, never an exception (doc 15 section 3.5)."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import ResearchView, pack, read_research

RESEARCH_OUTPUT = (
    Path(__file__).resolve().parents[3]
    / "docs"
    / "research-agent"
    / "outputs"
    / "claude-2026-11-13"
    / "medium-produce-marketplace-nashik"
    / "research.json"
)


@pytest.fixture(scope="module")
def research() -> dict[str, Any]:
    if not RESEARCH_OUTPUT.exists():
        pytest.skip("the recorded research output is not in this checkout")
    return json.loads(RESEARCH_OUTPUT.read_text(encoding="utf-8"))


def test_a_real_output_reads_into_a_complete_view(research: dict[str, Any]) -> None:
    view = read_research(research)
    assert not view.thin and view.thin_reasons == () and view.status == "complete"
    assert view.schema_name == "research.v5" and view.is_for(research["brief_hash"])
    assert (
        len(view.items),
        len(view.lane_decisions),
        len(view.dossiers),
        len(view.platform_constraints),
        len(view.compliance_register),
        len(view.confirm),
        len(view.conflicts),
        len(view.norms),
    ) == (361, 23, 19, 18, 4, 209, 4, 119)
    assert set(view.slices) == set(research["slices"]) and view.profile["load_class"] == "standard"
    assert view.profile["load_score"] == 27


def test_items_carry_evidence_applies_to_and_source_ids(research: dict[str, Any]) -> None:
    view = read_research(research)
    item = view.items[0]
    assert item.id == "RI-001" and item.kind == "competitor" and item.evidence
    assert item.applies_to[0].kind == "NEW" and item.applies_to[0].id is None
    assert item.source_ids and all(s.startswith("S-") for s in item.source_ids)
    assert {i.evidence for i in view.items} <= {
        "official",
        "corroborated",
        "single_source",
        "unverified",
    }


def test_dossier_fields_keep_the_explicit_null_reason(research: dict[str, Any]) -> None:
    dossier = read_research(research).dossiers[0]
    assert dossier.provider and dossier.fields
    unknown = [f for f in dossier.fields.values() if f.value is None]
    assert unknown and all(f.null_reason for f in unknown), (
        "a null is 'not stated', and it says why"
    )


def test_confirm_and_conflicts_and_lane_decisions_are_typed(research: dict[str, Any]) -> None:
    view = read_research(research)
    assert (
        view.confirm[0].item_id == "RI-153"
        and view.confirm[0].kind == "money"
        and view.confirm[0].top
    )
    assert view.conflicts[0].item_ids == ("RI-153", "RI-163", "RI-164")
    first = view.lane_decisions[0]
    assert first.id == "BP-FEATURES" and first.lane == "blueprint" and first.item_ids


def test_a_view_for_another_brief_is_not_for_this_one(research: dict[str, Any]) -> None:
    view = read_research(research)
    assert not view.is_for("0" * 64) and not ResearchView().is_for("")


@pytest.mark.parametrize("junk", [None, 5, "text", [], {}, [1, 2]], ids=repr)
def test_anything_that_is_not_a_research_file_is_a_thin_view(junk: Any) -> None:
    view = read_research(junk)
    assert view.thin and view.thin_reasons and view.items == () and view.dossiers == ()


@pytest.mark.parametrize(
    "status", ["partial", "failed", "skipped", ""], ids=lambda s: s or "no status"
)
def test_partial_or_failed_research_is_thin_but_keeps_what_it_has(
    research: dict[str, Any], status: str
) -> None:
    data = copy.deepcopy(research)
    data["status"] = status
    view = read_research(data)
    assert view.thin and "research status is" in view.thin_reasons[0]
    assert len(view.items) == 361, (
        "a partial result is still read; the caller treats its lanes as thin"
    )


def test_research_with_no_items_is_thin() -> None:
    view = read_research({"schema": "research.v5", "status": "complete", "items": []})
    assert view.thin and view.thin_reasons == ("research has no items",)


@pytest.mark.parametrize("wrong", [None, 5, "text", {}, [1, "a", None], {"x": 1}], ids=repr)
def test_no_section_of_the_file_can_crash_the_reader(research: dict[str, Any], wrong: Any) -> None:
    for key in list(research):
        data = {**research, key: copy.deepcopy(wrong)}
        view = read_research(data)
        assert isinstance(view, ResearchView), key


def test_a_stray_record_among_good_ones_is_skipped(research: dict[str, Any]) -> None:
    data = copy.deepcopy(research)
    data["items"] = ["stray", None, 7, {"no": "id"}, *data["items"]]
    data["dossiers"] = [None, *data["dossiers"]]
    view = read_research(data)
    assert len(view.items) == 361 and len(view.dossiers) == 19


def test_a_lane_with_no_items_or_a_decision_with_a_gap_is_a_thin_lane() -> None:
    data = {
        "status": "complete",
        "items": [{"id": "RI-001"}],
        "slices": {"blueprint": {"item_ids": ["RI-001"]}, "screens": {"item_ids": []}},
        "lane_decisions": [{"id": "D-1", "lane": "design", "gap": "no source found"}],
    }
    assert read_research(data).thin_lanes == ("design", "screens")


def test_pack_is_re_exported_and_works_on_the_raw_file(research: dict[str, Any]) -> None:
    out = pack(research, {"brief_ids": ["FTR-001"]})
    assert out["schema"] == "research.pack.v1" and out["brief_hash"] == research["brief_hash"]


# --- RES-01, RES-02, RES-04, RES-06: what the calls need is carried, partial runs are usable, reading stays tolerant ---

OUTPUTS = RESEARCH_OUTPUT.parents[1]
RUNS = (
    "small-yoga-bengaluru-2-with-effort-floor",
    "small-bike-repair-porto",
    "medium-produce-marketplace-nashik",
    "big-freight-fleet-india",
)


def _run(name: str) -> dict[str, Any]:
    path = OUTPUTS / name / "research.json"
    if not path.exists():
        pytest.skip(f"the recorded research output {name} is not in this checkout")
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", RUNS)
def test_every_item_keeps_its_typed_data_use_note_and_sources(name: str) -> None:
    raw = _run(name)
    view = read_research(raw)
    by_id = {i.id: i for i in view.items}
    for r in raw["items"]:
        item = by_id[r["id"]]
        assert item.data == (r.get("data") or {}), r["id"]  # the payload, not only the id (RES-01)
        assert item.use_note == (r.get("use_note") or "").strip()
        assert [(x.id, x.source_class, x.url) for x in item.sources] == [
            (x["id"], x.get("source_class"), x.get("url")) for x in r.get("sources", [])
        ]
    assert any(i.data.get("steps") for i in view.items if i.kind == "workflow")


@pytest.mark.parametrize(("name", "gaps"), list(zip(RUNS, (6, 7, 5, 3), strict=True)))
def test_every_lane_decision_gap_in_the_file_is_seen(name: str, gaps: int) -> None:
    raw = _run(name)
    view = read_research(raw)
    in_file = [d for d in raw["lane_decisions"] if d.get("gap")]
    assert len(in_file) == len(view.gaps()) == gaps  # the gap is an object in research.v5 (RES-04)
    for d, seen in zip(in_file, view.gaps(), strict=True):
        assert seen.id == d["id"] and seen.gap and seen.gap_detail == d["gap"]
    assert {d.lane for d in view.gaps()} <= set(view.thin_lanes)


def test_a_partial_run_is_thin_but_usable_and_a_failed_one_is_not() -> None:
    raw = _run("big-freight-fleet-india")
    view = read_research(raw)
    assert raw["status"] == "partial" and view.thin and view.partial and view.usable()
    failed = read_research({**raw, "status": "failed"})
    assert failed.thin and not failed.partial and not failed.usable()
    assert read_research({**raw, "status": "partial", "items": []}).usable() is False
    assert ResearchView(thin=False).usable()  # a view built by hand as complete stays usable


def test_newer_values_are_carried_and_unknown_ones_never_fail(research: dict[str, Any]) -> None:
    data = copy.deepcopy(research)
    first = data["items"][0]
    first["evidence_basis"] = "vendor_about_itself"  # optional on newer files (RES-06)
    first["evidence"] = "a_label_from_the_future"
    first["a_key_from_the_future"] = {"x": 1}
    first["sources"][0]["source_kind_v6"] = "new"
    data["lane_quality"] = {"verify": {"quality": "not_measured", "slots_required": 0}}
    data["lane_decisions"][0]["gap"] = {"reason": "a_new_reason", "note": "", "extra": 3}
    view = read_research(data)
    item = view.items[0]
    assert (
        item.evidence_basis == "vendor_about_itself" and item.evidence == "a_label_from_the_future"
    )
    assert view.lane_decisions[0].gap == "a_new_reason"
    assert view.lane_decisions[0].gap_detail == {"reason": "a_new_reason"}  # text parts only
    assert all(i.evidence_basis is None for i in read_research(research).items)


def test_a_plain_text_gap_is_still_read() -> None:
    view = read_research(
        {
            "status": "complete",
            "items": [{"id": "RI-1"}],
            "lane_decisions": [{"id": "D", "lane": "x", "gap": "none found"}],
        }
    )
    assert view.gaps()[0].gap == "none found" and view.gaps()[0].gap_detail == {}
