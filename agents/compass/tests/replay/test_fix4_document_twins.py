"""Prompt 13 fix 4 on the saved real runs: a document must not create twins.

The freight run uploaded a document (SRC-001) right after the first message. The slots as they were then are rebuilt
from the facts said before the upload, and the saved claims are planned onto them with the real
``plan_from_claims``, as the service does.

* "dispatcher" and "driver" from the document are the "dispatchers" and "drivers" the person named: one role each,
  with the person's own name (before: 17 roles, two of them twins).
* "Load booking" is the feature "load booking and tracking": one feature (before: 30 features).
* "Dispatch assignment" and "Dispatch management" stay apart: code cannot judge that they are one.
* No other pair is joined in any of the three exports.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
from pydantic import JsonValue

from mde_compass.catalog.loader import Catalog, load_catalog
from mde_compass.domain.claims import Claim
from mde_compass.domain.interview import Fact
from mde_compass.engine.document_facts import claim_name
from mde_compass.engine.document_flow import DocumentPlan, _map, plan_from_claims
from mde_compass.engine.fact_projector import PEOPLE_LISTS, _chronological, _same_element, project
from mde_compass.engine.slots import SlotStore, item_name
from mde_core.clock import FakeClock

# the three Compass exports (as in conftest.py; test modules cannot import it under --import-mode=importlib)
FREIGHT = "thorough-freight-fleet-india"
MARKETPLACE = "standard-produce-marketplace-nashik"
YOGA = "quick-yoga-studio-bengaluru"
RUNS = (YOGA, MARKETPLACE, FREIGHT)
NOW = datetime(2026, 12, 23, 9, 0, tzinfo=UTC)
CATALOG: Catalog = load_catalog()
NAMED = ("roles.list", "scope.features")  # the slots a document's named items go to


def planned(data: dict[str, Any]) -> tuple[DocumentPlan, list[Claim], dict[str, JsonValue]]:
    """The plan of the export's document claims over the slots as they were when the document came in."""
    facts = [Fact.model_validate(f) for f in data["interview"]["facts"]]
    claims = [Claim.model_validate(c) for c in data["sources"]["claims"]]
    docs = [f.created_at for f in facts if f.origin == "document" and f.created_at is not None]
    store = SlotStore(CATALOG, clock=FakeClock())
    by_id = {f.id: f for f in facts}
    if docs:
        upload = min(docs)
        said_before = [
            f for f in facts if f.status == "active" and f.created_at and f.created_at < upload
        ]
        for fact in _chronological(said_before):
            project(fact, store, CATALOG, turn_id=None, now=NOW, fact_of=by_id.get)
    existing = {sid: rec.value for sid, rec in store.all().items()}
    return plan_from_claims(claims, existing), claims, existing


def names(plan: DocumentPlan, slot_id: str) -> list[str]:
    write = next(w for w in plan.writes if w.slot_id == slot_id)
    assert isinstance(write.value, list)
    return [item_name(v) for v in write.value]


def joined_pairs(
    plan: DocumentPlan, claims: list[Claim], existing: dict[str, JsonValue]
) -> set[tuple[str, str, str]]:
    """(slot, kept name, document name) for each document item that became part of an element already in the list
    (an exact repeat, which was folded before this fix too, is not counted)."""
    out: set[tuple[str, str, str]] = set()
    for write in plan.writes:
        if write.slot_id not in NAMED or not isinstance(write.value, list):
            continue
        kept = [item_name(v) for v in write.value]
        before = existing.get(write.slot_id)
        seen = {item_name(v) for v in before} if isinstance(before, list) else set()
        for claim in claims:
            rule = _map().get(claim.statement.type) or {}
            if claim.status != "used" or rule.get("slot") != write.slot_id:
                continue
            name = claim_name(claim.statement)
            if name.casefold() in seen or name.casefold() in kept:
                seen.add(name.casefold())
                continue
            loose = write.slot_id not in PEOPLE_LISTS
            into = next((k for k in kept if _same_element(k, name.casefold(), loose=loose)), None)
            if into is not None:
                out.add((write.slot_id, into, name))
    return out


def test_freight_has_one_dispatcher_role_and_one_driver_role_with_the_persons_names(
    export: Callable[[str], dict[str, Any]],
) -> None:
    plan, _, _ = planned(export(FREIGHT))
    roles = names(plan, "roles.list")
    assert [r for r in roles if r.startswith("dispatcher")] == ["dispatchers"]
    assert [r for r in roles if r.startswith("driver")] == ["drivers"]
    assert len(roles) == 15  # 17 before: "dispatcher" and "driver" were twins


def test_freight_has_one_load_booking_feature_and_keeps_dispatch_apart(
    export: Callable[[str], dict[str, Any]],
) -> None:
    plan, _, _ = planned(export(FREIGHT))
    features = names(plan, "scope.features")
    assert "load booking and tracking" in features and "load booking" not in features
    assert "dispatch assignment" in features and "dispatch management" in features
    assert len(features) == 29  # 30 before


EXPECTED_PAIRS: dict[str, set[tuple[str, str, str]]] = {
    YOGA: set(),
    MARKETPLACE: set(),
    FREIGHT: {
        ("roles.list", "dispatchers", "dispatcher"),
        ("roles.list", "drivers", "driver"),
        ("scope.features", "load booking and tracking", "Load booking"),
    },
}


@pytest.mark.parametrize("name", RUNS)
def test_no_other_pair_is_joined(name: str, export: Callable[[str], dict[str, Any]]) -> None:
    plan, claims, existing = planned(export(name))
    assert joined_pairs(plan, claims, existing) == EXPECTED_PAIRS[name]
