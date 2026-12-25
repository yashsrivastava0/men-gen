"""What belongs to what in the package: which screens show a feature, which things it remembers, which rules touch them.

The backbone calls get only their part of the package; this file decides which part, always the same way.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from functools import cached_property

from mde_spec_agent.lanes.book.blocks import line_text, lines_text
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.sorting import chunks
from mde_spec_core.book import Book, PackageLine
from mde_spec_core.book.limits import limits
from mde_spec_core.book.works import Decision, Rule

NOTHING = "does not apply"  # how a line of the package looks that agent 1 ruled out


def even(items: int, size: int) -> int:
    """The size of portions that are all about as long: 33 in portions of 8 are 7, 7, 7, 7, 5 and not 8, 8, 8, 8, 1."""
    return -(-items // max(1, -(-items // size))) if items else size


def _add(to: dict[str, list[str]], key: str, value: str) -> None:
    have = to.setdefault(key, [])
    if value and value not in have:
        have.append(value)


class Links:
    """Built once per step. Every list is in the order of the package."""

    def __init__(self, run: BookRun) -> None:
        self.book: Book = run.book
        self.features = [f.id for f in run.package.features]
        self.things = [t.id for t in run.package.things]
        self.screens = [b.id for b in run.book.briefs]
        self.thing_features: dict[str, list[str]] = {t: [] for t in self.things}
        self.feature_things: dict[str, list[str]] = {f: [] for f in self.features}
        for f in run.package.features:
            for t in f.remembers:
                _add(self.thing_features, t, f.id)
                _add(self.feature_things, f.id, t)
        for t in run.package.things:
            for f in t.features:
                _add(self.thing_features, t.id, f)
                _add(self.feature_things, f, t.id)
        self.screen_features = {b.id: list(b.features) for b in run.book.briefs}
        self.feature_screens: dict[str, list[str]] = {f: [] for f in self.features}
        for s, features in self.screen_features.items():
            for f in features:
                _add(self.feature_screens, f, s)
        self.rule_features = {r.id: list(r.features) for r in run.package.rules}
        for r in run.book.rules:
            if r.id not in self.rule_features:
                self.rule_features[r.id] = self._features_of(r)

    @cached_property
    def _line(self) -> dict[str, PackageLine]:
        return {x.id: x for x in self.book.lines}

    def _features_of(self, rule: Rule) -> list[str]:
        """A rule Spec wrote belongs to the features, rules and things whose lines it rests on. One that rests on nothing but
        lines of screens, or on what works without internet, belongs to every feature of its screens, else to all: without a feature
        neither the things nor the server calls would ever hear of it."""
        heads = list(dict.fromkeys(n.partition(".")[0] for n in rule.from_lines))
        near = [h for h in heads if h in self.feature_things]
        for h in heads:
            near += self.rule_features.get(h, []) if h != rule.id else []
            near += self.thing_features.get(h, [])
        if not near:
            screens = [*(h for h in heads if h in self.screen_features), *rule.screens]
            near = [f for x in screens for f in self.screen_features.get(x, [])]
        return list(dict.fromkeys(near)) or list(self.features)

    # ---- things ----------------------------------------------------------------------------------------------
    def screens_of_thing(self, thing: str) -> list[str]:
        """The screens one of whose features remembers this thing."""
        wanted = set(self.thing_features.get(thing, []))
        return [s for s in self.screens if wanted & set(self.screen_features[s])]

    def rules_of_things(self, things: Iterable[str]) -> list[str]:
        wanted = {f for t in things for f in self.thing_features.get(t, [])}
        return [r.id for r in self.book.rules if wanted & set(self.rule_features.get(r.id, []))]

    # ---- features --------------------------------------------------------------------------------------------
    def feature_of(self, record: str) -> str:
        """The feature that answers for a record: a point about a screen belongs to the first feature of that screen."""
        if record in self.feature_things:
            return record
        near = (
            self.screen_features.get(record)
            or self.rule_features.get(record)
            or self.thing_features.get(record)
            or []
        )
        return next((f for f in near if f in self.feature_things), "")

    def owner(self, records: Iterable[str]) -> str:
        """The one feature whose order settles something about these records; the first feature when none fits."""
        for r in records:
            if f := self.feature_of(r):
                return f
        return self.features[0] if self.features else ""

    def rules_of_features(self, features: Iterable[str]) -> list[str]:
        wanted = set(features)
        return [r.id for r in self.book.rules if wanted & set(self.rule_features.get(r.id, []))]

    def offers_about(self, records: Iterable[str]) -> list[str]:
        """Offers the user took that touch one of these records: lines of the package since then."""
        wanted = set(records)
        return [x.id for x in self.book.lines if x.kind == "offer" and wanted & set(x.about)]

    # ---- areas of server calls -------------------------------------------------------------------------------
    def areas(self, size: int) -> list[tuple[list[str], list[str]]]:
        """``(things, screens)`` for each order of server calls. Every screen belongs to exactly one area: the one with
        most of the things its features remember, so that no call is written twice. An area with more than
        ``area_screens_max`` screens is cut in two between its things."""
        parts: list[list[str]] = chunks(self.things, size) or [[]]
        while True:
            areas = self._areas(parts)
            big = next((n for n, (things, screens) in enumerate(areas) if len(screens) > limits().area_screens_max and len(things) > 1), None)  # fmt: skip
            if big is None:
                return areas
            half = (len(parts[big]) + 1) // 2
            parts[big : big + 1] = [parts[big][:half], parts[big][half:]]

    def _areas(self, parts: list[list[str]]) -> list[tuple[list[str], list[str]]]:
        out: list[tuple[list[str], list[str]]] = [(p, []) for p in parts]
        for s in self.screens:
            has = [t for f in self.screen_features[s] for t in self.feature_things.get(f, [])]
            score = [sum(t in part for t in has) for part in parts]
            if not any(
                score
            ):  # no feature of it remembers anything: beside the screen that leads there
                near = next((n for n, (_, mine) in enumerate(out) if set(mine) & set(self._before(s))), 0)  # fmt: skip
                out[near][1].append(s)
            else:
                out[score.index(max(score))][1].append(s)
        return out

    def _before(self, screen: str) -> list[str]:
        return [x.record for x in self.book.lines if screen in x.to and x.record != screen]


# -------------------------------------------------------------------------------------------------------- text blocks
def plain_lines(book: Book, record: str) -> list[PackageLine]:
    """The lines of a record without its title and without what agent 1 ruled out."""
    return [
        x
        for x in book.lines
        if x.record == record and x.id != record and x.text != NOTHING and x.kind != "start"
    ]


def ruled_out(book: Book) -> list[PackageLine]:
    return [x for x in book.lines if x.text == NOTHING and x.record != "WRD"]


def feature_text(book: Book, features: Sequence[str]) -> str:
    """Each feature with its lines; the title says since when it is wanted and who uses it."""
    out: list[str] = []
    for f in features:
        head = book.line(f)
        out.append(f"== {line_text(head)}")
        out += [line_text(x) for x in plain_lines(book, f)]
    return "\n".join(out)


def screens_text(book: Book, screens: Sequence[str]) -> str:
    """The lines of these screens under a title each, with nothing around them."""
    out: list[str] = []
    for s in screens:
        b = book.brief(s)
        out.append(f"== {s} {b.name} ({', '.join([*b.people, *b.features])})")
        out += [line_text(x) for x in plain_lines(book, s)]
    return "\n".join(out)


def things_lines(book: Book, things: Sequence[str]) -> str:
    """The lines of things, each state with the message that belongs to it."""
    out: list[str] = []
    for t in things:
        out.append(f"== {line_text(book.line(t))}")
        for x in plain_lines(book, t):
            message = f" [sends {', '.join(x.about)}]" if x.kind == "state" and x.about else ""
            out.append(line_text(x) + message)
    return "\n".join(out)


def buttons_text(book: Book, screens: Sequence[str]) -> str:
    """``SCR-003 Check my order: “Send order” -> SCR-007; “Sign in to order” -> SCR-004``"""
    out: list[str] = []
    for s in screens:
        bits = [
            f"“{x.case}”" + (f" -> {' or '.join(x.to)}" if x.to else "")
            for x in book.lines
            if x.record == s and x.kind == "action" and x.case
        ]
        out.append(f"{s} {book.brief(s).name}: {'; '.join(bits) or 'no button'}")
    return "\n".join(out)


def decision_text(d: Decision) -> str:
    until = f" Until then: {d.stand_in}" if d.stand_in and d.stand_in != d.decision else ""
    return f"{d.id} [{d.origin}] {d.question} {d.decision}{until}"


def settled_text(book: Book, records: Iterable[str]) -> str:
    """What was decided about these records."""
    wanted = set(records)
    return "\n".join(
        decision_text(d)
        for d in book.decisions
        if wanted & ({*d.about} | {n.partition(".")[0] for n in d.from_lines})
    )


def facts_text(book: Book, screens: Sequence[str]) -> str:
    """The loosened facts of these screens under the numbers of the package lines they rest on."""
    out: list[str] = []
    for s in screens:
        b = book.brief(s)
        out.append(f"== {s} {b.name} ({b.kind or 'screen'}; {', '.join(b.people)})")
        for f in b.facts:
            numbers = ", ".join(f.from_lines) or f.id
            out.append(f"{f.topic}: {f.text} [{numbers}]")
    return "\n".join(out)


def rule_lines(rules: Iterable[Rule]) -> list[str]:
    """Every package line behind these rules: what decides whether something that rests on them stays."""
    return [n for r in rules for n in (r.id, *r.from_lines)]


__all__ = [
    "NOTHING",
    "Links",
    "buttons_text",
    "decision_text",
    "even",
    "facts_text",
    "feature_text",
    "lines_text",
    "plain_lines",
    "rule_lines",
    "ruled_out",
    "screens_text",
    "settled_text",
    "things_lines",
]
