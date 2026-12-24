"""What the person refused, or put off to later, is not built (SPC-32).

Two places, both pure code. ``clean_input`` takes it out of the input before anything is derived from it. ``scrub_graph``
takes it out of the graph before the pack is assembled, so a model that brings it back (a feature, a story, an action on
a card, a label) changes nothing. Refused, offered-but-not-picked and impossible things disappear everywhere; "later"
things keep their line in the feature ledger and lose everything that would build them.
"""

from __future__ import annotations

import re
from typing import Any

from mde_compass_intake import SpecInput
from mde_spec_core.graph import SpecGraph
from mde_spec_core.refused import Matcher, Refusal

_ID = re.compile(r"^[A-Z]{2,4}-[A-Z0-9]+")
# fields that name or cite, never say what the app does
_SKIP = frozenset({"provenance", "id", "aliases", "input_hash", "ref", "quote_id"})
# a node is dropped whole when one of these names a refused thing
_NAMING = ("name", "subject", "title", "want", "statement", "what")
_DROP = object()


def matchers(spec_input: SpecInput | None) -> tuple[Matcher, Matcher]:
    """(never in the app, not now)."""
    refused = getattr(spec_input, "refused", ()) or ()

    def build(later: bool) -> Matcher:
        return Matcher(
            Refusal(x.what, x.also_called) for x in refused if (x.kind == "later") is later
        )

    return build(False), build(True)


def clean_input(spec_input: SpecInput) -> SpecInput:
    """The input without the refused things; a feature put off to later gets the scope status ``later``."""
    never, later = matchers(spec_input)
    if not (never or later):
        return spec_input
    both = Matcher(Refusal(x.what, x.also_called) for x in spec_input.refused)

    def says(m: Matcher, *texts: str) -> bool:
        return any(m.hits(t) for t in texts)

    features = tuple(
        f.model_copy(update={"scope_status": "later"}) if says(later, f.name) else f
        for f in spec_input.features
        if not says(never, f.name, f.intent)
    )
    gone = {f.id for f in spec_input.features} - {f.id for f in features}
    st = spec_input.structure
    screens = tuple(s for s in st.screens if not says(both, s.name, s.purpose))
    lost = {s.id for s in st.screens} - {s.id for s in screens}
    screens = tuple(
        s.model_copy(update={"serves": tuple(x for x in s.serves if x not in gone)})
        for s in screens
    )
    flows = tuple(
        fl.model_copy(
            update={
                "steps": tuple(
                    x for x in fl.steps if x.screen not in lost and not says(both, x.action)
                ),
                "features": tuple(x for x in fl.features if x not in gone),
            }
        )
        for fl in st.flows
        if not says(both, fl.name, fl.goal)
    )
    structure = st.model_copy(
        update={
            "screens": screens,
            "flows": flows,
            "entities": tuple(e for e in st.entities if not says(both, e.name)),
        }
    )

    def facts(rows):
        return tuple(f for f in rows if not says(never, f.statement))

    return spec_input.model_copy(
        update={
            "features": features,
            "structure": structure,
            "modules": tuple(
                m.model_copy(update={"features": tuple(x for x in m.features if x not in gone)})
                for m in spec_input.modules
            ),
            "integrations": tuple(
                i for i in spec_input.integrations if not says(both, i.name, i.notes)
            ),
            "domain_facts": facts(spec_input.domain_facts),
            "rules_and_numbers": facts(spec_input.rules_and_numbers),
        }
    )


def _strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [] if _ID.match(value) else [value]
    if isinstance(value, dict):
        return [s for k, v in value.items() if k not in _SKIP for s in _strings(v)]
    if isinstance(value, list):
        return [s for v in value for s in _strings(v)]
    return []


def _clean(value: Any, m: Matcher) -> Any:
    if isinstance(value, str):
        return value if _ID.match(value) else m.keep_sentences(value)
    if isinstance(value, list):
        out = []
        for item in value:
            # an action, a region, a scenario, a label: the whole record goes when any of its words brings it back
            if any(m.hits(s.replace("_", " ")) for s in _strings(item)):
                continue
            out.append(_clean(item, m))
        return out
    if isinstance(value, dict):
        out_d: dict[str, Any] = {}
        for k, v in value.items():
            if k in _SKIP:
                out_d[k] = v
            elif isinstance(v, str) and m.hits(k.replace("_", " ")):
                continue  # a copy key such as "SCR-001.pay" goes with its text
            else:
                out_d[k] = _clean(v, m)
        return out_d
    return value


def _without_refs(value: Any, gone: set[str]) -> Any:
    """Nothing may point at a node that was removed."""
    if isinstance(value, list):
        out = []
        for item in value:
            if isinstance(item, str) and item.split(".")[0] in gone:
                continue
            if isinstance(item, dict) and any(
                isinstance(item.get(k), str) and item[k].split(".")[0] in gone
                for k in ("target", "screen", "screen_id", "to")
            ):
                continue
            out.append(_without_refs(item, gone))
        return out
    if isinstance(value, dict):
        return {
            k: (None if isinstance(v, str) and v in gone and k != "id" else _without_refs(v, gone))
            for k, v in value.items()
            if k not in gone
        }
    return value


def scrub_graph(graph: SpecGraph, spec_input: SpecInput | None) -> tuple[SpecGraph, list[str]]:
    """The graph without what is not built, and the names of the refused things that had come back."""
    never, later = matchers(spec_input)
    if not (never or later):
        return graph, []
    both = Matcher(Refusal(x.what, x.also_called) for x in getattr(spec_input, "refused", ()))
    before = graph.model_dump(mode="json")
    data: dict[str, Any] = {}
    gone: set[str] = set()
    found: list[str] = []
    for table, value in before.items():
        m = never if table == "features" else both
        if not m:
            data[table] = value
            continue
        if isinstance(value, dict) and all(
            isinstance(v, dict) and "id" in v for v in value.values()
        ):
            kept = {}
            for nid, node in value.items():
                names = [str(node.get(k, "")) for k in _NAMING]
                if any(m.hits(n) for n in names):
                    gone.add(nid)
                    found += [h for n in names for h in m.hits(n)]
                else:
                    kept[nid] = _clean(node, m)
            data[table] = kept
        else:
            data[table] = _clean(value, m)
    if data == before and not gone:
        return graph, []
    data = _without_refs(data, gone)
    if not found:
        found = sorted({h for s in _strings(before) for h in both.hits(s)})
    return SpecGraph.model_validate(data), sorted(set(found))
