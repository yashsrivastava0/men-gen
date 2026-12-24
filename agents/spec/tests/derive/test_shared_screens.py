"""SPC-07: a screen Compass lists for several apps (sign-in, profile, settings, any shared screen) reaches each of them.

It stays ONE node, specified once (``app_id`` is its primary app, ids unchanged); ``app_ids`` names every app that uses it,
and each of those apps gets a task that builds it. A screen of one app keeps an empty ``app_ids``; an old graph without the
field loads as before.
"""

from __future__ import annotations

import re

from mde_spec_agent.derive import derive_graph
from mde_spec_core.graph import Screen
from mde_spec_core.pack import assemble

SIGN_IN = re.compile(r"(?i)\bsign.?in\b")


def test_every_app_has_its_sign_in_screen(export):
    for key in ("standard", "thorough"):
        g = derive_graph(export(key)).graph
        assert len(g.apps) > 1
        with_sign_in = {a for s in g.screens.values() if SIGN_IN.search(s.name) for a in s.apps()}
        assert with_sign_in == set(g.apps), key
        assert len([s for s in g.screens.values() if s.name == "Sign in"]) == 1  # specified once
        for s in g.screens.values():
            assert not s.app_ids or (s.app_id in s.app_ids and s.app_ids == sorted(s.app_ids))


def test_each_app_has_a_task_that_builds_its_sign_in(export):
    g = derive_graph(export("standard")).graph
    pack = assemble(g)
    sign_in = next(s for s in g.screens.values() if s.name == "Sign in")
    owners = {
        t["app"]
        for t in pack.tasks
        if any(o.endswith(f"/screens/{sign_in.id}") for o in t.get("owns", []))
    }
    assert owners == set(sign_in.apps()) == set(g.apps)
    live = [s for s in g.screens.values() if s.status == "in"]
    for app_id in g.apps:  # the app card counts the shared screens it builds
        n = sum(1 for s in live if app_id in s.apps())
        assert f"release: {n} screens" in pack.files[f"apps/{app_id}/app.md"]
    assert "shared by: [" in pack.files[f"screens/{sign_in.id}.md"]


def test_a_one_app_screen_keeps_its_one_app(export):
    g = derive_graph(export("quick")).graph
    assert len(g.apps) == 1 and all(s.app_ids == [] for s in g.screens.values())
    assert all(s.apps() == [s.app_id] for s in g.screens.values())


def test_an_old_screen_without_app_ids_loads():
    s = Screen.model_validate(
        {"id": "SCR-001", "name": "Sign in", "app_id": "APP-001", "screen_type": "auth"}
    )
    assert s.app_ids == [] and s.apps() == ["APP-001"]
