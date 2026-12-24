"""VER-06: Verify finds a refused thing that is back and a decided thing that is lost."""

from __future__ import annotations

from mde_spec_core.graph import SpecGraph
from mde_spec_core.verify_port import BriefFeature, BriefRule, BriefView
from mde_verify_agent import checks


def live(graph: SpecGraph):
    return next(s for s in graph.screens.values() if s.status == "in" and not s.system)


def codes(found) -> set[str]:
    return {d.code for d in found}


def test_a_refused_thing_put_into_a_screen_by_hand_is_found(big_graph: SpecGraph) -> None:
    assert checks.refused_defects(big_graph, ["zeppelin ride"]) == []
    g = big_graph.model_copy(deep=True)
    s = live(g)
    s.purpose = "Book zeppelin rides."
    found = checks.refused_defects(g, ["zeppelin ride"])
    assert [(d.node, d.severity, d.cls) for d in found] == [(s.id, "blocker", "B")]
    s.purpose = "There are no zeppelin rides."
    assert checks.refused_defects(g, ["zeppelin ride"]) == []


def test_it_is_found_in_a_screen_file_of_the_pack_too(big_graph: SpecGraph) -> None:
    sid = live(big_graph).id
    files = {f"screens/{sid}.md": "- shows the zeppelin ride price"}
    found = checks.refused_defects(big_graph, ["zeppelin ride"], files)
    assert [d.node for d in found] == [sid]


def test_a_feature_without_a_screen_and_a_rule_missing_from_its_screen(
    big_graph: SpecGraph,
) -> None:
    s = live(big_graph)
    brief = BriefView(
        features=[BriefFeature(id="FTR-999", name="Lost thing")],
        rules=[
            BriefRule(id="R01", text="A loan lasts 4711 days", figures=["4711"], screens=[s.id])
        ],
    )
    found = checks.lost_defects(big_graph, brief)
    assert codes(found) == {"S-LOST-FEATURE", "S-LOST-RULE"}
    assert all(d.severity == "blocker" for d in found)
    g = big_graph.model_copy(deep=True)
    g.screens[s.id].purpose = "The loan lasts 4711 days."
    assert codes(checks.lost_defects(g, brief)) == {"S-LOST-FEATURE"}
    gone = BriefView(rules=[BriefRule(id="R02", text="Only 3 loans", figures=["3"])])
    assert [d.severity for d in checks.lost_defects(big_graph, gone)] == ["warning"]
