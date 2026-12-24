"""Origin of structure records (user, model, template) and feature priority from the person's own words (marks.py).

CMP-01 / SPC-08: a record Compass's failure template wrote is marked ``template`` (by Compass's ``structure:floor`` ref,
or, in an older export without the mark, by the template's own words when modules fell back). CMP-04: "ready on day one"
and "can follow later" set the priority of the features the fact names; the later statement wins and an edit by hand
wins over both.
"""

from __future__ import annotations

import copy
import json
from collections import Counter
from functools import cache
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import read_export

NINE = Path(__file__).resolve().parents[3] / "docs" / "compass" / "research-inputs"
FREIGHT = "thorough-freight-fleet-india"
YOGA = "quick-yoga-studio-bengaluru"


@cache
def _raw(name: str) -> str:
    path = NINE / f"{name}.json"
    if not path.exists():
        pytest.skip("export not present")
    return path.read_text(encoding="utf-8")


def export(name: str) -> dict[str, Any]:
    return json.loads(_raw(name))


# ---------------------------------------------------------------- origin


def test_freight_template_records_are_marked_by_the_template_words() -> None:
    st = read_export(export(FREIGHT)).structure
    assert st.source == "mixed"
    assert Counter(s.origin for s in st.screens) == {"template": 68, "model": 63, "user": 1}
    # entities with only ``name`` and ``details``; two of them were named in the person's own words
    assert Counter(e.origin for e in st.entities) == {"template": 13, "model": 7, "user": 2}
    templ = [s for s in st.screens if s.origin == "template"]
    assert all(len(s.serves) == 1 for s in templ)


@pytest.mark.parametrize(
    "name", ["quick-yoga-studio-bengaluru", "standard-produce-marketplace-nashik"]
)
def test_a_model_drafted_export_has_no_template_record(name: str) -> None:
    st = read_export(export(name)).structure
    assert st.source == "model"
    assert not [x for x in (*st.screens, *st.entities, *st.flows) if x.origin == "template"]


def test_the_template_words_mark_nothing_when_no_module_fell_back() -> None:
    data = export(FREIGHT)
    data["spend"]["by_call"]["cmp.draft_module"]["calls"] = 1
    data["brief"]["meta"].setdefault("interview", {})["fallback_count"] = 0
    st = read_export(data).structure
    assert st.source == "model"
    assert Counter(s.origin for s in st.screens) == {"model": 131, "user": 1}


def test_compass_floor_ref_marks_a_record_template_whatever_its_words() -> None:
    data = export(YOGA)
    screen, entity, flow = (data["brief"][k][0] for k in ("screens", "entities", "flows"))
    for rec in (screen, entity, flow):
        rec["provenance"] = [
            *rec.get("provenance", []),
            {"type": "model_knowledge", "ref": "structure:floor", "quote": ""},
        ]
    st = read_export(data).structure
    assert st.screens[0].origin == "template"
    assert st.entities[0].origin == "template"
    assert st.flows[0].origin == "template"


def test_a_purpose_like_the_template_about_another_thing_is_not_template() -> None:
    data = export(FREIGHT)
    sid = next(s["id"] for s in data["brief"]["screens"] if s["purpose"].startswith("See where"))
    for s in data["brief"]["screens"]:
        if s["id"] == sid:
            s["purpose"] = "See where your order stands."
    st = read_export(data).structure
    assert next(s for s in st.screens if s.id == sid).origin == "model"


def test_origin_is_the_only_new_value_of_an_old_export() -> None:
    """Old exports read as before: removing the new field gives records the reader made before it existed."""
    si = read_export(export(YOGA))
    for s in si.structure.screens:
        assert set(s.model_dump()) - {"origin"} == {
            "id",
            "name",
            "purpose",
            "module",
            "apps",
            "roles",
            "serves",
            "entities",
            "pattern",
            "phase",
        }


# ---------------------------------------------------------------- priority


def _features(data: dict[str, Any]) -> dict[str, Any]:
    return {f.id: f for f in read_export(data).features}


def test_freight_priorities_follow_what_the_person_said() -> None:
    f = _features(export(FREIGHT))
    for fid in ("FTR-002", "FTR-015"):
        assert f[fid].priority == "must" and f[fid].user_evidenced, fid
        assert f[fid].priority_trust.grade == "locked"
    for fid in ("FTR-004", "FTR-006", "FTR-026"):
        assert (f[fid].priority, f[fid].scope_status) == ("later", "in"), fid
        assert f[fid].deferred_by_user and f[fid].priority_trust.grade == "locked"


def test_dispatch_board_screens_are_core_after_the_persons_words() -> None:
    st = read_export(export(FREIGHT)).structure
    by_name = {s.name: s for s in st.screens}
    for name in ("Dispatch Board", "Assign Truck Driver"):
        assert by_name[name].phase == "core", name
    assert Counter(s.phase for s in st.screens) == {"core": 52, "extended": 70, "later": 10}


def test_the_later_statement_wins() -> None:
    data = export(YOGA)
    fact = {
        "id": "FCT-900",
        "tier": "Locked",
        "provenance": [{"type": "user_text", "ref": "ui-x", "quote": "", "date": ""}],
        "confidence": 0.9,
        "statement": "Reminders are needed on day one.",
        "quote": "",
        "kind": "constraint",
        "refs": ["FTR-004"],
    }
    data["brief"]["domain_facts"].append(fact)
    late = {"id": "FCT-900", "status": "active", "aspects": ["scope.priority:must_have"]}
    data["interview"]["facts"].append({**late, "created_at": "2999-01-01T00:00:00Z"})
    assert _features(data)["FTR-004"].priority == "must"
    data["interview"]["facts"][-1]["created_at"] = "1999-01-01T00:00:00Z"
    assert _features(data)["FTR-004"].priority == "later"


def test_a_priority_set_by_hand_wins() -> None:
    data = export(YOGA)
    data["change_sets"] = [
        *data.get("change_sets", []),
        {
            "id": "CHG-900",
            "ops": [
                {
                    "op": "set",
                    "path": "scope.FTR-004.priority",
                    "value": "nice",
                    "provenance": [{"type": "user_tap", "ref": "ui-y", "quote": "nice"}],
                }
            ],
        },
    ]
    f = _features(data)
    assert f["FTR-004"].priority == "nice" and not f["FTR-004"].deferred_by_user
    assert f["FTR-006"].priority == "later"


def test_a_feature_of_the_approved_package_is_not_put_off_by_older_words() -> None:
    """The person said "later" first and ticked it on the feature card afterwards: the approved list is the newer word."""
    data = export(YOGA)
    assert _features(data)["FTR-004"].deferred_by_user
    data["brief"]["package"] = {"features": [{"id": "FTR-004", "name": "Reminders"}]}
    f = _features(data)
    assert f["FTR-004"].priority != "later" and not f["FTR-004"].deferred_by_user
    assert f["FTR-006"].priority == "later"  # not in the package: the older words still count


def test_an_export_where_compass_already_applied_them_reads_the_same() -> None:
    """Compass's prompt 13 fix 3 writes the same priorities and phases itself: the reader then changes nothing."""
    plain = read_export(export(FREIGHT))
    data = export(FREIGHT)
    want = {f.id: f.priority for f in plain.features}
    for row in data["brief"]["scope"]:
        row["priority"] = want[row["id"]]
    phase = {s.id: s.phase for s in plain.structure.screens}
    for sl in data["structure"]["slices"]:
        for s in sl["screens"]:
            s["phase"] = phase.get(s["id"], s.get("phase"))
    applied = read_export(data)
    keys = ("priority", "scope_status", "deferred_by_user", "user_evidenced", "priority_trust")
    for a, b in zip(plain.features, applied.features, strict=True):
        assert {k: getattr(a, k) for k in keys} == {k: getattr(b, k) for k in keys}, a.id
    assert [s.phase for s in plain.structure.screens] == [
        s.phase for s in applied.structure.screens
    ]


def test_an_export_without_priority_facts_is_unchanged() -> None:
    data = export(FREIGHT)
    for f in data["interview"]["facts"]:
        f["aspects"] = []
    si = read_export(data)
    assert Counter(f.priority for f in si.in_scope_features()) == {"nice": 26, "must": 3}
    assert Counter(s.phase for s in si.structure.screens) == {"core": 34, "extended": 98}


def test_marks_never_mutate_the_export() -> None:
    data = export(FREIGHT)
    before = copy.deepcopy(data)
    read_export(data)
    assert data == before
