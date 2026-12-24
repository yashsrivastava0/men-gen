"""Routes: one route per screen of an app (SPC-20), a record id for a screen that works on one record (SPC-10)."""

from __future__ import annotations

from mde_spec_core.graph import (
    AccessRow,
    Action,
    App,
    Entity,
    FieldDef,
    Operation,
    OpError,
    Role,
    Route,
    RouteParam,
    Screen,
    SpecGraph,
    Step,
)
from mde_spec_core.synth import make_graph
from mde_spec_core.validators import Context, run_all


def _shop() -> SpecGraph:
    """One app with a manager who edits orders on `/orders/{id}`."""
    g = SpecGraph()
    g.add("roles", Role(id="ROL-002", name="Manager", app_ids=["APP-001"]))
    g.add("apps", App(id="APP-001", name="Shop", role_ids=["ROL-002"]))
    g.add(
        "entities",
        Entity(
            id="ENT-001",
            name="Order",
            fields=[FieldDef(key="id", type="id", required=True)],
            access=[AccessRow(role_id="ROL-002", actions=["view", "create", "edit"])],
        ),
    )
    g.add(
        "operations",
        Operation(
            id="OP-004",
            name="update_order",
            entity="ENT-001",
            method="PATCH",
            path="/orders/{id}",
            roles=["ROL-002"],
            errors=[OpError(code="forbidden", recovery="stay")],
        ),
    )
    return g


# ---------------------------------------------------------------- SPC-10, SPC-20 routes


def _screen(sid: str, app: str, path: str, **kw) -> Screen:  # type: ignore[no-untyped-def]
    return Screen(
        id=sid,
        name=sid,
        app_id=app,
        screen_type="form",
        role_ids=["ROL-002"],
        route=Route(name=sid.lower(), path=path, params=kw.pop("params", [])),
        **kw,
    )


def test_two_screens_on_one_route_of_an_app_are_a_blocker() -> None:
    g = _shop()
    g.add("apps", App(id="APP-002", name="Admin", role_ids=["ROL-002"]))
    g.add("screens", _screen("SCR-001", "APP-001", "/orders"))
    g.add("screens", _screen("SCR-002", "APP-001", "/Orders/"))
    g.add("screens", _screen("SCR-003", "APP-002", "/orders"))  # another app may use the same path
    g.add("screens", _screen("SCR-004", "APP-001", "/order/:order_id"))
    g.add("screens", _screen("SCR-005", "APP-001", "/order/:id"))  # parameter names do not count
    found = [f for f in run_all(Context(g), only={"V-31"}) if "route" in f.why]
    assert {(f.where, f.severity) for f in found} == {
        ("SCR-002", "blocker"),
        ("SCR-005", "blocker"),
    }


def test_a_screen_that_calls_an_id_operation_without_a_route_parameter_is_reported() -> None:
    g = _shop()
    save = Action(
        key="save",
        intent="confirm",
        what="save",
        effect=[Step(verb="call", target="OP-004")],
    )
    g.add("screens", _screen("SCR-001", "APP-001", "/edit_order", actions=[save]))
    g.add(
        "screens",
        _screen(
            "SCR-002",
            "APP-001",
            "/edit_order_2/:order_id",
            actions=[save],
            params=[RouteParam(name="order_id", type="id", source="ENT-001.id")],
        ),
    )
    found = [f for f in run_all(Context(g), only={"V-07"}) if "record id" in f.why]
    assert [(f.where, f.severity) for f in found] == [("SCR-001.save", "warning")]


def test_synthetic_graphs_keep_one_route_per_screen() -> None:
    g = make_graph("big")
    found = [f for f in run_all(Context(g), only={"V-31"}) if "route" in f.why]
    assert found == []
