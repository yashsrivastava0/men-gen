"""The decided rules that count on a screen, and whether a written card carries them (SPC-30).

From the package: the rules of the screen's sheet (with their marks) and the answers under "please check". An export
without a package: the rule facts the person said, linked to a feature of the screen.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

from mde_spec_core.graph import Screen, SpecGraph
from mde_spec_core.handover import content_words, figures_arrived, numbers_in
from mde_spec_core.validators.release import screen_features

MAX_RULES = 20
MOST_WORDS = 0.7  # so much of a rule without a figure must stand on its screen


@dataclass(frozen=True)
class Decided:
    id: str
    text: str
    mark: str  # said | usual | guess | open
    numbers: tuple[str, ...] = ()  # the figures that must arrive; none = its words are looked for
    words: frozenset[str] = frozenset()

    def line(self) -> str:
        figures = f" (figures: {', '.join(self.numbers)})" if self.numbers else ""
        return f"{self.id} [{self.mark}] {self.text}{figures}"


def _decided(id_: str, text: str, mark: str, figures: Iterable[str], extra: str = "") -> Decided:
    # only a figure the rule's own words write can be asked for ("once more a day later" writes no 1)
    written = set(numbers_in(text))
    numbers = tuple(dict.fromkeys(n for f in figures for n in numbers_in(f) if n in written))
    if mark == "open":
        numbers = ()  # a stand-in is not a figure to insist on
    return Decided(id_, " ".join(text.split()), mark, numbers, content_words(f"{text} {extra}"))


def _rule(r: Any) -> Decided:
    """A rule of the package."""
    units = " ".join(f"{f.unit} {f.of}" for f in r.figures)
    return _decided(r.id, r.text, r.mark, [f.value for f in r.figures], units)


def _sheet(package: Any, screen: Screen) -> Any:
    return next((x for i in (screen.id, *screen.aliases) if (x := package.sheet_of(i))), None)


def decided_rules(graph: SpecGraph, screen: Screen, spec_input: Any) -> list[Decided]:
    if spec_input is None:
        return []
    package = getattr(spec_input, "package", None)
    # a standard screen (the code, the settings) has rules only when the package has a sheet for it
    if screen.system and (package is None or _sheet(package, screen) is None):
        return []
    out: list[Decided] = []
    if package is not None and package.rules:
        sheet = _sheet(package, screen)
        if sheet is None:  # a screen Spec added has no sheet: nothing was decided for it
            return []
        rules = package.rules_of_screen(sheet.id)
        for r in rules:
            out.append(_rule(r))
        about = {r.id for r in rules} | {sheet.id}
        for c in package.please_check:
            if about & set(c.about) and c.decided:
                mark = "said" if c.answered else "guess"
                figures = [c.decided] if c.answered else []
                out.append(_decided(c.id, f"{c.question} {c.decided}", mark, figures))
        return out[:MAX_RULES]
    # an older export: only the screens its own structure lists, so a screen Spec added does not collect every rule
    listed = {x.id for x in spec_input.structure.screens}
    if listed and not listed & {screen.id, *screen.aliases}:
        return []
    features = set(screen_features(graph, screen))
    for fid in list(features):
        feature = graph.features.get(fid)
        features |= set(feature.aliases) if feature else set()
    for f in spec_input.rules_and_numbers:
        said = f.kind == "rule" and f.trust.grade == "locked" and f.has_quote
        if said and features & set(f.refs):
            out.append(_decided(f.id, f.statement, "said", [f.statement]))
    return out[:MAX_RULES]


def screen_notes(screen: Screen, spec_input: Any) -> list[str]:
    """The special moments of the screen's sheet and its open points, each with its mark."""
    package = getattr(spec_input, "package", None)
    if package is None or screen.system:
        return []
    sheet = _sheet(package, screen)
    if sheet is None:
        return []
    out = [f"[{x.mark}] {x.text}" for x in sheet.special if x.text]
    for o in package.open_points:
        if sheet.id in o.about:
            stand_in = f"; stand-in, not a fact: {o.stand_in}" if o.stand_in else ""
            out.append(f"{o.id} [open] only the person knows: {o.question}{stand_in}")
    return out[:MAX_RULES]


def arrived(rule: Decided, texts: Iterable[str]) -> bool:
    return figures_arrived(rule.numbers, rule.words, texts)


def spoken_of(rule: Decided, texts: Iterable[str]) -> bool:
    """Most of what the rule is about stands in one text of the screen (over all of them, a screen with ten rules about
    the same things would seem to say everything)."""
    need = len(rule.words) * MOST_WORDS
    return any(len(rule.words & content_words(t)) >= need for t in texts if t)


def brief_rules(graph: SpecGraph, spec_input: Any) -> list[Decided]:
    """Every decided rule with figures that belongs to a screen or feature, once."""
    out: dict[str, Decided] = {}
    for s in graph.screens.values():
        for r in decided_rules(graph, s, spec_input):
            if r.numbers:
                out.setdefault(r.id, r)
    package = getattr(spec_input, "package", None)
    for r in package.rules if package else ():
        d = _rule(r)
        if d.numbers and (r.screens or r.features):
            out.setdefault(d.id, d)
    return [out[k] for k in sorted(out)]
