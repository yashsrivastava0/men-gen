"""The complete package through Spec (SPC-30, SPC-32, D-282), mock mode, the whole pipeline on a real export with a
planted package: a planted rule arrives on its screen's input, a planted refused feature appears nowhere in the pack."""

from __future__ import annotations

import asyncio
import copy
import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import read_export
from mde_spec_agent.compose import build_context
from mde_spec_agent.config import SpecSettings
from mde_spec_agent.derive import derive_graph
from mde_spec_agent.derive.refusals import scrub_graph, searched
from mde_spec_agent.lanes.screens.common import facts_text, lane_rules
from mde_spec_agent.lanes.screens.scrn.decided import answered
from mde_spec_agent.lanes.screens.scrn.slots import build_slot, incoming_edges
from mde_spec_agent.run.orchestrator import Orchestrator
from mde_spec_agent.run.pipeline import build_pipeline
from mde_spec_agent.run.store import RunStore
from mde_spec_agent.spend import SpendRecord
from mde_spec_agent.testing import mock_core
from mde_spec_core.config import default_config
from mde_spec_core.graph import Action, SpecGraph
from mde_spec_core.refused import PACK_GENERAL_FILES, Matcher, Refusal

YOGA = (
    Path(__file__).resolve().parents[4]
    / "docs"
    / "compass"
    / "research-inputs"
    / "quick-yoga-studio-bengaluru.json"
)
RULE = "Cancel at least 2 hours before class starts to get the credit back"
REFUSED = "Live video classes"


def line(kind: str, text: str, mark: str = "said", **more: object) -> dict[str, Any]:
    return {"kind": kind, "text": text, "mark": mark, **more}


def planted() -> dict[str, Any]:
    """The real export with a package, a refusal, and the refused thing planted as a feature, a screen and a fact."""
    export = json.loads(YOGA.read_text(encoding="utf-8"))
    brief = export["brief"]
    feature = copy.deepcopy(brief["scope"][1])
    feature.update(id="FTR-099", name=REFUSED, intent="Members watch live video classes")
    brief["scope"].append(feature)
    screen = copy.deepcopy(brief["screens"][3])
    screen.update(id="SCR-099", name=REFUSED, purpose="Watch a class live", serves=["FTR-099"])
    brief["screens"].append(screen)
    brief["declined"] = [{"what": REFUSED, "reason": "the person said no"}]
    brief["package"] = {
        "size": {"band": "small"},
        "rules": [
            {
                "id": "RUL-001",
                "text": RULE,
                "mark": "said",
                "words": ["WRD-001"],
                "features": [],
                "screens": ["SCR-004"],
            }
        ],
        "screens": [
            {
                "id": "SCR-004",
                "name": "Class Details",
                "mark": "usual",
                "features": ["FTR-002"],
                "lines": [line("shows", "the free places of the class", "guess")],
            }
        ],
        "features": [
            {"id": "FTR-002", "name": "Class booking", "lines": [line("done_when", "booked")]}
        ],
        "not_included": [
            {"id": "NIN-001", "what": REFUSED, "kind": "refused", "also_called": ["livestream"]}
        ],
        "user_words": [{"id": "WRD-001", "answer": "Two hours before, otherwise it is gone."}],
    }
    return export


def test_the_rule_reaches_its_screen_and_no_other() -> None:
    si = read_export(planted())
    derived = derive_graph(si)
    graph = derived.graph
    slots = {
        sid: build_slot(
            s,
            graph,
            default_config(),
            lane_rules(),
            copy={},
            incoming=incoming_edges(graph),
            spec_input=si,
        )
        for sid, s in graph.screens.items()
    }
    assert any(RULE in x for x in slots["SCR-004"].decided), slots["SCR-004"].decided
    assert any("[said]" in x for x in slots["SCR-004"].decided)
    assert any("[guess] shows: the free places" in x for x in slots["SCR-004"].sheet)
    assert any("Two hours before" in x for x in slots["SCR-004"].sheet)
    assert not any(RULE in x for x in slots["SCR-005"].decided)
    assert f"NOT INCLUDED (refused; never build it, offer it or mention it): {REFUSED}" in (
        facts_text(graph, si)
    )


def test_every_rule_of_a_busy_screen_arrives_its_own_first() -> None:
    """The main screen of a complete package had 38 rules, and 21 of them were cut (stand-in talk "moving")."""
    export = planted()
    rules = export["brief"]["package"]["rules"]
    texts = [
        f"Case {n}: " + "a long sentence that says who may do what, how often and until when, " * 3
        for n in range(40)
    ]
    for n, text in enumerate(texts):
        place = {"features": ["FTR-002"], "screens": []} if n < 5 else {"screens": ["SCR-004"]}
        rules.append({"id": f"RUL-{n + 100}", "text": text, "mark": "usual", **place})
    si = read_export(export)
    graph = derive_graph(si).graph
    slot = build_slot(
        graph.screens["SCR-004"],
        graph,
        default_config(),
        lane_rules(),
        copy={},
        incoming=incoming_edges(graph),
        spec_input=si,
    )
    lines = "\n".join(slot.decided)
    assert all(text.strip() in lines for text in texts)
    assert lines.index("Case 39:") < lines.index("Case 0:")


def test_an_open_point_the_rule_answers_is_recognised() -> None:
    rules = [f"FCT-006 [said] {RULE}"]
    asked = "How long before class start does a cancellation still return the credit?"
    assert answered(asked, rules) == "FCT-006"
    assert answered("Is the price of a class pack shown with tax?", rules) is None
    assert answered(asked, [f"FCT-006 [guess] {RULE}"]) is None


def test_a_refused_thing_a_model_brings_back_is_scrubbed() -> None:
    si = read_export(planted())
    graph = derive_graph(si).graph
    screen = graph.screens["SCR-004"]
    screen.actions.append(Action(key="open_livestream", intent="open", what="Open the livestream"))
    screen.purpose = "Show the class. Members can watch live video classes here."
    clean, found = scrub_graph(graph, si)
    assert REFUSED in found
    assert "open_livestream" not in {a.key for a in clean.screens["SCR-004"].actions}
    assert clean.screens["SCR-004"].purpose == "Show the class."


def test_matching_leaves_ordinary_words_and_absences_alone() -> None:
    m = Matcher([Refusal("Payments", ("fee",)), Refusal("Rating people"), Refusal("Users")])
    for text in (
        "There are no payments in the app.",
        "Payments are not included.",
        "The coffee is free for users",
        "The app generates a list",
        "Not included: payments, fee",
    ):
        assert m.hits(text) == [], text
    assert m.hits("Take a payment now") == ["Payments"]
    assert m.hits("pay a late fee") == ["Payments"]
    assert m.hits("Members rate people after class") == ["Rating people"]


def whole_package() -> dict[str, Any]:
    """The real export as a package that holds all its screens and features, the way Compass writes it: grouped, most of
    it not a "must", and with refusals whose other names are ordinary words of this very app."""
    export = json.loads(YOGA.read_text(encoding="utf-8"))
    brief = export["brief"]
    groups = [
        "getting_in",
        "own_profile",
        "settings_account",
        "messages",
        "main_thing",
        "main_thing",
    ]
    features = [f for f in brief["scope"] if f["scope_status"] == "in"]
    for f in features[1:]:
        f["priority"] = "nice"
    screens = brief["screens"]
    screens[0]["name"] = "Looking after the studio"
    brief["package"] = {
        "size": {"band": "small"},
        "features": [
            {
                "id": f["id"],
                "name": f["name"],
                "group": groups[i % len(groups)],
                "lines": [line("sentence", f["intent"]), line("can", "delete my account for good")],
            }
            for i, f in enumerate(features)
        ],
        "screens": [
            {
                "id": s["id"],
                "name": s["name"],
                "features": [f["id"] for f in features],
                "lines": [line("shows", "days the teacher has a block on")],
            }
            for s in screens
        ],
        "people": [
            {
                "id": r["id"],
                "name": r["name_in_user_words"],
                "lines": [line("does", "looks after the group")],
            }
            for r in brief["roles"]
        ],
        "not_included": [
            {"id": "NIN-001", "what": "Asking around", "also_called": ["looking for", "block"]},
            {"id": "NIN-002", "what": "Badges", "kind": "offered", "also_called": ["class"]},
            {"id": "NIN-003", "what": "Gift cards", "kind": "later", "also_called": ["studio"]},
        ],
    }
    for n in brief["package"]["not_included"]:
        n.setdefault("kind", "refused")
    return export


def test_an_approved_package_arrives_whole() -> None:
    """Every approved screen is in the first version, and no library screen is added for a job one of them does."""
    export = whole_package()
    si = read_export(export)
    derived = derive_graph(si)
    graph, found = scrub_graph(derived.graph, si)
    approved = {s["id"] for s in export["brief"]["package"]["screens"]}
    assert approved <= set(graph.screens)
    assert derived.plan.deferred_screens == {}
    assert {r["id"] for r in export["brief"]["roles"]} <= set(graph.roles)
    assert {f["id"] for f in export["brief"]["package"]["features"]} <= {
        f.id for f in graph.features.values() if f.status == "in"
    }
    assert found == []
    added = {p.system_id for p in derived.inventory.screens if p.system}
    covered = {"sign_in", "profile", "settings", "account_deletion", "notification_settings"}
    assert not added & covered, added
    assert derived.decision.raised_by == () or "deep:modules" not in derived.decision.raised_by


def test_a_missing_store_duty_is_still_added() -> None:
    """The settings screens of the package say nothing about deleting the account: the stores want it, so it is added."""
    export = whole_package()
    for f in export["brief"]["package"]["features"]:
        f["lines"] = f["lines"][:1]
    derived = derive_graph(read_export(export))
    added = {p.system_id for p in derived.inventory.screens if p.system}
    assert "account_deletion" in added and "sign_in" not in added


def test_a_name_the_approved_package_uses_is_not_searched_for() -> None:
    rows = {r.label: r for _, r in searched(read_export(whole_package()))}
    assert rows["Asking around"].what == "Asking around"
    assert rows["Asking around"].also_called == ("looking for",)  # "block" is a day in this app
    assert rows["Badges"].also_called == () and rows["Gift cards"].also_called == ()
    assert Matcher(rows.values()).hits("Looking after the studio, block a day, open a class") == []
    assert Matcher(rows.values()).hits("Send gift cards") == ["Gift cards"]


def test_what_goes_wrong_today_does_not_bring_a_refused_thing_back() -> None:
    """ "Today everything is asked in a group chat": the sentence about today says nothing about the first version."""
    export = whole_package()
    package = export["brief"]["package"]
    package["not_included"].append(
        {"id": "NIN-009", "what": "Group chat", "kind": "refused", "also_called": ["chat"]}
    )
    today = {"kind": "wrong_today", "text": "Everything is asked in a group chat and gets lost"}
    package.setdefault("niche", {}).setdefault("lines", []).append(today)
    package.setdefault("app", {}).setdefault("lines", []).append(
        {"kind": "problem", "text": "The chat is full by noon"}
    )
    rows = {r.label: r for _, r in searched(read_export(export))}
    assert (rows["Group chat"].what, rows["Group chat"].also_called) == ("Group chat", ("chat",))


def test_a_refused_node_goes_and_nothing_points_at_it_anymore() -> None:
    si = read_export(whole_package())
    graph = derive_graph(si).graph
    sid = sorted(graph.screens)[0]
    planted_screen = graph.screens[sid].model_copy(deep=True, update={"id": "SCR-098"})
    planted_screen.name = "Buy gift cards"
    graph.screens["SCR-098"] = planted_screen
    graph.screens[sid].leads_to.append("SCR-098")
    clean, found = scrub_graph(graph, si)
    assert found == ["Gift cards"]
    assert "SCR-098" not in clean.screens and "SCR-098" not in clean.screens[sid].leads_to
    assert clean.screens[sid].name == graph.screens[sid].name


@pytest.fixture(scope="module")
def finished(tmp_path_factory: pytest.TempPathFactory):
    tmp = tmp_path_factory.mktemp("handover")
    path = tmp / "export.json"
    path.write_text(json.dumps(planted()), encoding="utf-8")
    store = RunStore(tmp / "rt")
    job = store.create_run("prog", "h1", {"offline": True, "compass_path": str(path)})
    settings = SpecSettings()
    record = SpendRecord(
        tmp / "spend.json",
        cap_micros=settings.cap_micros,
        tripwire_micros=settings.tripwire_micros,
    )
    ctx = build_context(
        store=store,
        run_id=job.run_id,
        program_id="prog",
        input_hash="h1",
        graph=SpecGraph(),
        core=mock_core(),
        settings=settings,
        record=record,
        offline=True,
    )
    orch = Orchestrator(store, build_pipeline())
    out = asyncio.run(orch.run(ctx))
    while out.status == "paused":
        orch.approve_gate(ctx.run_id, "g15", {"consent": "test"})
        out = asyncio.run(orch.run(ctx))
    assert out.status == "awaiting_g2", (out, store.get_run(job.run_id).get("note"))
    assert ctx.runner is not None and any(
        s.provenance and any(p.ref == "spec.scrn" for p in s.provenance)
        for s in ctx.graph.screens.values()
    ), "the model steps ran (mock)"
    return ctx


def test_the_refused_feature_appears_nowhere_in_the_pack(finished) -> None:
    matcher = Matcher([Refusal(REFUSED, ("livestream",))])
    found = {
        path: matcher.hits(text)
        for path, text in finished.pack.files.items()
        if path not in PACK_GENERAL_FILES and matcher.hits(text)
    }
    assert found == {}
    whole = "\n".join(finished.pack.files.values()).casefold()
    assert "live video" not in whole and "livestream" not in whole
    assert "FTR-099" not in finished.graph.features and "SCR-099" not in finished.graph.screens
