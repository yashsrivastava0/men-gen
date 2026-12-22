"""The API contract is correct and safe (SPC-01, 02, 03, 06, 10, 12, 20): rules from data, applied by code."""

from __future__ import annotations

import json

from mde_spec_core.contract import build_contract, crud_fields, sync_contract, validate_openapi
from mde_spec_core.contract_rules import field_writer, standard_for, writer_rules
from mde_spec_core.graph import (
    AccessRow,
    App,
    Entity,
    FieldDef,
    Integration,
    Lifecycle,
    Operation,
    OpError,
    Role,
    SpecGraph,
    Transition,
)
from mde_spec_core.validators import Context, run_all

_ERR = [OpError(code="forbidden", recovery="stay")]


def _shop() -> SpecGraph:
    """One app, a buyer and a manager; an Order with money the server computes and a Payment a provider settles."""
    g = SpecGraph()
    g.meta.facts = ["accounts", "always", "payments", "provider_side_flow"]
    g.add("roles", Role(id="ROL-001", name="Buyer", app_ids=["APP-001"]))
    g.add("roles", Role(id="ROL-002", name="Manager", app_ids=["APP-001"]))
    g.add("apps", App(id="APP-001", name="Shop", role_ids=["ROL-001", "ROL-002"]))
    access = [
        AccessRow(role_id="ROL-001", actions=["view", "create"]),
        AccessRow(role_id="ROL-002", actions=["view", "create", "edit", "delete", "manage"]),
    ]
    g.add(
        "entities",
        Entity(
            id="ENT-001",
            name="Order",
            klass="primary",
            fields=[
                FieldDef(key="id", type="id", required=True),
                FieldDef(key="delivery_day", type="date", required=True),
                FieldDef(key="items", type="list", required=True),
                FieldDef(key="produce_total", type="money", required=True),
                FieldDef(key="delivery_fee", type="money"),
                FieldDef(key="owner", type="ref", ref_entity="ENT-003"),
                FieldDef(key="status", type="enum", enum_values=["placed", "paid"]),
            ],
            lifecycle=Lifecycle(
                states=["placed", "paid"],
                initial="placed",
                transitions=[Transition(from_state="placed", to_state="paid", roles=["ROL-002"])],
            ),
            access=access,
        ),
    )
    g.add(
        "entities",
        Entity(
            id="ENT-002",
            name="Payment",
            klass="primary",
            fields=[
                FieldDef(key="id", type="id", required=True),
                FieldDef(key="order", type="ref", ref_entity="ENT-001", required=True),
                FieldDef(key="amount", type="money", required=True),
                FieldDef(key="paid_at", type="date"),
                FieldDef(key="status", type="enum", enum_values=["pending", "paid", "failed"]),
            ],
            lifecycle=Lifecycle(
                states=["pending", "paid", "failed"],
                initial="pending",
                transitions=[
                    Transition(from_state="pending", to_state="paid", roles=["ROL-002"]),
                    Transition(from_state="pending", to_state="failed", roles=["ROL-002"]),
                ],
            ),
            access=access,
        ),
    )
    g.add(
        "entities",
        Entity(
            id="ENT-003",
            name="User",
            fields=[
                FieldDef(key="id", type="id", required=True),
                FieldDef(key="name", type="text", required=True),
                FieldDef(key="role", type="enum", enum_values=["Buyer", "Manager"], required=True),
                FieldDef(key="photo", type="file", media=True),
            ],
            access=access,
        ),
    )
    for n, (verb, method, path, paged) in enumerate(
        [
            ("list", "GET", "/orders", True),
            ("get", "GET", "/orders/{id}", False),
            ("create", "POST", "/orders", False),
            ("update", "PATCH", "/orders/{id}", False),
        ],
        start=1,
    ):
        req, res = crud_fields(g.entities["ENT-001"], verb)
        g.add(
            "operations",
            Operation(
                id=f"OP-00{n}",
                name=f"{verb}_order",
                entity="ENT-001",
                method=method,  # type: ignore[arg-type]
                path=path,
                kind="crud",
                request=req,
                response=res,
                roles=["ROL-001", "ROL-002"],
                paged=paged,
                errors=_ERR,
            ),
        )
    g.add(
        "integrations",
        Integration(
            id="INT-001",
            name="payments",
            need_key="payments",
            provider_side_flow=True,
            events=["succeeded", "failed", "pending"],
        ),
    )
    return g


def _paths(b) -> dict[str, dict]:  # type: ignore[no-untyped-def]
    return {op["operationId"]: op for it in b.document["paths"].values() for op in it.values()}


# ---------------------------------------------------------------- SPC-03 who writes a field


def test_the_server_writes_status_totals_times_owner_role_and_the_amount_due() -> None:
    g = _shop()
    w = {(e.id, f.key): field_writer(f, e) for e in g.entities.values() for f in e.fields}
    server = {k for k, v in w.items() if v == "server"}
    assert server == {
        ("ENT-001", "id"),
        ("ENT-001", "produce_total"),
        ("ENT-001", "delivery_fee"),
        ("ENT-001", "owner"),
        ("ENT-001", "status"),
        ("ENT-002", "id"),
        ("ENT-002", "amount"),  # the amount of what gets paid is the amount due
        ("ENT-002", "paid_at"),
        ("ENT-002", "status"),
        ("ENT-003", "id"),
        ("ENT-003", "role"),
    }
    # a schedule time the user picks is the client's; so is an amount on a record nobody pays through a provider
    ent = Entity(id="ENT-009", name="Class", fields=[FieldDef(key="starts_at", type="date")])
    assert field_writer(ent.fields[0], ent) == "client"
    exp = Entity(id="ENT-010", name="Expense", fields=[FieldDef(key="amount", type="money")])
    assert field_writer(exp.fields[0], exp) == "client"
    # the graph's own value wins over the rules
    assert (
        field_writer(FieldDef(key="status", type="enum", writer="client"), g.entities["ENT-001"])
        == "client"
    )
    assert all(r.what for r in writer_rules())


def test_server_fields_leave_every_request_body_and_stay_in_the_answers() -> None:
    b = build_contract(_shop())
    create, patch, ent = (b.schemas[k] for k in ("ENT-001.create", "ENT-001.patch", "ENT-001"))
    for body in (create, patch):
        assert set(body["properties"]) == {"delivery_day", "items"}
    assert create["required"] == ["delivery_day", "items"]
    for k in ("produce_total", "delivery_fee", "owner", "status"):
        assert (
            ent["properties"][k]["readOnly"] is True
            and ent["properties"][k]["x-writer"] == "server"
        )
    ops = _paths(b)
    assert ops["OP-003"]["requestBody"]["content"]["application/json"]["schema"]["$ref"].endswith(
        "ENT-001.create"
    )
    assert ops["OP-004"]["requestBody"]["content"]["application/json"]["schema"]["$ref"].endswith(
        "ENT-001.patch"
    )


# ---------------------------------------------------------------- SPC-01 lists answer with a page


def test_a_list_answers_with_a_page_even_when_its_response_is_filled() -> None:
    g = _shop()
    assert g.operations["OP-001"].response  # what the seed writes: the fault was hidden by this
    g.add(
        "operations",
        Operation(
            id="OP-009",
            name="my recent orders",
            entity="ENT-001",
            method="GET",
            path="/orders/recent",
            kind="custom",
            paged=True,
            response=[FieldDef(key="id", type="id"), FieldDef(key="delivery_day", type="date")],
            roles=["ROL-001"],
            errors=_ERR,
        ),
    )
    b = build_contract(g)
    ops = _paths(b)
    for oid in ("OP-001", "OP-009"):
        page = ops[oid]["responses"]["200"]["content"]["application/json"]["schema"]
        assert page["required"] == ["items", "next_cursor"]
        assert page["properties"]["items"]["type"] == "array"
    assert ops["OP-001"]["responses"]["200"]["content"]["application/json"]["schema"]["properties"][
        "items"
    ]["items"]["$ref"].endswith("/ENT-001")
    assert validate_openapi(b.document) is None


# ---------------------------------------------------------------- SPC-02 bodies follow the final entities


def test_a_field_added_after_seeding_reaches_all_four_bodies() -> None:
    g = _shop()
    g.entities["ENT-001"].fields.append(FieldDef(key="note", type="text"))
    done = sync_contract(g)
    assert done.bodies_rebuilt == ["OP-001", "OP-002", "OP-003", "OP-004"]
    for oid in ("OP-003", "OP-004"):
        assert "note" in {f.key for f in g.operations[oid].request}
    for oid in ("OP-001", "OP-002", "OP-003", "OP-004"):
        assert "note" in {f.key for f in g.operations[oid].response}
    assert sync_contract(g).bodies_rebuilt == []  # idempotent
    b = build_contract(g)
    for stem in ("ENT-001", "ENT-001.create", "ENT-001.patch"):
        assert "note" in b.schemas[stem]["properties"]


def test_a_crud_body_that_differs_from_its_entity_is_a_blocker() -> None:
    g = _shop()
    g.entities["ENT-001"].fields.append(
        FieldDef(key="note", type="text")
    )  # no sync: the body is stale
    g.operations["OP-003"].request.append(FieldDef(key="status", type="enum"))
    found = [f for f in run_all(Context(g), only={"V-10"}) if f.severity == "blocker"]
    where = {f.where for f in found}
    assert {"OP-001", "OP-002", "OP-003", "OP-004"} <= where
    assert any("status" in f.why and f.where == "OP-003" for f in found)
    sync_contract(g)
    assert not [f for f in run_all(Context(g), only={"V-10"}) if f.severity == "blocker"]


# ---------------------------------------------------------------- SPC-06 the standard operations


def test_standard_operations_follow_the_sign_in_methods_and_files() -> None:
    g = _shop()
    assert {o.key for o in standard_for(g)} == {
        "refresh_session",
        "sign_out",
        "current_user",
        "upload_file",
    }  # accounts but no method: code never invents one
    g.meta.facts = sorted(
        {*g.meta.facts, "phone_code_login", "accounts_creatable_in_app", "push_notifications"}
    )
    b = build_contract(g)
    assert validate_openapi(b.document) is None
    ops = _paths(b)
    public = set(b.auth_matrix["public_operations"])
    assert {"std_request_code", "std_verify_code", "std_refresh_session"} <= public
    assert not {"std_sign_out", "std_current_user", "std_delete_account"} & public
    for oid in public - {"callback_INT-001"}:
        assert ops[oid]["security"] == [] and ops[oid]["x-public"] is True
    assert ops["std_sign_out"]["security"] == [{"bearerAuth": []}]
    assert "std_register_device" in ops and "std_delete_account" in ops
    up = ops["std_upload_file"]
    assert "multipart/form-data" in up["requestBody"]["content"]
    # a file field points at the real upload operation, not at a route that does not exist
    photo = b.schemas["ENT-003"]["properties"]["photo"]
    assert photo["x-upload"] == "POST /uploads" and "media route" not in json.dumps(b.schemas)


def test_a_graph_that_holds_the_standard_operations_is_not_given_them_twice() -> None:
    from mde_spec_core.contract_rules import standard_operation

    g = _shop()
    for n, so in enumerate(standard_for(g), start=1):
        g.add(
            "operations",
            standard_operation(so, f"OP-S{n:03d}", ["ROL-001", "ROL-002"], ["APP-001"]),
        )
    b = build_contract(g)
    ids = {o["id"] for o in b.operations}
    assert not {i for i in ids if i.startswith("std_")}
    assert "OP-S001" in b.auth_matrix["public_operations"]  # refresh_session is first in the data


# ---------------------------------------------------------------- SPC-12 provider callbacks


def test_a_provider_callback_is_public_signed_and_moves_a_payment_to_paid() -> None:
    b = build_contract(_shop())
    item = b.document["paths"]["/callbacks/payments"]["post"]
    assert item["security"] == [] and item["x-callback"] is True
    assert (
        item["x-signature"]["required"] is True and item["x-signature"]["replay_window_seconds"] > 0
    )
    assert "401" in item["responses"]
    moves = {(m["event"], m["entity"], m["from"], m["to"]) for m in item["x-transitions"]}
    assert ("payments.succeeded", "ENT-002", "pending", "paid") in moves
    assert ("payments.failed", "ENT-002", "pending", "failed") in moves
    assert not any(
        m[1] == "ENT-001" for m in moves
    )  # the payment record, the best named entity, moves
    assert "callback_INT-001" in b.auth_matrix["public_operations"]
    assert (
        "callback_INT-001" in b.auth_matrix["public_operations"]
    )  # public by its `callback_` prefix
    assert (
        "provider_callbacks" not in b.auth_matrix
    )  # no second list: the file sits near its cap (SCL-03)
    cb = b.events["callbacks"][0]
    assert cb["path"] == "/callbacks/payments" and cb["signed"] and cb["moves"]
    sig = b.events["callback_signature"]
    assert sig["required"] and sig["replay_window_seconds"] == 300
    assert "webhooks" not in b.document
    assert validate_openapi(b.document) is None
