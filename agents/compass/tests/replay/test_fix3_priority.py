"""Prompt 13, fix 3 (CMP-04): "ready on day one" and "can follow later" reach the features.

Replayed on the saved real exports: the facts tagged ``scope.priority:must_have`` / ``can_wait`` and the features their
``domain_facts`` rows link to set the features' ``priority``; ``scope_status`` stays as it was, and the phase of each
screen (``phase_of``) follows."""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.interview import Fact
from mde_compass.engine import feature_priority
from mde_compass.engine.brief_builder import apply_slots, slots_from_brief
from mde_compass.engine.slots import SlotStore
from mde_compass.engine.structure_derive import phase_of
from mde_core.clock import FakeClock

# the three Compass-built exports (named as in ``conftest.py``, which a test module cannot import by name)
FREIGHT = "thorough-freight-fleet-india"
MARKETPLACE = "standard-produce-marketplace-nashik"
YOGA = "quick-yoga-studio-bengaluru"

# what each export's stated priorities change (feature id -> new priority); nothing else may change
EXPECTED: dict[str, dict[str, str]] = {
    FREIGHT: {
        "FTR-002": "must",  # dispatch assignment: "Dispatch and driver trips must be ready on day one"
        "FTR-015": "must",  # driver trips: the same answer
        "FTR-004": "later",  # fleet management: "Fleet maintenance and compliance can follow in the second version"
        "FTR-006": "later",  # compliance management: the same answer
        "FTR-026": "later",  # branch dashboards: "Branch dashboards can follow in the second version"
    },
    YOGA: {
        "FTR-004": "later",  # reminders: "Reminders and the attendance list can come in the second version"
        "FTR-006": "later",  # attendance list: the same answer
    },
    MARKETPLACE: {},  # live tracking is already later and the delivery status already must
}


def facts_of(data: dict[str, Any]) -> list[Fact]:
    return [Fact.model_validate(f) for f in data["interview"]["facts"]]


@pytest.mark.parametrize("name", [FREIGHT, YOGA, MARKETPLACE])
def test_the_stated_priorities_change_exactly_the_linked_features(
    name: str,
    export: Callable[[str], dict[str, Any]],
    export_brief: Callable[[str], Brief],
) -> None:
    brief = export_brief(name)
    before = {f.id: (f.priority, f.scope_status) for f in brief.scope}
    assert feature_priority.priority_changes(brief, facts_of(export(name))) == EXPECTED[name]
    assert all(
        before[fid][0] != level for fid, level in EXPECTED[name].items()
    )  # each is a real change


@pytest.mark.parametrize("name", [FREIGHT, YOGA, MARKETPLACE])
def test_applying_keeps_scope_status_and_survives_a_rebuild_from_the_slots(
    name: str,
    export: Callable[[str], dict[str, Any]],
    export_brief: Callable[[str], Brief],
) -> None:
    """The service rebuilds the Brief from the slots (``_seed``) before the structure is drafted: the slots are loaded
    from the Brief as on every turn, the priorities are applied, and a rebuild keeps them."""
    catalog = load_catalog()
    clock = FakeClock()
    brief = export_brief(name)
    before = {f.id: f for f in brief.scope}
    slots = SlotStore(catalog, clock=clock)
    slots.load(slots_from_brief(brief, catalog, clock))
    slot_meta = slots.get("scope.features").model_dump(exclude={"value"})  # type: ignore[union-attr]

    changes = feature_priority.apply(brief, slots, facts_of(export(name)))

    assert changes == EXPECTED[name]
    rebuilt = apply_slots(brief, slots, catalog)
    for f in rebuilt.scope:
        old = before[f.id]
        assert f.priority == EXPECTED[name].get(f.id, old.priority)
        assert f.scope_status == old.scope_status  # "can follow later" still plans the screens
        assert (f.name, f.tier, f.status, f.provenance) == (
            old.name,
            old.tier,
            old.status,
            old.provenance,
        )
    assert [f.id for f in rebuilt.scope] == list(before)
    # only the value of the slot changed: its status, provenance and history are the person's, as they were
    assert slots.get("scope.features").model_dump(exclude={"value"}) == slot_meta  # type: ignore[union-attr]
    # a second pass finds nothing left to change
    assert feature_priority.priority_changes(rebuilt, facts_of(export(name))) == {}


def test_freight_screens_move_into_the_phases_the_person_named(
    export: Callable[[str], dict[str, Any]],
    export_brief: Callable[[str], Brief],
) -> None:
    brief = export_brief(FREIGHT)
    assert Counter(phase_of(brief).values()) == {"core": 34, "extended": 98}  # as approved
    catalog = load_catalog()
    clock = FakeClock()
    slots = SlotStore(catalog, clock=clock)
    slots.load(slots_from_brief(brief, catalog, clock))
    feature_priority.apply(brief, slots, facts_of(export(FREIGHT)))
    phases = phase_of(brief)
    assert Counter(phases.values()) == {"core": 52, "extended": 70, "later": 10}
    by_name = {s.name: phases[s.id] for s in brief.screens}
    assert by_name["Dispatch Board"] == "core"
    assert by_name["Assign Truck Driver"] == "core"


@pytest.mark.parametrize(
    ("name", "phases"),
    [
        # the reminders and attendance screens lie on journeys of must features (booking, class management), so
        # ``phase_of`` keeps them in the first version although the features themselves are now ``later``
        (YOGA, {"core": 10, "extended": 3}),
        (MARKETPLACE, {"core": 23, "extended": 5}),  # nothing changes
    ],
)
def test_yoga_and_marketplace_phases_are_unchanged(
    name: str,
    phases: dict[str, int],
    export: Callable[[str], dict[str, Any]],
    export_brief: Callable[[str], Brief],
) -> None:
    brief = export_brief(name)
    assert Counter(phase_of(brief).values()) == phases
    catalog = load_catalog()
    clock = FakeClock()
    slots = SlotStore(catalog, clock=clock)
    slots.load(slots_from_brief(brief, catalog, clock))
    feature_priority.apply(brief, slots, facts_of(export(name)))
    assert Counter(phase_of(brief).values()) == phases
