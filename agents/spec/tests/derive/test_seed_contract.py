"""The contract of graphs seeded from the REAL exports (the synthetic graph hid SPC-01): lists, bodies, writers,
standard operations, route parameters and unique routes (SPC-01, 02, 03, 06, 10, 20)."""

from __future__ import annotations

from functools import cache

import pytest

from mde_spec_agent.derive.pipeline import derive_graph
from mde_spec_core.contract import build_contract, crud_fields, crud_verb, sync_contract
from mde_spec_core.contract_rules import field_writer
from mde_spec_core.graph import FieldDef
from mde_spec_core.validators import Context, run_all
from mde_spec_core.validators.structure import route_key

from .conftest import THREE, load_export

KEYS = ("quick", "standard", "thorough")


@cache
def _derived(key: str):  # type: ignore[no-untyped-def]
    return derive_graph(load_export(THREE[key]))


def _fresh(key: str):  # type: ignore[no-untyped-def]
    return derive_graph(load_export(THREE[key])).graph  # a graph the test may change


@cache
def _bundle(key: str):  # type: ignore[no-untyped-def]
    return build_contract(_derived(key).graph)


def _ops(b) -> dict[str, dict]:  # type: ignore[no-untyped-def]
    return {op["operationId"]: op for it in b.document["paths"].values() for op in it.values()}


@pytest.mark.parametrize("key", KEYS)
def test_every_list_answers_with_a_page(key: str) -> None:
    g, b = _derived(key).graph, _bundle(key)
    ops = _ops(b)
    lists = [o.id for o in g.operations.values() if o.paged]
    assert lists
    for oid in lists:
        page = ops[oid]["responses"]["200"]["content"]["application/json"]["schema"]
        assert (
            "next_cursor" in page["properties"] and page["properties"]["items"]["type"] == "array"
        )
    assert [f for f in b.findings if f.severity == "blocker"] == []


@pytest.mark.parametrize("key", KEYS)
def test_no_create_or_update_body_carries_a_server_field(key: str) -> None:
    g = _derived(key).graph
    for o in g.operations.values():
        ent = g.entities.get(o.entity or "")
        if o.kind != "crud" or ent is None:
            continue
        assert [f.key for f in o.request] == [f.key for f in crud_fields(ent, crud_verb(o))[0]]
        assert all(field_writer(f, ent) == "client" for f in o.request), o.id
    for s in g.screens.values():  # a form never asks the user for what the server sets
        for i in s.inputs:
            if i.source and "." in i.source:
                eid, fk = i.source.split(".", 1)
                f = next(x for x in g.entities[eid].fields if x.key == fk)
                assert field_writer(f, g.entities[eid]) == "client", (s.id, i.key)


def test_the_marketplace_buyer_cannot_set_totals_payment_status_or_a_role() -> None:
    g = _derived("standard").graph
    body = {
        (o.entity, crud_verb(o)): {f.key for f in o.request}
        for o in g.operations.values()
        if o.kind == "crud"
    }
    order = body[("ENT-006", "create")]
    assert not order & {"produce_total", "delivery_fee", "status"} and "delivery_day" in order
    assert not body[("ENT-007", "create")] & {"amount", "status", "paid_at"}
    assert "role" not in body.get(("ENT-001", "update"), set()) | body.get(
        ("ENT-001", "create"), set()
    )
    assert "listing_eligible" not in body.get(("ENT-004", "update"), set())


def test_a_field_added_after_seeding_reaches_the_contract() -> None:
    g = _fresh("standard")
    ent = g.entities["ENT-006"]
    ent.fields.append(FieldDef(key="buyer_note", type="text"))  # what a live Product answer does
    sync_contract(g)
    for o in g.operations.values():
        if o.entity == "ENT-006" and o.kind == "crud":
            verb = crud_verb(o)
            if verb in ("create", "update"):
                assert "buyer_note" in {f.key for f in o.request}
            if verb in ("list", "get", "create", "update"):
                assert "buyer_note" in {f.key for f in o.response}
    b = build_contract(g)
    for stem in ("ENT-006", "ENT-006.create"):
        assert "buyer_note" in b.schemas[stem]["properties"]
    assert not [f for f in run_all(Context(g), only={"V-10"}) if f.severity == "blocker"]


@pytest.mark.parametrize("key", KEYS)
def test_sign_in_screens_call_real_standard_operations(key: str) -> None:
    g, b = _derived(key).graph, _bundle(key)
    public = set(b.auth_matrix["public_operations"])
    assert public, "an app whose users sign in has public operations"
    auth = [s for s in g.screens.values() if s.screen_type == "auth" and s.system]
    called = {
        st.target
        for s in g.screens.values()
        for a in s.actions
        for st in a.effect
        if st.verb == "call"
    }
    for s in auth:
        calls = [st.target for a in s.actions for st in a.effect if st.verb == "call"]
        assert calls and all(c in g.operations for c in calls), s.id
        assert set(calls) & public, s.id
    std = {
        o.id
        for o in g.operations.values()
        if any(p.ref.startswith("standard_operations.") for p in o.provenance)
    }
    assert std and std & called
    assert not [f for f in run_all(Context(g), only={"V-07", "V-30"}) if f.severity == "blocker"]


@pytest.mark.parametrize("key", KEYS)
def test_a_screen_that_works_on_one_record_gets_its_id(key: str) -> None:
    g = _derived(key).graph
    for s in g.screens.values():
        calls = [
            g.operations[st.target]
            for a in s.actions
            for st in a.effect
            if st.verb == "call" and st.target in g.operations
        ]
        if any("{" in o.path for o in calls):
            assert s.route.params and ":" in s.route.path, s.id
    for s in g.screens.values():
        if (
            s.screen_type == "checkout"
            and len({b.split(".")[0] for r in s.regions for b in r.bind if "." in b}) > 1
        ):
            assert s.route.params, s.id  # what is being paid for
    assert not [f for f in run_all(Context(g), only={"V-07"}) if "record id" in f.why]


@pytest.mark.parametrize("key", KEYS)
def test_routes_are_unique_in_each_app(key: str) -> None:
    g = _derived(key).graph
    seen: set[tuple[str, str]] = set()
    for s in g.screens.values():
        k = (s.app_id, route_key(s.route.path))
        assert k not in seen, s.id
        seen.add(k)


def test_two_screens_whose_names_read_alike_get_two_routes() -> None:
    from mde_compass_intake.spec_input import Screen, ScreenUse

    from .conftest import tiny_input

    si = tiny_input()
    extra = Screen(
        id="SCR-004",
        name="Slots!",  # reads like the list "Slots": the same route path by slug
        module="MOD-001",
        apps=("APP-001",),
        roles=("ROL-002",),
        serves=("FTR-002",),
        entities=(ScreenUse(entity="ENT-001", use="view"),),
        pattern="dashboard",
        phase="core",
    )
    si = tiny_input(
        structure=si.structure.model_copy(update={"screens": (*si.structure.screens, extra)})
    )
    g = derive_graph(si).graph
    a, b = g.screens["SCR-001"].route, g.screens["SCR-004"].route
    assert a.path == "/slots" and b.path == "/slots_scr_004"  # a stable suffix: the screen id
    assert derive_graph(si).graph.screens["SCR-004"].route == b  # the same every time
    assert not [f for f in run_all(Context(g), only={"V-31"}) if "route" in f.why]


def test_rule_numbers_know_years_tonnes_and_quintals_and_one_statement_is_one_rule() -> None:
    from mde_compass_intake.spec_input import Fact

    from .conftest import tiny_input

    facts = (
        Fact(id="FCT-101", kind="rule", statement="Documents are kept for 8 years."),
        Fact(id="FCT-102", kind="rule", statement="A truck carries up to 12 tonnes."),
        Fact(id="FCT-103", kind="rule", statement="Farmers list at least 5 quintals."),
        Fact(
            id="FCT-104", kind="rule", statement="documents are  kept for 8 years"
        ),  # the same rule
    )
    g = derive_graph(tiny_input(rules_and_numbers=facts)).graph
    got = {r.statement: (r.value, r.unit) for r in g.rules.values() if r.value}
    assert got["Documents are kept for 8 years."] == ("8", "years")
    assert got["A truck carries up to 12 tonnes."] == ("12", "tonnes")
    assert got["Farmers list at least 5 quintals."] == ("5", "quintals")
    kept = [r for r in g.rules.values() if "kept for 8" in r.statement.lower()]
    assert len(kept) == 1 and {p.ref for p in kept[0].provenance} == {"FCT-101", "FCT-104"}
