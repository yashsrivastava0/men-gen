"""Putting what the calls wrote into the package (prompt 14, 3.5): refs become ids, a record's lines are replaced by
kind, a rule that two writers wrote is kept once, and every mark is made honest. Used by the first writing, the repair
and the edits alike, so all three follow the same rules. No model, no session."""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Sequence
from typing import Any

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.structure_patterns import words_of
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    APP_LINES,
    FEATURE_LINES,
    LOOK_LINES,
    NICHE_LINES,
    PERSON_LINES,
    SCREEN_LINES,
    AppPackage,
    Figure,
    Line,
    LookPick,
    Marked,
    MessageRecord,
    PackageSize,
    Rule,
    ThingState,
)
from mde_compass.engine.package_answers import as_said
from mde_compass.engine.package_links import (
    APP,
    LOOK,
    NICHE,
    OFFLINE,
    WAY,
    lines_of,
    links_of,
    long_id,
    name_of,
    places,
    records,
    walk,
)
from mde_compass.engine.package_wire import (
    LineRow,
    MessageRow,
    PackageSliceOutput,
    Row,
    RuleRow,
    cells,
)
from mde_compass.engine.package_words import alike, fold, has_number_word, numbers_in

SAME_RULE = 0.75  # from here on two rules of the same feature say the same
_BETWEEN = re.compile(r"[\s,;/]+")
_PLACE = ("start", "people")  # what the plan decided about a screen; a repair may put it right
_LINES_OF = {
    "FTR": FEATURE_LINES,
    "SCR": (*SCREEN_LINES, *_PLACE),
    "ROL": PERSON_LINES,
    "FLW": ("what_if", "done_when"),
    APP: APP_LINES,
    NICHE: NICHE_LINES,
    LOOK: LOOK_LINES,
    OFFLINE: (WAY, OFFLINE),
    "NIN": ("instead", "falls_away"),  # what else such a row says was decided in the talk
}
_ONE_EACH = (APP, NICHE, LOOK, "ROL")  # printed under the name of the kind: one line of each
_CLAIMS_LESS = ("said", "usual", "guess", "open")


class Refs:
    """What a model wrote, turned into an id: a given id, a number as printed, a short ref of this call, or a name."""

    def __init__(self, package: AppPackage) -> None:
        self.aliases: dict[str, str] = {}
        self.refresh(package)

    def refresh(self, package: AppPackage) -> None:
        self.known = set(records(package))
        self.known |= {n.feature for n in package.not_included if n.feature}
        self.names: dict[tuple[str, str], str] = {}
        for part in ("features", "screens", "people", "things", "paths"):
            for record in getattr(package, part):
                self.names.setdefault((record.id[:3], fold(record.name)), record.id)

    def alias(self, ref: str, item_id: str) -> None:
        if ref.strip() and ref.strip() not in self.known:
            self.aliases[ref.strip().casefold()] = item_id

    def one(self, text: str, prefix: str) -> str:
        text = text.strip()
        if not text:
            return ""
        found = self.aliases.get(text.casefold(), "") or long_id(text)
        if found in self.known and found.startswith(f"{prefix}-"):
            return found
        return self.names.get((prefix, fold(text)), "")

    def screens(self, text: str) -> list[str]:
        """Where a button leads: one screen, or several when it depends on the moment ("SCR-006 SCR-003")."""
        whole = self.one(text, "SCR")
        return [whole] if whole else self.many(_BETWEEN.split(text), "SCR")

    def many(self, texts: Iterable[str], prefix: str) -> list[str]:
        return [x for x in dict.fromkeys(self.one(t, prefix) for t in texts) if x]


def marked(row: Row, refs: Refs) -> dict[str, Any]:
    """The three fields every record has. ``settle`` makes them honest afterwards."""
    return {"mark": row.mark, "words": refs.many(row.words, "WRD"), "reason": row.reason.strip()}


def line_of(row: LineRow, refs: Refs) -> Line:
    leads = refs.screens(row.to)
    return Line(
        kind=row.kind,
        text=row.text.strip(),
        case=row.case.strip(),
        to=next(iter(leads), ""),
        or_to=leads[1:],
        **marked(row, refs),
    )


def as_one(lines: list[Line]) -> Line:
    """Several lines of a kind of which there is one: all they say in one line, under the mark that claims least."""
    if len(lines) == 1:
        return lines[0]
    texts = [x.text.strip() for x in lines if x.text.strip()]
    weakest = max((x.mark for x in lines), key=_CLAIMS_LESS.index)
    return lines[0].model_copy(
        update={
            "text": " ".join(t if t[-1] in ".!?।" else f"{t}." for t in dict.fromkeys(texts)),
            "mark": weakest,
            "words": list(dict.fromkeys(w for x in lines for w in x.words)),
            "reason": "; ".join(dict.fromkeys(x.reason for x in lines if x.reason)),
        }
    )


def figures_of(text: str, given: Iterable[str] = ()) -> list[Figure]:
    """The numbers of a rule with their units. What the model gave wins; a number it left out takes the words after it."""
    out: list[Figure] = []
    for item in given:
        value, unit = cells(item, 2)[:2]
        if value and unit:
            out.append(Figure(value=value, unit=unit))
    have = {n for f in out for n in numbers_in(f.value)}
    words = text.split()
    for i, word in enumerate(words):
        for number in sorted(numbers_in(word) - have):
            have.add(number)
            unit = " ".join(words[i + 1 : i + 3]).strip(".,;:!?।") or " ".join(
                words[max(0, i - 2) : i]
            )
            out.append(Figure(value=word.strip(".,;:!?।()"), unit=unit or "×"))
    return out


# ------------------------------------------------------------------------------------------------ one slice


class Merger:
    """Merges slice outputs into ``package`` (changed in place; hand in a copy). ``changed`` collects what was touched."""

    def __init__(self, package: AppPackage, ids: IdLedger) -> None:
        self.package = package
        self.ids = ids
        self.refs = Refs(package)
        self.changed: set[str] = set()
        self.settled: set[str] = set()  # rules written again by the writer they belong to

    def merge(self, out: PackageSliceOutput, allowed: Collection[str]) -> None:
        """``allowed``: the records (and ``app``, ``niche``, ``look``, ``offline``) this writer was asked for. Lines of
        other records are not taken: two writers would write over each other."""
        self.refs.refresh(self.package)
        self.refs.aliases = {}
        self._lines(out.lines, allowed)
        self._links(out, allowed)
        self._rules(out.rules, allowed)
        self._messages(out.messages, allowed)
        self._things(out, allowed)

    def _target(self, of: str) -> tuple[str, str]:
        """``(target, key of its line kinds)``"""
        low = of.strip().casefold()
        if low in (APP, NICHE, LOOK, OFFLINE):
            return low, low
        for prefix in ("FTR", "SCR", "ROL", "FLW", "NIN"):
            found = self.refs.one(of, prefix)
            if found:
                return found, prefix
        return "", ""

    def _lines(self, rows: list[LineRow], allowed: Collection[str]) -> None:
        new: dict[tuple[str, str], list[Line]] = {}
        for row in rows:
            target, key = self._target(row.of)
            kind = row.kind.strip().casefold()
            mine = target in allowed or (key == "NIN" and APP in allowed)
            if mine and kind in _LINES_OF.get(key, ()):
                line = line_of(row.model_copy(update={"kind": kind}), self.refs)
                kept = new.setdefault((target, kind), [])
                if line.text:
                    kept.append(line)
        at = records(self.package)
        for (target, kind), lines in new.items():
            if target == OFFLINE:
                rest = [x for x in self.package.offline if x.kind != kind]
                both = [*rest, *(lines or lines_of_kind(self.package.offline, kind))]
                self.package.offline = sorted(both, key=lambda x: x.kind != WAY)
                self.changed.add(target)
                continue
            holder: Any = at.get(target) or getattr(self.package, target)
            if target.startswith("NIN-"):
                texts = [x.text for x in lines]
                value = texts if kind == "falls_away" else " ".join(texts)
                setattr(holder, kind, value)
                theirs = next((x.words for x in lines if x.mark == "said" and x.words), None)
                if (
                    theirs and holder.mark != "said"
                ):  # a reader found the sentence in which they said no to it
                    holder.mark, holder.words, holder.reason = "said", list(theirs), ""
                self.changed.add(target)
                continue
            if target.startswith("SCR-") and kind in _PLACE:
                self._place(holder, kind, " ".join(x.text for x in lines))
                continue
            if lines and target.split("-")[0] in _ONE_EACH:
                lines = [as_one(lines)]
            carry_source(lines, lines_of_kind(holder.lines, kind))
            put_lines(holder, kind, lines)
            self.changed.add(target)

    def _place(self, screen: Any, kind: str, text: str) -> None:
        """What the plan said about a screen and a repair found wrong: how one gets there from outside, whose it is."""
        people = self.refs.many(text.replace(",", " ").split(), "ROL")
        if kind == "start":
            screen.start = "" if text.strip(" -.") in ("", "none") else text
        elif people:
            screen.people = people
        self.changed.add(screen.id)

    def _links(self, out: PackageSliceOutput, allowed: Collection[str]) -> None:
        at = records(self.package)
        for row in out.links:
            target = self.refs.one(row.feature, "FTR")
            if target not in allowed or target not in at:
                continue
            card = at[target]
            card.needs = [x for x in self.refs.many(row.needs, "FTR") if x != target]
            card.leads_to = [x for x in self.refs.many(row.leads_to, "FTR") if x != target]
            card.remembers = self.refs.many(row.remembers, "ENT")
            self.changed.add(target)

    def _rules(self, rows: list[RuleRow], allowed: Collection[str]) -> None:
        own = [x for x in allowed if x.startswith("FTR-")]
        for row in rows:
            known = self.refs.one(row.ref, "RUL")
            if known and not row.text.strip():
                self.package.rules = [r for r in self.package.rules if r.id != known]
                self.changed.add(known)
                continue
            if not row.text.strip():
                continue
            features = self.refs.many(row.features, "FTR")
            screens = self.refs.many(row.screens, "SCR")
            rule = Rule(
                id=known or "RUL-000",
                text=row.text.strip(),
                exceptions=row.exceptions.strip(),
                figures=figures_of(row.text, row.figures),
                people=self.refs.many(row.people, "ROL"),
                features=features or ([] if screens else own),
                screens=screens,
                **marked(row, self.refs),
            )
            self._put_rule(rule, known, allowed)

    def _put_rule(self, rule: Rule, known: str, allowed: Collection[str]) -> None:
        """Several writers may close the same finding side by side: then the rule is worded by the one who writes its
        first feature, and the others only add their places."""
        for i, old in enumerate(self.package.rules):
            if old.id == known or (
                not known
                and set(old.features) & set(rule.features)
                and alike(old.text, rule.text) >= SAME_RULE
            ):
                owner = bool(set(old.features[:1]) & set(allowed))
                if known and (owner or known not in self.settled):
                    if owner and fold(rule.text) != fold(old.text):
                        self.settled.add(known)
                    # a writer who gives a rule again adds its own places; nobody takes a place away
                    rule.features = _join(rule.features, old.features)
                    rule.screens = _join(rule.screens, old.screens)
                    rule.people = rule.people or old.people
                    if fold(rule.text) == fold(old.text):
                        rule.mark, rule.words, rule.reason = old.mark, old.words, old.reason
                        rule.exceptions = rule.exceptions or old.exceptions
                        rule.figures = old.figures or rule.figures
                    rule.reason = rule.reason or (old.reason if rule.mark == "guess" else "")
                    self.package.rules[i] = rule
                else:
                    old.features = _join(old.features, rule.features)
                    old.screens = _join(old.screens, rule.screens)
                self.changed.add(old.id)
                return
        rule.id = self.ids.allocate("RUL")
        self.package.rules.append(rule)
        self.changed.add(rule.id)

    def _messages(self, rows: list[MessageRow], allowed: Collection[str]) -> None:
        own = [x for x in allowed if x.startswith("FTR-")]
        for row in rows:
            known = self.refs.one(row.ref, "MSG")
            if known and not (row.text.strip() or row.when.strip()):
                self.package.messages = [m for m in self.package.messages if m.id != known]
                self.changed.add(known)
                continue
            if not (row.text.strip() and row.when.strip()):
                continue
            message = MessageRecord(
                id=known or "MSG-000",
                when=row.when.strip(),
                to=self.refs.many(row.to, "ROL"),
                to_whom=row.to_whom.strip(),
                text=row.text.strip(),
                opens=self.refs.one(row.opens, "SCR"),
                switch=row.switch.strip(),
                features=self.refs.many(row.features, "FTR") or own[:1],
                **marked(row, self.refs),
            )
            same = next(
                (
                    m
                    for m in self.package.messages
                    if m.id == known or (not known and fold(m.when) == fold(message.when))
                ),
                None,
            )
            if same is not None and known:
                message.id = same.id
                # an edit names what changes; whom it reaches and what it opens are not lost with it
                message.to = message.to or same.to
                message.to_whom = message.to_whom or same.to_whom
                message.opens = message.opens or same.opens
                message.switch = message.switch or same.switch
                message.features = _join(message.features, same.features)
                if fold(message.text) == fold(same.text) and fold(message.when) == fold(same.when):
                    message.mark, message.words, message.reason = same.mark, same.words, same.reason
                self.package.messages[self.package.messages.index(same)] = message
            elif same is not None:
                same.features = _join(same.features, message.features)
                message.id = same.id
            else:
                message.id = self.ids.allocate("MSG")
                self.package.messages.append(message)
            self.refs.known.add(message.id)
            self.refs.alias(row.ref, message.id)
            self.changed.add(message.id)

    def _things(self, out: PackageSliceOutput, allowed: Collection[str]) -> None:
        at = records(self.package)
        for row in out.things:
            target = self.refs.one(row.ref, "ENT")
            if target not in allowed:
                continue
            thing = at[target]
            thing.details = [d.strip() for d in row.details if d.strip()] or thing.details
            thing.how_many = row.how_many.strip() or thing.how_many
            thing.features = _join(thing.features, self.refs.many(row.features, "FTR"))
            if any(d.strip() for d in row.details):
                for key, value in marked(row, self.refs).items():
                    setattr(thing, key, value)
            self.changed.add(target)
        lives: dict[str, list[ThingState]] = {}
        for state in out.states:
            target = self.refs.one(state.thing, "ENT")
            if target in allowed and state.name.strip():
                lives.setdefault(target, []).append(
                    ThingState(
                        name=state.name.strip(),
                        how=state.how.strip(),
                        others=state.others.strip(),
                        then=state.then.strip(),
                        message=self.refs.one(state.message, "MSG"),
                        **marked(state, self.refs),
                    )
                )
        for target, states in lives.items():
            at[target].states = states
            self.changed.add(target)


def _join(first: Iterable[str], second: Iterable[str]) -> list[str]:
    return list(dict.fromkeys([*first, *second]))


def carry_source(new: Iterable[Line], old: Sequence[Line]) -> None:
    """A line given again word for word keeps where it came from; a guess that was only reworded keeps its reason."""
    by_text = {(fold(x.case), fold(x.text)): x for x in old}
    for line in new:
        same = by_text.get((fold(line.case), fold(line.text)))
        if same is not None and not (line.mark == "said" and line.words):
            line.mark, line.words, line.reason = same.mark, list(same.words), same.reason
        elif line.mark == "guess" and not line.reason:
            near = max(old, key=lambda x: alike(x.text, line.text), default=None)
            if near is not None and alike(near.text, line.text) >= SAME_RULE:
                line.reason = near.reason


def lines_of_kind(lines: Iterable[Line], kind: str) -> list[Line]:
    return [x for x in lines if x.kind == kind]


def put_lines(holder: Any, kind: str, lines: list[Line]) -> None:
    """The new lines take the place of all lines of their kind, where the first of them stood."""
    old = holder.lines
    at = next((i for i, x in enumerate(old) if x.kind == kind), len(old))
    rest = [x for x in old if x.kind != kind]
    holder.lines = [*rest[:at], *lines, *rest[at:]]


# --------------------------------------------------------------------------------------------- making it honest


def settle(package: AppPackage) -> None:
    """What code can put right without deciding anything: marks that claim too much, links that follow from others and
    the lines a record has to say "does not apply" for. Changes ``package``; running it twice changes nothing more."""
    t = load_catalog().t
    lang = package.language
    said = {w.id: w for w in package.user_words}
    for _, value in walk(package):
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, Marked) and not (isinstance(item, LookPick) and not item.name):
                item.words = [w for w in dict.fromkeys(item.words) if w in said]
                if item.mark == "said" and not item.words:
                    item.mark = "guess"
                    item.reason = item.reason or t("package.reason.no_sentence", lang)
                if item.mark == "guess" and not item.reason:
                    item.reason = t("package.reason.not_given", lang)
    for record in (*package.screens, *package.features, *package.paths):
        record.lines = _each_moment_once(record.lines)
    filled = {f.group for f in package.features}
    package.groups = [g for g in package.groups if g.answer != "in" or g.group in filled]
    app = package.app
    app.name_words = [w for w in app.name_words if w in said]
    if app.name_mark == "said" and not app.name_words:
        app.name_mark = "guess"
    for place in places(package):
        if place.mark != "said" or place.kind == "name" or place.target.startswith("NIN-"):
            continue
        cited = " ".join(as_said(said[w]) for w in place.words if w in said)
        if numbers_in(place.text) - numbers_in(cited) and not has_number_word(cited):
            setattr(place.item, place.mark_attr, "guess")
            if hasattr(place.item, "reason"):
                place.item.reason = t("package.reason.number_is_ours", lang)
    _settle_links(package, said)


def _each_moment_once(lines: list[Line]) -> list[Line]:
    """Two lines about the same moment are one that says both."""
    out: list[Line] = []
    at: dict[tuple[str, str], int] = {}
    for line in lines:
        key = (line.kind, fold(line.case))
        if line.kind not in ("special", "what_if") or not key[1] or not line.applies:
            out.append(line)
        elif key in at:
            out[at[key]] = as_one([out[at[key]], line])
        else:
            at[key] = len(out)
            out.append(line)
    return out


def _settle_links(package: AppPackage, said: dict[str, Any]) -> None:
    at = links_of(package)
    features = {f.id: f for f in package.features}
    screens = {s.id: s for s in package.screens}
    for r in package.rules:
        r.features = [f for f in r.features if f in features]
        r.screens = [s for s in r.screens if s in screens]
        if not r.features:
            r.features = _join((), (f for s in r.screens for f in screens[s].features[:1]))
        if not r.screens:
            r.screens = _join((), (s for f in r.features for s in at.screens_of_feature.get(f, [])))
        r.figures = [f for f in r.figures if f.value and f.unit] or figures_of(r.text)
    for m in package.messages:
        m.features = [f for f in m.features if f in features]
        if not m.features and m.opens in screens:
            m.features = screens[m.opens].features[:1]
        if m.opens not in screens:
            found = [s for f in m.features for s in at.screens_of_feature.get(f, [])]
            m.opens = found[0] if found else ""
        if not m.to:
            m.to = _join((), (p for f in m.features for p in features[f].people))
    message_ids = {m.id for m in package.messages}
    for thing in package.things:
        thing.features = _join(
            (f for f in thing.features if f in features),
            (f.id for f in package.features if thing.id in f.remembers),
        )
        for state in thing.states:
            if state.message not in message_ids:
                state.message = ""
        cited = " ".join(as_said(said[w]) for w in thing.words if w in said)
        if thing.how_many:
            from_user = bool(numbers_in(thing.how_many)) and numbers_in(
                thing.how_many
            ) <= numbers_in(cited)
            thing.how_many_mark = "said" if from_user else "guess"
    for f in package.features:
        for kind in ("steps", "follows", "other_side", "not_part"):
            if not any(x.kind == kind for x in f.lines):
                f.lines.append(Line(kind=kind, applies=False, mark="usual"))
            elif lines_of(f, kind):
                f.lines = [x for x in f.lines if x.kind != kind or x.applies]


def drop_lost_ids(package: AppPackage) -> None:
    """After something was taken out: no link may point at it any more."""
    have = set(records(package))
    out = {n.feature for n in package.not_included if n.feature}
    for f in package.features:
        f.people = [x for x in f.people if x in have]
        f.needs = [x for x in f.needs if x in have or x in out]
        f.leads_to = [x for x in f.leads_to if x in have]
        f.remembers = [x for x in f.remembers if x in have]
    for s in package.screens:
        s.people = [x for x in s.people if x in have]
        s.main_for = [x for x in s.main_for if x in have]
        s.features = [x for x in s.features if x in have]
        for x in s.lines:
            leads = [i for i in x.leads if i in have]
            x.to, x.or_to = (leads[0], leads[1:]) if leads else (x.to, [])
        s.lines = [x for x in s.lines if not x.to or x.to in have]
    for c in package.niche.follows:
        c.features = [x for x in c.features if x in have]
    for r in package.rules:
        r.people = [x for x in r.people if x in have]
        r.features = [x for x in r.features if x in have]
        r.screens = [x for x in r.screens if x in have]
    for m in package.messages:
        m.to = [x for x in m.to if x in have]
        m.features = [x for x in m.features if x in have]
        m.opens = m.opens if m.opens in have else ""
    for path in package.paths:
        path.people = [x for x in path.people if x in have]
        path.features = [x for x in path.features if x in have]
        path.steps = [x for x in path.steps if x.screen in have]
    for thing in package.things:
        thing.features = [x for x in thing.features if x in have]
        for state in thing.states:
            state.message = state.message if state.message in have else ""
    for service in package.services:
        service.features = [x for x in service.features if x in have]
    for person in package.people:
        person.first_screen = person.first_screen if person.first_screen in have else ""
    for o in package.open_points:
        o.targets = [x for x in o.targets if x in have]
    for q in package.look_ups:
        q.helps = [x for x in q.helps if x in have]


def count_size(package: AppPackage) -> None:
    """The size comes from the finished lists; a size the person set stays, only the counts follow."""
    size = package.size
    screens = len(package.screens)
    band = size.band if size.set_by == "user" else package_groups().size_for(screens).id
    package.size = PackageSize(
        band=band, features=len(package.features), screens=screens, set_by=size.set_by
    )


def is_short(answer: str) -> bool:
    return len(words_of(answer)) < 5


__all__ = [
    "Merger",
    "Refs",
    "as_one",
    "count_size",
    "drop_lost_ids",
    "figures_of",
    "is_short",
    "line_of",
    "marked",
    "name_of",
    "put_lines",
    "settle",
]
