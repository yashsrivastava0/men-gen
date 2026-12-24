"""Refused things are never built (SPC-32): what goes into Spec is stripped of them, the prompts name them, and the
finished graph is swept once more.

The list is ``SpecInput.refusals()`` (the package's "not included" and the Brief's declined items). "Later" is named to
the model as not built now, and is not searched for; an option that was only not picked is just not a feature.

A refusal takes the refused thing itself, not its neighbours. What the person said or chose stands: a word inside its
name never removes it, and a refused word that is also a word of a chosen feature proves nothing anywhere else (the same
rule as in Compass's package checks). Where a word cannot settle it, the place is listed for the person, not removed.
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from typing import Any

from mde_compass_intake import ResearchView, SpecInput
from mde_compass_intake.package import HUNTED_KINDS, PackageView, PLine
from mde_spec_core import refused
from mde_spec_core.graph import Screen, SpecGraph, Story

NEVER_HEAD = "NEVER BUILD (the person said no; do not bring it back under any name):"
NOT_PICKED_HEAD = "NOT A FEATURE (offered and not picked; do not add it):"
LATER_HEAD = "NOT IN THIS VERSION (room may be left, nothing is built):"
CHOSEN_MARKS = frozenset({"said", "usual"})  # "usual" on a feature: it stayed ticked on the card
STRIPPED = "refused_stripped:"  # the cleaning flag of a record that ``strip_input`` left out


# ---------------------------------------------------------------- what was refused, and what the person chose


@dataclass(frozen=True)
class Refused:
    names: tuple[str, ...] = ()  # looked for everywhere
    shared: tuple[tuple[str, str], ...] = ()  # (a refused name, the chosen name that holds it)
    unpicked: tuple[str, ...] = ()  # just not features: only a feature of exactly this name goes
    chosen: frozenset[str] = frozenset()  # ids of what rests on what the person said or chose
    own: tuple[str, ...] = ()  # the person's own names and sentences that hold a refused name

    def gone(self, name: str, id_: str, *, feature: bool = False) -> bool:
        """Whether a record of this name is a refused thing."""
        if feature and any(refused.same_name(name, n) for n in self.unpicked):
            return id_ not in self.chosen
        if id_ in self.chosen:
            return any(refused.same_name(name, n) for n in self.names)
        return refused.first_mentioned(name, self.names) is not None or any(
            refused.same_name(name, n) for n, _ in self.shared
        )


def _said_lines(record: Any) -> Iterator[str]:
    for value in dict(record).values():
        for line in value if isinstance(value, tuple) else (value,):
            if isinstance(line, PLine) and line.mark == "said":
                yield line.text


def _own_sentences(spec_input: SpecInput, package: PackageView | None) -> Iterator[str]:
    yield from (f.statement for f in spec_input.domain_facts if f.trust.verified_quote)
    yield from (f.statement for f in spec_input.rules_and_numbers if f.trust.verified_quote)
    if package is None:
        return
    yield from (r.text for r in package.rules if r.mark == "said")
    yield from (c.decided for c in package.please_check if c.answered)
    for record in (*package.features, *package.screens, *package.things, *package.paths):
        yield from _said_lines(record)


def read_refused(spec_input: SpecInput | None) -> Refused:
    if spec_input is None:
        return Refused()
    entries = spec_input.refusals()
    hunted = [r for r in entries if r.kind in HUNTED_KINDS]
    unpicked = tuple(n for r in entries if r.kind == "not_picked" for n in r.names())
    if not hunted:
        return Refused(unpicked=unpicked)
    heads = tuple(dict.fromkeys(r.what for r in hunted if r.what.strip()))
    package = spec_input.package

    def itself(name: str) -> bool:
        return any(refused.same_name(name, h) for h in heads)

    # what the person chose: features first, since a screen rests on the features it serves
    features: dict[str, str] = {}
    for f in spec_input.features:
        record = package.feature_of(f.id) if package else None
        picked = f.user_evidenced or (record is not None and record.mark in CHOSEN_MARKS)
        if picked and f.scope_status != "out" and not itself(f.name):
            features[f.id] = f.name
    said: dict[str, str] = {}
    rests: dict[str, str] = {}
    st = spec_input.structure
    paths = {p.name: p.mark for p in package.paths} if package else {}
    things = {t.ref or t.id: t.mark for t in package.things} if package else {}
    for s in st.screens:
        sheet = package.sheet_of(s.id) if package else None
        mark = sheet.mark if sheet else "said" if not package and s.origin == "user" else ""
        if mark == "said":
            said[s.id] = s.name
        elif mark == "usual" and features.keys() & set(s.serves):
            rests[s.id] = s.name
    for w in st.flows:
        if paths.get(w.name) == "said" or (package is None and w.origin == "user"):
            said[w.id] = w.name
        elif features.keys() & set(w.features):
            rests[w.id] = w.name
    for e in st.entities:
        if things.get(e.id) == "said" or (package is None and e.origin == "user"):
            said[e.id] = e.name
    for m in spec_input.modules:
        if features.keys() & set(m.features):
            rests[m.id] = m.name
    for i in spec_input.integrations:
        if i.trust.verified_quote:
            said[i.name] = i.name
    said = {k: v for k, v in said.items() if not itself(v)}

    names: list[str] = []
    shared: list[tuple[str, str]] = []
    for name in dict.fromkeys(n for r in hunted for n in r.names()):
        holder = next((c for c in features.values() if refused.mentions(c, name)), None)
        if holder is None:
            holder = next((c for c in said.values() if refused.mentions(c, name)), None)
        if holder is None:
            names.append(name)
        else:
            shared.append((name, holder))
    rests = {k: v for k, v in rests.items() if not any(refused.same_name(v, n) for n in names)}
    own = [*rests.values(), *_own_sentences(spec_input, package)]
    return Refused(
        names=tuple(names),
        shared=tuple(shared),
        unpicked=unpicked,
        chosen=frozenset((*features, *said, *rests)),
        own=tuple(dict.fromkeys(t for t in own if refused.first_mentioned(t, names) is not None)),
    )


def names_of(spec_input: SpecInput | None) -> tuple[str, ...]:
    """The names to look for in what is written: neither unpicked options nor words of a chosen name."""
    return read_refused(spec_input).names


def own_words(spec_input: SpecInput | None) -> tuple[str, ...]:
    """Phrases of the person that hold a refused name: a writer that repeats them brings nothing back."""
    return read_refused(spec_input).own


def never_build_lines(spec_input: Any) -> list[str]:
    """Lines for a prompt's data block; empty when nothing was left out."""
    if spec_input is None:
        return []
    out: list[str] = []
    heads = dict.fromkeys(HUNTED_KINDS, NEVER_HEAD) | {
        "not_picked": NOT_PICKED_HEAD,
        "later": LATER_HEAD,
    }
    for head in (NEVER_HEAD, NOT_PICKED_HEAD, LATER_HEAD):
        items = [r for r in spec_input.refusals() if heads[r.kind] == head]
        if not items:
            continue
        out.append(head)
        for r in items:
            also = f" (also called: {', '.join(r.also_called)})" if r.also_called else ""
            out.append(f"- {r.what}{also}")
    return out


# ---------------------------------------------------------------- what goes in


def strip_input(spec_input: SpecInput) -> SpecInput:
    """The input without any feature, screen, journey, thing, module or service that IS a refused one.

    What is left out is named in ``cleaning_flags`` (``refused_stripped:<id>:<name>``), and ``sweep`` lists it."""
    r = read_refused(spec_input)
    if not (r.names or r.shared or r.unpicked):
        return spec_input
    flags = list(spec_input.cleaning_flags)

    def keep(rows: tuple[Any, ...], *, feature: bool = False) -> tuple[Any, ...]:
        out: list[Any] = []
        for row in rows:
            id_ = getattr(row, "id", row.name)
            if not r.gone(row.name, id_, feature=feature):
                out.append(row)
            elif getattr(row, "scope_status", "in") == "in":  # the rest was out already
                flags.append(f"{STRIPPED}{id_}:{row.name}")
        return tuple(out)

    st = spec_input.structure
    return spec_input.model_copy(
        update={
            "features": keep(spec_input.features, feature=True),
            "modules": keep(spec_input.modules),
            "integrations": keep(spec_input.integrations),
            "structure": st.model_copy(
                update={
                    "screens": keep(st.screens),
                    "flows": keep(st.flows),
                    "entities": keep(st.entities),
                }
            ),
            "cleaning_flags": tuple(dict.fromkeys(flags)),
        }
    )


def strip_research(spec_input: SpecInput, research: ResearchView | None) -> ResearchView | None:
    """Research's finds without the ones about a refused thing, so none can offer it again."""
    r = read_refused(spec_input)
    if research is None or not (r.names or r.unpicked):
        return research

    def fine(label: str) -> bool:
        return refused.first_mentioned(label, r.names) is None and not any(
            refused.same_name(label, n) for n in r.unpicked
        )

    items = tuple(i for i in research.items if fine(i.label))
    norms = tuple(n for n in research.norms if fine(n.label or n.key))
    return research.model_copy(update={"items": items, "norms": norms})


# ---------------------------------------------------------------- the finished graph


class _Sweeper:
    """Looks at texts and writes down what was found: taken out, or kept for the person to look at."""

    def __init__(self, names: tuple[str, ...], r: Refused) -> None:
        self.names, self.r = names, r
        self.found: list[dict[str, str]] = []
        self.kept: set[tuple[str, str]] = set()

    def _name_in(self, text: str) -> str | None:
        return refused.first_mentioned(text, self.names)

    def look(self, node: str, name: str, why: str) -> None:
        if (node, name) not in self.kept:
            self.kept.add((node, name))
            self.found.append({"node": node, "why": why, "kind": "needs_decision"})

    def out(self, node: str, name: str) -> None:
        self.found.append({"node": node, "why": f"brings back the refused {name!r}: taken out"})

    def hit(self, node: str, *texts: str) -> bool:
        """True when a text brings a refused thing back and may go. The person's own words may not."""
        for text in texts:
            name = self._name_in(text)
            if name is None:
                continue
            certain = self._name_in(refused.without(text, self.r.own))
            if certain is not None:
                self.out(node, certain)
                return True
            self.look(
                node, name, f"has the refused {name!r} in words the person said or chose: kept"
            )
        return False

    def gone(self, node: str, name: str, chosen: bool, *, feature: bool = False) -> bool:
        """Whether a thing with a name of its own is the refused thing. A chosen one is kept and listed."""
        if chosen:
            hit = self._name_in(name)
            if hit is None:
                return False
            if not refused.same_name(name, hit):
                self.look(
                    f"{node}.name", hit, f"{name!r} was chosen and names the refused {hit!r}: kept"
                )
                return False
            self.out(node, hit)
            return True
        if self.hit(node, name):
            return True
        whole = [n for n, _ in self.r.shared] + (list(self.r.unpicked) if feature else [])
        same = next((n for n in whole if refused.same_name(name, n)), None)
        if same is not None:
            self.out(node, same)
        return same is not None


def sweep(
    graph: SpecGraph, names: tuple[str, ...], spec_input: SpecInput | None = None
) -> list[dict[str, str]]:
    """Take what brings a refused thing back out of the graph, and say what was taken out (``node``, ``why``).

    A row with ``kind: needs_decision`` was not taken out: the word stands in something the person said or chose, so only
    the person can tell. With ``spec_input`` the rows also name what ``strip_input`` left out and the refused words that
    could not be looked for. Only words written for this app are looked at: the library's states and the screens every
    store requires stay."""
    r = read_refused(spec_input)
    sw = _Sweeper(names, r)
    for flag in spec_input.cleaning_flags if spec_input else ():
        if flag.startswith(STRIPPED):
            node, _, name = flag.removeprefix(STRIPPED).partition(":")
            why = f"{name!r} is something that was left out: it was not taken over from the Brief"
            sw.found.append({"node": node, "why": why})
    for name, holder in r.shared:
        node = next((i for i, f in graph.features.items() if f.name == holder), holder)
        why = f"{name!r} was refused, but {holder!r} was chosen: check that only the refused part is missing"
        sw.look(node, name, why)
    if not (names or r.shared or r.unpicked):
        return sw.found

    def chosen(node: Any) -> bool:
        return bool(r.chosen & {node.id, *node.aliases})

    picked = {i for i, f in graph.features.items() if chosen(f) or f.user_evidenced}
    for fid, f in graph.features.items():
        if f.status == "out":
            continue
        if sw.gone(fid, f.name, fid in picked, feature=True):
            f.status = "out"
        elif sw.hit(f"{fid}.intent", f.intent):
            f.intent = f.name
    gone_stories = {
        i
        for i, t in graph.stories.items()
        if not _keep_story(graph, t, sw, asked=bool(picked & set(t.feature_ids)))
    }
    for i in gone_stories:
        del graph.stories[i]
    for oid, op in graph.operations.items():
        if op.status != "out" and sw.hit(oid, op.name, op.path):
            op.status = "out"
    for flow in graph.flows.values():
        if flow.status == "out":
            continue
        if sw.gone(flow.id, flow.name, chosen(flow)):
            flow.status = "out"
            continue
        for stage in flow.stages:
            if sw.hit(f"{flow.id}.stage", stage.goal):
                where = (graph.screens[i].name for i in stage.screen_ids if i in graph.screens)
                stage.goal = _clean((*where, flow.name), names)
    for bid in [i for i, b in graph.behaviors.items() if sw.hit(i, b.text)]:
        del graph.behaviors[bid]
    for s in graph.screens.values():
        if s.system or s.status == "out":
            continue
        if sw.gone(s.id, s.name, chosen(s)):
            s.status = "out"
            continue
        _sweep_screen(graph, s, sw.hit)
        s.stories = [x for x in s.stories if x not in gone_stories]
    return sw.found


def _clean(texts: Iterable[str], names: tuple[str, ...]) -> str:
    """The first text that names nothing refused, else the last one."""
    rows = [t for t in texts if t]
    return next((t for t in rows if refused.first_mentioned(t, names) is None), rows[-1])


def _keep_story(graph: SpecGraph, t: Story, sw: _Sweeper, *, asked: bool) -> bool:
    """A story of a chosen feature loses only the sentences about a refused thing; another one goes whole."""
    if not asked:
        return not sw.hit(t.id, t.want, t.so_that, *[a.then for a in t.acceptance])
    name = next(f.name for i in t.feature_ids if (f := graph.features.get(i)))
    if sw.hit(f"{t.id}.want", t.want):
        t.want = name[:1].lower() + name[1:]
    if sw.hit(f"{t.id}.so_that", t.so_that):
        t.so_that = name
    t.acceptance = [a for a in t.acceptance if not sw.hit(f"{t.id}.acceptance", a.then)]
    return True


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
