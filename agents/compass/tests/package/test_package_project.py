"""The older sections of the Brief say what the package says, with ids that stay (D-285)."""

from __future__ import annotations

from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import (
    AppRecord,
    AssumptionRecord,
    Brief,
    DeclinedRecord,
    FeatureRecord,
    RoleRecord,
)
from mde_compass.domain.common import Provenance
from mde_compass.domain.package import NotIncluded
from mde_compass.engine.package_project import project
from mde_compass.engine.validate import validate_brief


def talk_brief(example: Any) -> Brief:
    """A Brief as the talk leaves it, with ids that others already know."""
    tap = [Provenance(type="user_text", ref="evt_1", quote="lend tools")]
    brief = Brief(
        apps=[AppRecord(id="APP-001", name="Shelf", roles=["ROL-001", "ROL-002"])],
        roles=[
            RoleRecord(id="ROL-001", name_in_user_words="neighbour"),
            RoleRecord(id="ROL-002", name_in_user_words="Landlord"),
        ],
        scope=[
            FeatureRecord(
                id="FTR-004",
                name="ask to borrow",
                family="booking",
                apps=["APP-001"],
                provenance=tap,
            ),
            FeatureRecord(id="FTR-005", name="Something nobody wants any more"),
        ],
        assumptions=[
            AssumptionRecord(id="ASM-001", claim="stands in for a field", slot_id="context.geo"),
            AssumptionRecord(id="ASM-002", claim="an old idea of the engine"),
        ],
        declined=[DeclinedRecord(what="Advertising", reason="never")],
        package=example,
    )
    return brief


def test_the_old_sections_follow_the_package(example: Any) -> None:
    out = project(talk_brief(example))
    assert validate_brief(out, load_catalog()) == []
    pack: Any = out.package
    names = {f.name: f for f in out.scope}
    assert names["Ask to borrow"].id == "FTR-004" and names["Ask to borrow"].family == "booking"
    assert {f.name for f in out.scope if f.scope_status == "in"} == {f.name for f in pack.features}
    for n in pack.not_included:
        want = {
            "later": "later",
            "refused": "out",
            "not_picked": "out",
            "not_possible": "unsupported",
        }
        assert names[n.what].scope_status == want[n.kind]
    assert [r.id for r in out.roles][0] == "ROL-001"
    assert "ROL-002" in out.ids.tombstones and "FTR-005" in out.ids.tombstones
    assert "ROL-002" not in out.apps[0].roles and len(out.apps[0].roles) == len(pack.people)
    assert [s.name for s in out.screens] == [s.name for s in pack.screens]
    assert [len(f.steps) for f in out.flows] == [
        len([x for x in p.steps if x.screen]) for p in pack.paths
    ]
    assert {e.name: e.states for e in out.entities} == {
        x.name: [s.name for s in x.states] for x in pack.things
    }
    assert all(e.fields and e.access for e in out.entities if e.module)
    assert [a.id for a in out.assumptions if a.slot_id] == ["ASM-001"]
    assert "ASM-002" in out.ids.tombstones
    assert [q.text for q in out.open_questions] == [o.question for o in pack.open_points]
    declined = {d.what for d in out.declined}
    assert "Advertising" in declined  # said in the talk, not in the package: never lost
    assert {n.what for n in pack.not_included if n.kind == "refused"} <= declined
    assert [r.question for r in out.research_requests] == [x.question for x in pack.look_ups]


def test_twice_is_the_same_as_once(example: Any) -> None:
    once = project(talk_brief(example))
    assert project(once).model_dump_json() == once.model_dump_json()


def test_locked_needs_the_persons_own_words(example: Any) -> None:
    example.find("F05").mark, example.find("F05").words = "said", ["U01"]
    example.find("F03").mark, example.find("F03").words = "guess", ["U03"]
    example.find("F04").mark, example.find("F04").words = "said", []
    out = project(talk_brief(example))
    tier = {f.name: f for f in out.scope}
    borrow = tier[example.find("F05").name]
    assert borrow.tier == "Locked"
    assert example.words[0].text.startswith(borrow.provenance[0].quote[:40])
    assert tier[example.find("F03").name].tier == "Default"
    assert tier[example.find("F04").name].tier == "Default"


@pytest.mark.parametrize(
    ("size", "budget"), [("small", "quick"), ("medium", "standard"), ("large", "thorough")]
)
def test_the_size_becomes_the_budget_the_next_agents_read(
    example: Any, size: Any, budget: str
) -> None:
    example.size = size
    out = project(Brief(package=example))
    assert out.meta.plan is not None and out.meta.plan.interview_budget == budget
    assert validate_brief(out, load_catalog()) == []  # also from an empty Brief
    assert out.apps and out.apps[0].roles


def test_a_feature_that_leaves_takes_its_id_along(example: Any) -> None:
    one = project(Brief(package=example))
    pack: Any = one.package
    gone = pack.features.pop()
    pack.not_included.append(NotIncluded(id="N20", what="New no", kind="refused"))
    two = project(one)
    assert gone.ref in two.ids.tombstones and gone.ref not in {f.id for f in two.scope}
    new = next(f for f in two.scope if f.name == "New no")
    assert new.id not in {f.id for f in one.scope}


def test_without_a_written_package_nothing_changes(example: Any) -> None:
    example.written = False
    brief = talk_brief(example)
    assert project(brief).model_dump_json() == brief.model_dump_json()
    assert project(Brief()).model_dump_json() == Brief().model_dump_json()
