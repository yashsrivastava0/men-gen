"""What Spec tells Verify the person decided: what was refused, the first-version features, the rules of each screen."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.derive.refused import names_of
from mde_spec_agent.lanes.screens.rules import brief_rules, decided_rules
from mde_spec_core.graph import SpecGraph
from mde_spec_core.verify_port import BriefFeature, BriefRule, BriefView


def verify_brief(graph: SpecGraph, spec_input: Any) -> BriefView:
    summary = str(getattr(getattr(spec_input, "idea", None), "summary", ""))
    if spec_input is None:
        return BriefView(summary=summary)
    packaged = spec_input.package is not None
    features = [
        BriefFeature(id=f.id, name=f.name, must=packaged)
        for f in spec_input.in_scope_features()
        if f.scope_status == "in" and f.priority != "later"
    ]
    on: dict[str, list[str]] = {}
    for sid, s in sorted(graph.screens.items()):
        for r in decided_rules(graph, s, spec_input):
            on.setdefault(r.id, []).append(sid)
    rules = [
        BriefRule(id=r.id, text=r.text, figures=list(r.numbers), screens=on.get(r.id, []))
        for r in brief_rules(graph, spec_input)
    ]
    return BriefView(
        summary=summary, refused=list(names_of(spec_input)), features=features, rules=rules
    )
