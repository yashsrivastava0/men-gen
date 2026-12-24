"""What the person has already decided about one screen (SPC-30), and what Compass wrote about it (D-282).

Code only. ``rules`` are the decided rules that count on the screen and the person's own sentences about its features and
things; ``sheet`` is the screen sheet of the package with its feature cards, messages and lives of things. Every line
keeps its id and its mark, so a guess never reads as a fact. A card may not ask again what a rule here answers.
"""

from __future__ import annotations

import re
from typing import Any

from mde_compass_intake import SpecInput
from mde_compass_intake.package import (
    Package,
    line_text,
    message_text,
    rule_text,
    thing_text,
)
from mde_spec_core.graph import Screen, SpecGraph
from mde_spec_core.refused import stem
from mde_spec_core.validators.release import screen_features

# A busy screen of a complete package has 40 rules (8,000 characters): each of them has to arrive. The two limits only stop
# a runaway input, and with them the largest slot stays far below what a call may read (``compose.UNTRUSTED_CHARS``).
MAX_RULE_CHARS = 14_000
MAX_SHEET_CHARS = 14_000
_WORD = re.compile(r"[^\W_]+", re.UNICODE)
_SMALL = frozenset(
    [
        "a",
        "an",
        "and",
        "are",
        "at",
        "be",
        "before",
        "by",
        "can",
        "do",
        "does",
        "for",
        "from",
        "has",
        "have",
        "how",
        "if",
        "in",
        "is",
        "it",
        "its",
        "long",
        "many",
        "may",
        "much",
        "not",
        "of",
        "on",
        "or",
        "should",
        "still",
        "that",
        "the",
        "their",
        "then",
        "there",
        "this",
        "to",
        "what",
        "when",
        "where",
        "whether",
        "which",
        "who",
        "will",
        "with",
    ]
)
_AMOUNT = ("how long", "how many", "how much", "how often", "how far", "how late", "how early")
_NUMBER = re.compile(r"\d|\b(one|two|three|four|five|six|seven|eight|nine|ten)\b", re.I)


def _cap(lines: list[str], limit: int) -> list[str]:
    out: list[str] = []
    size = 0
    for line in lines:
        if size + len(line) > limit:
            out.append(f"({len(lines) - len(out)} more lines did not fit)")
            break
        out.append(line)
        size += len(line)
    return out


def _source_ids(screen: Screen, graph: SpecGraph) -> set[str]:
    """The ids of the Brief that this screen stands for: itself, its Brief screens, its features and their aliases."""
    ids = {screen.id, *screen.aliases}
    ids |= {p.ref for p in screen.provenance if p.ref.startswith(("SCR-", "FTR-"))}
    for fid in screen_features(graph, screen):
        ids.add(fid)
        f = graph.features.get(fid)
        if f:
            ids |= set(f.aliases)
    return ids


def app_wide_rules(spec_input: Any) -> list[str]:
    """Decided rules that name no feature and no screen: they count everywhere."""
    if not isinstance(spec_input, SpecInput):
        return []
    return [
        f"{f.id} [{_mark(f)}] {f.statement}"
        for f in spec_input.rules_and_numbers
        if not any(r.startswith(("FTR-", "SCR-")) for r in f.refs)
    ]


def _mark(fact: Any) -> str:
    return "said" if fact.trust.verified_quote else ("guess" if fact.trust.assumed else "usual")


def decided_rules(screen: Screen, graph: SpecGraph, spec_input: Any) -> list[str]:
    if not isinstance(spec_input, SpecInput):
        return []
    ids = _source_ids(screen, graph)
    things = {e.name.casefold() for e in graph.entities.values()}
    bound = {b.split(".")[0] for r in screen.regions for b in r.bind}
    names = {e.name.casefold() for i, e in graph.entities.items() if i in bound} & things
    package = spec_input.package
    by_id = {f"FCT-{r.id}": r for r in (package.rules if package else ())}
    out: list[str] = []
    here: set[str] = (
        set()
    )  # the lines that name this screen itself: they come first, whatever the limit cuts
    screens = {x for x in ids if x.startswith("SCR-")}
    seen: set[str] = set()
    for fact in (*spec_input.rules_and_numbers, *spec_input.domain_facts):
        linked = bool(ids & set(fact.refs)) or bool(names & {e.casefold() for e in fact.entities})
        said = fact.trust.verified_quote and fact in spec_input.domain_facts
        is_rule = fact in spec_input.rules_and_numbers
        if fact.id in seen or not linked or not (is_rule or said):
            continue
        seen.add(fact.id)
        rule = by_id.get(fact.id)
        out.append(
            f"FCT-{rule_text(rule)}" if rule else f"{fact.id} [{_mark(fact)}] {fact.statement}"
        )
        if screens & {*fact.refs, *(rule.screens if rule else ())}:
            here.add(out[-1])
    if package:  # a rule the ledger already held word for word still names its screens here
        have = " ".join(out)
        for r in package.rules:
            if (ids & {*r.features, *r.screens}) and r.text not in have:
                out.append(f"FCT-{rule_text(r)}")
                if screens & set(r.screens):
                    here.add(out[-1])
    return _cap(sorted(out, key=lambda line: line not in here), MAX_RULE_CHARS)


def screen_sheet(screen: Screen, graph: SpecGraph, spec_input: Any) -> list[str]:
    """The package's own page about this screen and what belongs to it; empty without a package."""
    package: Package | None = getattr(spec_input, "package", None)
    if package is None:
        return []
    ids = _source_ids(screen, graph)
    features = [f for f in package.features if f.id in ids]
    out: list[str] = []
    words: list[str] = []
    for sheet in package.screens:
        if sheet.id not in ids:
            continue
        out.append(f"SCREEN {sheet.id} [{sheet.mark}] {sheet.name}")
        out += [line_text(x) for x in sheet.lines]
        words += sheet.words
        words += [w for x in sheet.lines for w in x.words]
    for f in features:
        out.append(f"FEATURE {f.id} [{f.mark}] {f.name}")
        out += [line_text(x) for x in f.lines]
        words += f.words
        words += [w for x in f.lines for w in x.words]
    fids = {f.id for f in features}
    screen_ids = {x for x in ids if x.startswith("SCR-")}
    out += [
        f"MESSAGE {message_text(m)}"
        for m in package.messages
        if m.opens in screen_ids or fids & set(m.features)
    ]
    for thing in package.things:
        if fids & set(thing.features):
            out += [f"THING {line}" for line in thing_text(thing)]
    out += [
        f"OPEN {p.id} [open] {p.question} (built until decided: {p.safe})"
        for p in package.open_points
        if not p.answer and (ids | fids) & set(p.targets)
    ]
    for rule in package.rules:
        if ids & {*rule.features, *rule.screens}:
            words += rule.words
    out += [f'THE PERSON SAID ({w.id}): "{w.answer}"' for w in package.said(tuple(words))]
    return _cap(out, MAX_SHEET_CHARS)


def _content(text: str) -> set[str]:
    return {stem(w) for w in _WORD.findall(text.casefold()) if w not in _SMALL}


def answered(question: str, rules: list[str]) -> str | None:
    """The id of the decided rule that answers this open point, or None. An id named in the point counts; otherwise most
    of the point's words stand in the rule (and a question about an amount needs a number there)."""
    low = question.casefold()
    asks_amount = any(a in low for a in _AMOUNT)
    wanted = _content(question)
    for rule in rules:
        rid = rule.split(" ", 1)[0]
        if rid.casefold() in low:
            return rid
        text = rule.split("] ", 1)[-1]
        if rule.split("[", 1)[-1].startswith(("guess", "open")):
            continue  # a guess settles nothing
        shared = wanted & _content(text)
        enough = len(shared) >= 3 and len(shared) >= 0.55 * len(wanted)
        if enough and (not asks_amount or _NUMBER.search(text)):
            return rid
    return None
