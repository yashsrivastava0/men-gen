"""What the person refused, or put off to later, is not built (SPC-32).

Two places, both pure code. ``clean_input`` takes it out of the input before anything is derived from it. ``scrub_graph``
takes it out of the graph before the pack is assembled, so a model that brings it back (a feature, a story, an action on
a card, a label) changes nothing. Refused, offered-but-not-picked and impossible things disappear everywhere; "later"
things keep their line in the feature ledger and lose everything that would build them.

What the person approved always wins: a feature, screen, thing or path that stands in the complete package is never taken
out, and a name that the approved package itself uses for something else is not searched for.
"""

from __future__ import annotations

import re
from typing import Any

from mde_compass_intake import SpecInput
from mde_spec_core.graph import SpecGraph
from mde_spec_core.refused import Matcher, Refusal, unambiguous

_ID = re.compile(r"^[A-Z]{2,4}-[A-Z0-9]+")
# fields that name or cite, never say what the app does
_SKIP = frozenset({"provenance", "id", "aliases", "input_hash", "ref", "quote_id"})
# lines about the world of today: what goes wrong there is often the very thing that is refused in the app
_TODAY = frozenset({"problem", "situation", "wrong_today"})
# a node is dropped whole when one of these names a refused thing
_NAMING = ("name", "subject", "title", "want", "statement", "what")
_DROP = object()


# nodes that may go whole; a role, an app or a module holds others together and only loses the sentences
_GOES_WHOLE = frozenset(
    [
        "features",
        "screens",
        "entities",
        "operations",
        "rules",
        "integrations",
        "stories",
        "flows",
        "behaviors",
        "assets",
        "hero",
    ]
)


def approved_texts(spec_input: SpecInput | None) -> list[str]:
    """Everything the approved package says about the first version, except the lines that say what is not part of it
    and those about how people manage today."""
    p = getattr(spec_input, "package", None)
    if p is None:
        return []
    out = [x.text for x in (*p.app_lines, *p.niche, *p.offline) if x.kind not in _TODAY]
    for card in (*p.people, *p.features, *p.screens, *p.paths):
        out.append(card.name)
        out += [y for x in card.lines if x.kind != "not_part" for y in (x.text, x.case)]
    # how the pack itself speaks of the way to a screen
    out += [f"{way} {s.name}" for s in p.screens for way in ("open", "go to", "reach")]
    out += [action for path in p.paths for _, action in path.steps]
    out += [r.text for r in p.rules]
    out += [y for x in p.messages for y in (x.text, x.when, x.switch)]
    for thing in p.things:
        out += [thing.name, *thing.details]
        out += [y for x in thing.states for y in (x.name, x.how, x.others)]
    return out


def approved_ids(spec_input: SpecInput | None) -> frozenset[str]:
    p = getattr(spec_input, "package", None)
    if p is None:
        return frozenset()
    return frozenset(x.id for x in (*p.features, *p.screens, *p.things, *p.paths))


def searched(spec_input: SpecInput | None) -> list[tuple[str, Refusal]]:
    """``(kind, refusal)`` of everything not built, with the names that are safe to search for in this app. Of what was
    only put off or not picked, a single word as another name is too little: nobody refused it."""
    refused = getattr(spec_input, "refused", ()) or ()
    named = [
        Refusal(
            x.what,
            tuple(n for n in x.also_called if x.kind == "refused" or len(n.split()) > 1),
        )
        for x in refused
    ]
    kinds = [x.kind for x in refused]
    return list(zip(kinds, unambiguous(named, approved_texts(spec_input)), strict=True))


def matchers(spec_input: SpecInput | None) -> tuple[Matcher, Matcher, Matcher]:
    """(never in the app, not now, both)."""
    rows = searched(spec_input)
    return (
        Matcher(r for kind, r in rows if kind != "later"),
        Matcher(r for kind, r in rows if kind == "later"),
        Matcher(r for _, r in rows),
    )


def clean_input(spec_input: SpecInput) -> SpecInput:
    """The input without the refused things; a feature put off to later gets the scope status ``later``."""
    never, later, both = matchers(spec_input)
    if not both:
        return spec_input
    yes = approved_ids(spec_input)

    def says(m: Matcher, nid: str, *texts: str) -> bool:
        return nid not in yes and any(m.hits(t) for t in texts)

    features = tuple(
        f.model_copy(update={"scope_status": "later"}) if says(later, f.id, f.name) else f
        for f in spec_input.features
        if not says(never, f.id, f.name, f.intent)
    )
    gone = {f.id for f in spec_input.features} - {f.id for f in features}
    st = spec_input.structure
    screens = tuple(s for s in st.screens if not says(both, s.id, s.name, s.purpose))
    lost = {s.id for s in st.screens} - {s.id for s in screens}
    screens = tuple(
        s.model_copy(update={"serves": tuple(x for x in s.serves if x not in gone)})
        for s in screens
    )
    flows = tuple(
        fl.model_copy(
            update={
                "steps": tuple(
                    x for x in fl.steps if x.screen not in lost and not says(both, fl.id, x.action)
                ),
                "features": tuple(x for x in fl.features if x not in gone),
            }
        )
        for fl in st.flows
        if not says(both, fl.id, fl.name, fl.goal)
    )
    structure = st.model_copy(
        update={
            "screens": screens,
            "flows": flows,
            "entities": tuple(e for e in st.entities if not says(both, e.id, e.name)),
        }
    )

    def facts(rows):
        return tuple(f for f in rows if not says(never, "", f.statement))

    return spec_input.model_copy(
        update={
            "features": features,
            "structure": structure,
            "modules": tuple(
                m.model_copy(update={"features": tuple(x for x in m.features if x not in gone)})
                for m in spec_input.modules
            ),
            "integrations": tuple(
                i for i in spec_input.integrations if not says(both, "", i.name, i.notes)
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
                for k in ("target", "screen", "screen_id", "to", "role_id")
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
    never, _, both = matchers(spec_input)
    if not both:
        return graph, []
    yes = approved_ids(spec_input)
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
                if table in _GOES_WHOLE and nid not in yes and any(m.hits(n) for n in names):
                    gone.add(nid)
                    found += [h for n in names for h in m.hits(n)]
                    continue
                kept[nid] = _clean(node, m)
                if "name" in node:  # what stays keeps its name
                    kept[nid]["name"] = node["name"]
            data[table] = kept
        else:
            data[table] = _clean(value, m)
    if data == before and not gone:
        return graph, []
    data = _without_refs(data, gone)
    if not found:
        found = [
            h
            for table, value in before.items()
            for s in _strings(value)
            for h in (never if table == "features" else both).hits(s)
        ]
    return SpecGraph.model_validate(data), sorted(set(found))
