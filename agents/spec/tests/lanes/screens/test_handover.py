"""The hand-over from the package (SPC-30, SPC-32): decided rules arrive on their screens, refused things nowhere."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

from mde_compass_intake import read_export
from mde_spec_agent.calls.registry import all_steps
from mde_spec_agent.derive import derive_graph
from mde_spec_agent.derive.refused import never_build_lines, sweep
from mde_spec_agent.lanes.screens.rules import Decided, decided_rules, spoken_of
from mde_spec_agent.lanes.screens.scrn import mock as scrn_mock
from mde_spec_agent.run.handover import verify_brief
from mde_spec_agent.run.orchestrator import Orchestrator, Stage, StepDef
from mde_spec_agent.testing import make_test_context
from mde_spec_core.handover import content_words, screen_texts
from mde_spec_core.refused import find

from .conftest import ROOT, Run, go

EXPORT = ROOT / "packages" / "compass-intake" / "tests" / "fixtures" / "package"
RULE = "A loan lasts at most 7 days; the owner can set fewer for a tool"


def export() -> dict[str, Any]:
    return json.loads((EXPORT / "toolshelf-export.json").read_text(encoding="utf-8"))


def planted() -> dict[str, Any]:
    """A refused thing that slipped into the older sections: a feature and a screen."""
    data = export()
    brief = data["brief"]
    feature = copy.deepcopy(brief["scope"][0])
    feature.update(id="FTR-099", name="Deposits", intent="Hold a deposit for a tool")
    brief["scope"].append(feature)
    screen = copy.deepcopy(brief["screens"][0])
    screen.update(id="SCR-099", name="Floor plan", serves=["FTR-099"])
    brief["screens"].append(screen)
    return data


def screens_run(tmp: Path, data: dict[str, Any]) -> Run:
    si = read_export(data)
    derived = derive_graph(si)
    ctx = make_test_context(tmp, derived.graph.model_copy(deep=True))
    ctx.spec_input = si
    ctx.facts = set(derived.facts)
    steps = all_steps()
    pipeline = [Stage((StepDef("screens", steps["screens"]),))]
    return Run(ctx, Orchestrator(ctx.store, pipeline), None, derived.graph, si)


def said(run: Run, sid: str) -> str:
    g = run.graph
    return " ".join(screen_texts(g.screens[sid], g.locale_copy["en"]).values())


def test_a_planted_refused_feature_is_nowhere_in_the_output(tmp_path: Path) -> None:
    run = screens_run(tmp_path, planted())
    go(run)
    names = run.spec_input.refused_names()
    g = run.graph
    assert "FTR-099" not in g.features and "SCR-099" not in g.screens
    everything = {f"f.{i}": f"{f.name}. {f.intent}" for i, f in g.features.items()}
    everything |= {f"o.{i}": o.name for i, o in g.operations.items()}
    for s in g.screens.values():
        if not s.system:
            everything |= screen_texts(s, g.locale_copy["en"])
    assert find(everything, names) == []
    assert any("Payment and deposit" in line for line in never_build_lines(run.spec_input))


def test_a_decided_rule_reaches_the_prompt_and_its_screen(tmp_path: Path) -> None:
    run = screens_run(tmp_path, export())
    screen = run.baseline.screens["SCR-006"]
    lines = [r.line() for r in decided_rules(run.baseline, screen, run.spec_input)]
    assert any(x.startswith(f"R04 [guess] {RULE} (figures: 7)") for x in lines)
    go(run)
    for sid in ("SCR-006", "SCR-008", "SCR-009"):
        assert RULE in said(run, sid)
    assert not [f for f in run.ctx.flags if f["kind"] == "needs_decision" and "R04" in f["why"]]
    brief = verify_brief(run.graph, run.spec_input)
    assert next(r for r in brief.rules if r.id == "R04").screens == [
        "SCR-006",
        "SCR-008",
        "SCR-009",
    ]


def test_a_writer_that_forgets_a_rule_is_asked_once_and_code_adds_it(
    tmp_path: Path, monkeypatch: Any
) -> None:
    asked: list[list[str]] = []
    real = scrn_mock.handle

    def handle(inp: Any) -> Any:
        asked.append(list(inp.reask))
        out = real(inp)
        out.acceptance = [a for a in out.acceptance if a.then != RULE]
        return out

    monkeypatch.setattr(scrn_mock, "handle", handle)
    run = screens_run(tmp_path, export())
    go(run)
    repairs = [r for r in asked if any("R04" in e for e in r)]
    assert repairs  # the one repair named the rule
    assert RULE in said(run, "SCR-006")  # code wrote it, word for word
    issues = [f for f in run.ctx.flags if f["kind"] == "needs_decision" and "R04" in f["why"]]
    assert {f["node"] for f in issues} >= {"SCR-006", "SCR-008", "SCR-009"}
    assert not run.graph.screens["SCR-006"].degraded


def test_a_card_that_brings_a_refused_thing_back_is_refused(
    tmp_path: Path, monkeypatch: Any
) -> None:
    real = scrn_mock.handle

    def handle(inp: Any) -> Any:
        out = real(inp)
        if not inp.reask:
            out.cards = [c.model_copy(update={"purpose": "Pay the rent here."}) for c in out.cards]
        return out

    monkeypatch.setattr(scrn_mock, "handle", handle)
    run = screens_run(tmp_path, export())
    go(run)
    assert not [s for s in run.graph.screens.values() if "rent" in s.purpose.split()]


def test_the_sweep_takes_out_what_still_got_in(tmp_path: Path) -> None:
    run = screens_run(tmp_path, export())
    go(run)
    g = run.graph
    screen = g.screens["SCR-006"]
    screen.purpose = "See the tool and pay its deposit."
    screen.confirm.append("The floor plan opens here")
    found = sweep(g, run.spec_input.refused_names())
    assert {f["node"] for f in found} == {"SCR-006.purpose", "SCR-006.confirm"}
    assert screen.purpose == screen.name and "floor plan" not in " ".join(screen.confirm)


FREE = "Everything in this tool app is free, and nobody is ever asked for money."


def test_a_rule_without_a_figure_reaches_its_screens_too(tmp_path: Path) -> None:
    """A whole package showed it: 13 of its 34 rules had no figure, and none of them was in the pack."""
    raw = export()
    rules = raw["brief"]["package"]["rules"]
    rule = {**rules[0], "id": "R90", "text": FREE, "figures": [], "screens": ["S06", "S08"]}
    rules.append(rule)
    run = screens_run(tmp_path, raw)
    screen = run.graph.screens["SCR-008"]
    screen.system = (
        True  # a standard screen gets its rules as well when the package has a sheet for it
    )
    assert "R90" in {r.id for r in decided_rules(run.graph, screen, run.spec_input)}
    screen.system = False
    go(run)
    for sid in ("SCR-006", "SCR-008"):
        assert said(run, sid).count(FREE) == 1
    assert not [f for f in run.ctx.flags if "R90" in str(f.get("why"))]


def test_the_same_in_other_words_is_not_written_twice() -> None:
    rule = Decided("R90", FREE, "said", (), content_words(FREE))
    assert spoken_of(
        rule, ["The tool app is free: nobody is asked for money, ever, for everything"]
    )
    assert not spoken_of(rule, ["The tool app", "Free places", "Nobody is asked", "for money"])
