"""Refused things are never built (SPC-32): what goes into Spec is stripped of them, the prompts name them, and the
finished graph is swept once more.

The list is ``SpecInput.refusals()`` (the package's "not included" and the Brief's declined items). "Later" is named to
the model as not built now, and is not searched for.
"""

from __future__ import annotations

from typing import Any

from mde_compass_intake import ResearchView, SpecInput
from mde_spec_core import refused
from mde_spec_core.graph import Screen, SpecGraph

NEVER_HEAD = "NEVER BUILD (the person said no; do not bring it back under any name):"
LATER_HEAD = "NOT IN THIS VERSION (room may be left, nothing is built):"


def names_of(spec_input: Any) -> tuple[str, ...]:
    return spec_input.refused_names() if spec_input is not None else ()


def never_build_lines(spec_input: Any) -> list[str]:
    """Lines for a prompt's data block; empty when nothing was left out."""
    if spec_input is None:
        return []
    out: list[str] = []
    for head, wanted in ((NEVER_HEAD, True), (LATER_HEAD, False)):
        items = [r for r in spec_input.refusals() if r.never is wanted]
        if not items:
            continue
        out.append(head)
        for r in items:
            also = f" (also called: {', '.join(r.also_called)})" if r.also_called else ""
            out.append(f"- {r.what}{also}")
    return out


def strip_input(spec_input: SpecInput) -> SpecInput:
    """The input without any feature, screen, journey, thing, module or service whose NAME is a refused one."""
    names = spec_input.refused_names()
    if not names:
        return spec_input

    def keep(rows: tuple[Any, ...]) -> tuple[Any, ...]:
        return tuple(r for r in rows if refused.first_mentioned(r.name, names) is None)

    st = spec_input.structure
    return spec_input.model_copy(
        update={
            "features": keep(spec_input.features),
            "modules": keep(spec_input.modules),
            "integrations": keep(spec_input.integrations),
            "structure": st.model_copy(
                update={
                    "screens": keep(st.screens),
                    "flows": keep(st.flows),
                    "entities": keep(st.entities),
                }
            ),
        }
    )


def strip_research(spec_input: SpecInput, research: ResearchView | None) -> ResearchView | None:
    """Research's finds without the ones about a refused thing, so none can offer it again."""
    names = spec_input.refused_names()
    if research is None or not names:
        return research
    items = tuple(i for i in research.items if refused.first_mentioned(i.label, names) is None)
    norms = tuple(
        n for n in research.norms if refused.first_mentioned(n.label or n.key, names) is None
    )
    return research.model_copy(update={"items": items, "norms": norms})


# ---------------------------------------------------------------- the finished graph


def sweep(graph: SpecGraph, names: tuple[str, ...]) -> list[dict[str, str]]:
    """Take what brings a refused thing back out of the graph, and say what was taken out (``node``, ``why``).

    Only words written for this app are looked at: the library's states and the screens every store requires stay."""
    if not names:
        return []
    found: list[dict[str, str]] = []

    def hit(node: str, *texts: str) -> bool:
        for text in texts:
            name = refused.first_mentioned(text, names)
            if name is not None:
                found.append({"node": node, "why": f"brings back the refused {name!r}: taken out"})
                return True
        return False

    gone_stories = {
        i
        for i, t in graph.stories.items()
        if hit(i, t.want, t.so_that, *[a.then for a in t.acceptance])
    }
    for i in gone_stories:
        del graph.stories[i]
    for fid, f in graph.features.items():
        if f.status != "out" and hit(fid, f.name, f.intent):
            f.status = "out"
    for oid, op in graph.operations.items():
        if op.status != "out" and hit(oid, op.name, op.path):
            op.status = "out"
    for flow in graph.flows.values():
        if flow.status != "out" and hit(flow.id, flow.name, *[st.goal for st in flow.stages]):
            flow.status = "out"
    for bid in [i for i, b in graph.behaviors.items() if hit(i, b.text)]:
        del graph.behaviors[bid]
    for s in graph.screens.values():
        if s.system or s.status == "out":
            continue
        if hit(s.id, s.name):
            s.status = "out"
            continue
        _sweep_screen(graph, s, hit)
        s.stories = [x for x in s.stories if x not in gone_stories]
    return found


def _sweep_screen(graph: SpecGraph, s: Screen, hit: Any) -> None:
    copy = graph.locale_copy.get(graph.meta.source_language, {})

    def words(key: str) -> list[str]:
        return [copy[k] for k in s.copy_keys if k in copy and k.endswith(f".{key}")]

    if hit(f"{s.id}.purpose", s.purpose):
        s.purpose = s.name
    if hit(f"{s.id}.accessibility", s.accessibility):
        s.accessibility = ""
    s.regions = [r for r in s.regions if not hit(f"{s.id}.{r.key}", r.what, *words(r.key))]
    s.actions = [
        a
        for a in s.actions
        if not hit(f"{s.id}.{a.key}", a.what, a.precondition, a.key, *words(a.key))
    ]
    s.acceptance = [
        a for a in s.acceptance if not hit(f"{s.id}.acceptance", a.given, a.when, a.then)
    ]
    s.usually = [u for u in s.usually if not hit(f"{s.id}.usually", u.note)]
    s.could = [c for c in s.could if not hit(f"{s.id}.could", c.when, c.effect)]
    s.confirm = [c for c in s.confirm if not hit(f"{s.id}.confirm", c)]
    for key in list(s.copy_keys):
        if key in copy and hit(f"{s.id}.copy", copy[key]):
            # the key stays (a screen needs its words): only the words go back to the plain screen name
            for table in graph.locale_copy.values():
                if key in table:
                    table[key] = s.name
