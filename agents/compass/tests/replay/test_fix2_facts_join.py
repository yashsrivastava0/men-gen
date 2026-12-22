"""Prompt 13 fix 2 on the saved real runs: parts of one answer must not overwrite each other.

The saved facts of each export are replayed through the real projector, twice: as the answers were ingested (one
fact at a time, with the ledger to look up) and as ``reproject`` rebuilds them. Both must give the same slots.

* Marketplace, Q-039: "farmers and drivers use a phone code" (FCT-036) and "the manager uses email and password"
  (FCT-037) are two facts of ONE answer: both sign-in methods are kept (before: only ``email_password``).
* Freight, Q-095: "en, hi" (FCT-141) and "Marathi" (FCT-142) are one answer, and the language name becomes its code:
  ``en, hi, mr`` (before: ``Marathi`` was refused as not valid for the slot and nobody was told).
* Nothing else in the three exports changes: the join is compared with a replay that does not join.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
from pydantic import JsonValue

from mde_compass.catalog.loader import Catalog, load_catalog
from mde_compass.domain.interview import Fact
from mde_compass.engine.fact_projector import (
    ProjectionResult,
    _chronological,
    project,
    reproject,
)
from mde_compass.engine.slots import SlotStore
from mde_core.clock import FakeClock

# the three Compass exports (as in conftest.py; test modules cannot import it under --import-mode=importlib)
FREIGHT = "thorough-freight-fleet-india"
MARKETPLACE = "standard-produce-marketplace-nashik"
YOGA = "quick-yoga-studio-bengaluru"
RUNS = (YOGA, MARKETPLACE, FREIGHT)
NOW = datetime(2026, 12, 23, 9, 0, tzinfo=UTC)
CATALOG: Catalog = load_catalog()


def facts_of(data: dict[str, Any]) -> list[Fact]:
    return [Fact.model_validate(f) for f in data["interview"]["facts"]]


def as_ingested(facts: list[Fact], *, join: bool = True) -> tuple[SlotStore, ProjectionResult]:
    """Each active fact projected in creation order, as ``ingest`` does (``join=False``: no ledger lookup, so every
    ``set`` replaces, which is the behaviour before the fix)."""
    store = SlotStore(CATALOG, clock=FakeClock())
    by_id = {f.id: f for f in facts}
    out = ProjectionResult()
    for fact in _chronological(f for f in facts if f.status == "active"):
        out.extend(
            project(
                fact, store, CATALOG, turn_id=None, now=NOW, fact_of=by_id.get if join else None
            )
        )
    return store, out


def rebuilt(facts: list[Fact]) -> SlotStore:
    """Every slot rebuilt by ``reproject``, in the order the answers first touched them."""
    store = SlotStore(CATALOG, clock=FakeClock())
    order = [e.slot_id for f in _chronological(facts) for e in f.effects]
    reproject(dict.fromkeys(order), facts, store, CATALOG, turn_id=None, now=NOW)
    return store


PLAIN_LISTS = frozenset(
    sid
    for sid, slot in CATALOG.slots.items()
    if slot.value_schema.kind in ("enum_list", "text_list", "locales")
)  # the slots the join can touch (lists of records already had their own merge)


def values(store: SlotStore) -> dict[str, JsonValue]:
    return {sid: rec.value for sid, rec in store.all().items() if store.filled(sid)}


def test_the_marketplace_keeps_both_sign_in_methods(
    export: Callable[[str], dict[str, Any]],
) -> None:
    facts = facts_of(export(MARKETPLACE))
    store, _ = as_ingested(facts)
    rec = store.get("auth.methods")
    assert rec is not None and rec.value == ["phone_otp", "email_password"]
    assert rec.status == "volunteered"  # still the person's own words
    old, _ = as_ingested(facts, join=False)
    assert (r := old.get("auth.methods")) is not None and r.value == [
        "email_password"
    ]  # the fault, pinned


def test_freight_keeps_marathi_as_a_code_next_to_english_and_hindi(
    export: Callable[[str], dict[str, Any]],
) -> None:
    facts = facts_of(export(FREIGHT))
    store, result = as_ingested(facts)
    rec = store.get("locales")
    assert rec is not None and rec.value == ["en", "hi", "mr"]
    assert not [r for r in result.rejected if r.slot_id == "locales"]  # nothing refused any more


@pytest.mark.parametrize("name", RUNS)
def test_a_rebuild_gives_the_same_slots_as_the_answers_did(
    name: str, export: Callable[[str], dict[str, Any]]
) -> None:
    facts = facts_of(export(name))
    live, _ = as_ingested(facts)
    again = values(rebuilt(facts))
    # only the plain list slots: a rebuild of ``roles.list`` after ``apps.list`` drops the roles an app implies, which
    # is how ``reproject`` already worked before this fix and does not involve the join
    assert {k: v for k, v in again.items() if k in PLAIN_LISTS} == {
        k: v for k, v in values(live).items() if k in PLAIN_LISTS
    }


EXPECTED_CHANGES: dict[str, dict[str, JsonValue]] = {
    YOGA: {},
    MARKETPLACE: {"auth.methods": ["phone_otp", "email_password"]},
    FREIGHT: {"locales": ["en", "hi", "mr"]},
}


@pytest.mark.parametrize("name", RUNS)
def test_no_other_slot_of_the_saved_runs_changes(
    name: str, export: Callable[[str], dict[str, Any]]
) -> None:
    facts = facts_of(export(name))
    joined, _ = as_ingested(facts)
    plain, _ = as_ingested(facts, join=False)
    now, before = values(joined), values(plain)
    changed = {
        sid: now.get(sid) for sid in now.keys() | before.keys() if now.get(sid) != before.get(sid)
    }
    assert changed == EXPECTED_CHANGES[name]
