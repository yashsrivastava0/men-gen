"""Local checks of a SCRN output (code says no; the runner re-asks once per node, then falls back and flags).

`validate_shape` needs only the call's input and output. The graph-aware checks (every problem `assemble` finds, then
Gate 1: the validators of the touched screens on a COPY of the graph) are built per run by `graph_validators`, because
they read the frozen graph, which a static call spec cannot hold."""

from __future__ import annotations

from mde_spec_agent.calls.base import Validator
from mde_spec_agent.lanes.screens.common import Gate1, LaneRules
from mde_spec_agent.lanes.screens.scrn.build import assemble, screens_patch
from mde_spec_agent.lanes.screens.scrn.schema import ScrnIn, ScrnOut
from mde_spec_core import refused
from mde_spec_core.config import SpecConfig
from mde_spec_core.graph import SpecGraph
from mde_spec_core.handover import screen_texts


def validate_shape(inp: ScrnIn, out: ScrnOut) -> list[str]:
    """Nothing is demanded of the shape here: a screen with no card or no regions gets its baseline card from code (R-code),
    and a record that names a foreign screen is reported by `assemble`."""
    return []


def graph_validators(
    graph: SpecGraph,
    cfg: SpecConfig,
    rules: LaneRules,
    gate1: Gate1,
    never: tuple[str, ...] = (),
    own: tuple[str, ...] = (),
) -> tuple[Validator, ...]:
    def assembled(inp: ScrnIn, out: ScrnOut) -> list[str]:
        return assemble(graph, inp, out, cfg, rules).errors

    def gate_one(inp: ScrnIn, out: ScrnOut) -> list[str]:
        built = assemble(graph, inp, out, cfg, rules)
        if built.errors:
            return []  # already reported word for word
        return gate1.errors(screens_patch(built, graph.meta.source_language), built.screens)

    def nothing_refused(inp: ScrnIn, out: ScrnOut) -> list[str]:
        if not never:
            return []
        built = assemble(graph, inp, out, cfg, rules)
        texts: dict[str, str] = {}
        for s in built.screens.values():
            texts |= screen_texts(s, built.copy)
            texts |= {f"{s.id}.usually.{n}": u.note for n, u in enumerate(s.usually)}
            texts |= {f"{s.id}.could.{n}": f"{c.when}. {c.effect}" for n, c in enumerate(s.could)}
        # the person's own words may hold a refused name: repeating them brings nothing back
        texts = {k: refused.without(t, own) for k, t in texts.items()}
        return [
            f"{h.where}: brings back {h.name!r}, which the person refused; take it out"
            for h in refused.find(texts, never)
        ]

    return (assembled, gate_one, nothing_refused)
