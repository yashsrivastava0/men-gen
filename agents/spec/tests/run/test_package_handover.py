"""The complete package through Spec (SPC-30, SPC-32, D-282), mock mode, the whole pipeline on a real export with a
planted package: a planted rule arrives on its screen's input, a planted refused feature appears nowhere in the pack."""

from __future__ import annotations

import asyncio
import copy
import json
from pathlib import Path

import pytest

from mde_compass_intake import read_export
from mde_spec_agent.compose import build_context
from mde_spec_agent.config import SpecSettings
from mde_spec_agent.derive import derive_graph
from mde_spec_agent.derive.refusals import scrub_graph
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


def line(kind: str, text: str, mark: str = "said", **more: object) -> dict[str, object]:
    return {"kind": kind, "text": text, "mark": mark, **more}


def planted() -> dict[str, object]:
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
