"""The checks of the complete package (prompt 14, 3.6; AGENT-1-PACKAGE section 7), all by code.

``run_checks`` lists what does not hold: the ten checks of the design plus what the hand-written example taught us
(numbers that lead nowhere, rules without a screen, a screen nobody reaches, a figure put into the person's mouth, a
business fact somebody made up). How bad each code is stands in ``catalog/package_words.yaml``. A check never changes
anything and its text is written for the repair call, in English. What a check cannot see, a contradiction in meaning, is
the work of the second reading."""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from itertools import pairwise
from typing import Any

from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import package_words
from mde_compass.catalog.structure_patterns import words_of
from mde_compass.domain.package import (
    APP_LINES,
    NICHE_LINES,
    PERSON_LINES,
    AppPackage,
    Decision,
    NotIncluded,
    PackageFinding,
    ScreenSheet,
)
from mde_compass.engine.package_answers import as_said, is_heading
from mde_compass.engine.package_links import (
    APP,
    ID_IN_TEXT,
    OFFLINE,
    RECORD_LISTS,
    Links,
    button_name,
    lines_of,
    links_of,
    places,
    records,
    used_words,
    walk,
    way_on,
)
from mde_compass.engine.package_text import stands_for
from mde_compass.engine.package_words import (
    alike,
    business_facts,
    clear_names,
    fold,
    has_number_word,
    names_it,
    numbers_in,
    stems,
    was_said,
)

# The lines of a feature that may never say "does not apply": without them nobody can build it.
NEEDED_FEATURE_LINES: tuple[str, ...] = (
    "sentence",
    "why",
    "starts",
    "sees",
    "does",
    "what_if",
    "done_when",
)
MIN_CONSEQUENCES = 3
SAME_BUTTON = 0.5  # from here on two names mean the same button
MAX_MAIN_PLACES = 5
MAX_NAMED = 6  # how many ids one finding names
Buttons = Mapping[str, Sequence[tuple[str, str]]]  # screen -> (name of a button, where it leads)


@dataclass(frozen=True)
class FeatureDecision:
    """One option of the feature card and what became of it. ``id`` is its FTR-### (empty for something new)."""

    name: str
    decision: Decision = "first"
    group: str = ""
    id: str = ""
    from_user: bool = False
    words: tuple[str, ...] = ()  # the WRD-### ids of the sentences that name or decide it
    sentence: str = ""


def finding(code: str, text: str, targets: Iterable[str] = ()) -> PackageFinding:
    """A finding with the severity its code has in the data file."""
    ids = [t for t in dict.fromkeys(targets) if t]
    return PackageFinding(
        code=code, text=text, targets=ids[:MAX_NAMED], severity=package_words().severity[code]
    )


def _missing(have: Iterable[str], wanted: Sequence[str]) -> list[str]:
    found = set(have)
    return [w for w in wanted if w not in found]


# ------------------------------------------------------------------------------------------------- the ten checks


@dataclass(frozen=True)
class Forbidden:
    """Something left out with the names under which it may not come back."""

    entry: NotIncluded
    anywhere: tuple[str, ...]
    as_name: tuple[
        str, ...
    ] = ()  # one ordinary word: only as the name of something, not inside a sentence

    @property
    def names(self) -> tuple[str, ...]:
        return (*self.anywhere, *self.as_name)

    def is_in(self, text: str, *, name: bool = False) -> bool:
        return bool(names_it(text, self.names if name else self.anywhere))


def _used(word: str, texts: Iterable[str]) -> bool:
    return any(names_it(text, (word,)) for text in texts)


def forbidden(p: AppPackage) -> list[Forbidden]:
    """Everything refused. Its own name counts everywhere, and so does another name of several words. A single word as
    another name is none at all when the person's other sentences or a feature they decided use it for something else.
    Otherwise it counts everywhere when it is a word of the own name or one of the known other words for it ("chat").
    Any other single word ("face" for photos of people) stands in many harmless sentences: it counts only as the name
    of a feature, a screen, a button or a thing."""
    out: list[Forbidden] = []
    for n in [n for n in p.not_included if n.kind == "refused"]:
        clear = clear_names(n.also_called)
        own = [w.answer for w in p.user_words if w.id not in n.words]
        own += [f.name for f in p.features if f.mark == "said"]
        told = [x.text for f in p.features if f.mark == "said" for x in lines_of(f, "sentence")]
        single = [x for x in n.also_called if x not in clear and not _used(x, own)]
        sure = [x for x in single if stands_for(n.what, x)]
        names = [x for x in single if x not in sure and not _used(x, told)]
        out.append(Forbidden(n, (n.what, *clear, *sure), tuple(names)))
    return out


def _features(p: AppPackage, at: Links) -> Iterable[PackageFinding]:
    """1 and 2: every feature has its lines, a screen and a path."""
    for f in p.features:
        said = [line.kind for line in f.lines if line.applies and line.text.strip()]
        missing = _missing(said, NEEDED_FEATURE_LINES)
        if missing:
            text = f"the feature {f.name!r} does not say: {', '.join(missing)}"
            yield finding("feature_line_missing", text, [f.id])
        if not f.people:
            yield finding("feature_line_missing", f"nobody uses the feature {f.name!r}", [f.id])
        if not at.screens_of_feature.get(f.id):
            text = f"the feature {f.name!r} stands on no screen"
            yield finding("feature_without_screen", text, [f.id])
        if not at.paths_of_feature.get(f.id):
            text = f"the feature {f.name!r} is on no main path"
            yield finding("feature_without_path", text, [f.id])


def _groups(p: AppPackage) -> Iterable[PackageFinding]:
    """3: what is said about a group is true. A group that is in and has no feature is left out (``settle``)."""
    answers = {g.group: g for g in p.groups}
    filled = {f.group for f in p.features}
    for group in package_groups().ids:
        answer = answers.get(group)
        if answer is not None and answer.answer != "in" and group in filled:
            text = f"the group {group} is said to be out, but features stand in it"
            yield finding("group_unanswered", text)


def _left_out(p: AppPackage) -> Iterable[PackageFinding]:
    """4 and 5: nothing refused comes back, under its own or another name; nothing needs what is left out."""
    texts: list[tuple[str, str, bool]] = []  # target, text, is it the name of something
    for place in places(p):
        if place.target[:3] in ("FTR", "SCR", "FLW", "RUL", "MSG") and place.kind != "not_part":
            texts.append((place.target, place.text, place.kind == "name"))
    for path in p.paths:
        texts += [(path.id, step.action, False) for step in path.steps]
    for thing in p.things:
        texts += [(thing.id, thing.name, True), *((thing.id, x, False) for x in thing.details)]
    texts += [(s.id, button_name(x), True) for s in p.screens for x in lines_of(s, "action")]
    have = records(p)
    later = [
        Forbidden(n, (n.what, *clear_names(n.also_called)))
        for n in p.not_included
        if n.kind in ("later", "offered")
    ]
    for code, entries in (("refused_in_package", forbidden(p)), ("left_out_in_package", later)):
        for entry in entries:
            fine = _allowed_there(p, entry.names)
            hits = [
                target
                for target, text, name in texts
                if entry.is_in(text, name=name)
                and not fine & {target, *getattr(have[target], "features", [])}
            ]
            if hits:
                kind = "refused" if code == "refused_in_package" else "not in the first version"
                where = ", ".join(dict.fromkeys(hits))
                text = f"{entry.entry.what!r} is {kind} but stands in {where}"
                yield finding(code, text, hits)
    out = {n.feature: n.what for n in p.not_included if n.feature}
    for f in p.features:
        for other in (*f.needs, *f.leads_to):
            if other in out:
                text = f"{f.name!r} needs or leads to {out[other]!r}, which is left out"
                yield finding("needs_left_out", text, [f.id])


def _allowed_there(p: AppPackage, names: Sequence[str]) -> set[str]:
    """The features that carry a refused name and that the person was asked about and kept."""
    asked = {t for o in p.open_points if o.answer for t in o.targets}
    return {f.id for f in p.features if f.id in asked and names_it(f.name, names)}


def _options(p: AppPackage, offered: Sequence[FeatureDecision]) -> Iterable[PackageFinding]:
    """6: every option that was offered has an end: in, later or refused."""
    have = {f.id for f in p.features} | {n.feature for n in p.not_included if n.feature}
    names = {fold(f.name) for f in p.features} | {fold(n.what) for n in p.not_included}
    for option in offered:
        if option.id not in have and fold(option.name) not in names:
            text = f"the offered feature {option.name!r} is neither in nor left out"
            yield finding("option_without_end", text)


def _words(p: AppPackage) -> Iterable[PackageFinding]:
    """7: every sentence of the person has a place."""
    used = used_words(p)
    for w in p.user_words:
        if w.id not in used and not is_heading(w.answer):
            text = f"no line rests on what the person said: {w.answer[:160]!r}"
            yield finding("words_without_place", text, [w.id])


def _figures(p: AppPackage) -> Iterable[PackageFinding]:
    """8: every number has a unit, and a number is never put into the person's mouth."""
    for r in p.rules:
        if any(not f.unit.strip() for f in r.figures) or (numbers_in(r.text) and not r.figures):
            yield finding("figure_without_unit", f"a number without a unit: {r.text!r}", [r.id])
    said = {w.id: as_said(w) for w in p.user_words}
    for place in places(p):
        if place.mark != "said" or place.kind == "name" or place.target.startswith("NIN-"):
            continue
        cited = " ".join(said.get(w, "") for w in place.words)
        extra = numbers_in(place.text) - numbers_in(cited)
        if extra and not has_number_word(cited):
            text = f"marked as said, but the person did not name {', '.join(sorted(extra))}: {place.text!r}"
            yield finding("figure_not_said", text, [place.target])


def _people(p: AppPackage) -> Iterable[PackageFinding]:
    """9: every kind of person has a way in, a first screen and what they may see and change."""
    for person in p.people:
        have = [line.kind for line in person.lines if line.text.strip() or not line.applies]
        missing = _missing(have, PERSON_LINES)
        if not person.first_screen:
            missing.append("first screen")
        if missing:
            text = f"the person {person.name!r} does not say: {', '.join(missing)}"
            yield finding("person_incomplete", text, [person.id])
    if not p.people:
        yield finding("person_incomplete", "the package names no kind of person")


def _niche(p: AppPackage) -> Iterable[PackageFinding]:
    """10: the niche has consequences in the feature list."""
    real = [c for c in p.niche.follows if c.features]
    if len(real) < MIN_CONSEQUENCES:
        text = (
            f"only {len(real)} things follow from the niche, at least {MIN_CONSEQUENCES} are needed"
        )
        yield finding("niche_thin", text)


# ---------------------------------------------------------------------------------------------- what else must hold


def _ids(p: AppPackage) -> Iterable[PackageFinding]:
    """No number leads nowhere, in a link or in a text."""
    known = set(records(p))
    out = {n.feature for n in p.not_included if n.feature}
    for part in type(p).model_fields:
        value = getattr(p, part)
        owners: list[tuple[str, Any]] = (
            [(getattr(r, "id", part), r) for r in value]
            if isinstance(value, list)
            else [(part, value)]
        )
        if part in ("user_words", "findings"):
            continue
        for owner, record in owners:
            for name, child in walk(record):
                if name in ("id", "feature"):
                    continue
                texts = child if isinstance(child, list) else [child]
                for text in texts:
                    if not isinstance(text, str):
                        continue
                    for ref in ID_IN_TEXT.findall(text):
                        if ref not in known and not (name in ("needs", "leads_to") and ref in out):
                            say = f"{owner} points at {ref}, which does not exist"
                            yield finding(
                                "dangling_id", say, [owner if owner in known else "", ref]
                            )


def _rules(p: AppPackage) -> Iterable[PackageFinding]:
    for r in p.rules:
        if not r.screens:
            text = f"the rule {r.text!r} counts on no screen"
            yield finding("rule_without_screen", text, [r.id, *r.features])
        if not r.features:
            text = f"the rule {r.text!r} belongs to no feature"
            yield finding("rule_without_feature", text, [r.id, *r.screens])


def _twice(names: Iterable[str]) -> list[str]:
    count = Counter(fold(name) for name in names)
    return [name for name, n in count.items() if name and n > 1]


def _screens(p: AppPackage, at: Links) -> Iterable[PackageFinding]:
    on_path = {step.screen for path in p.paths for step in path.steps}
    for s in p.screens:
        if not s.features:
            text = f"the screen {s.name!r} serves no feature"
            yield finding("screen_without_feature", text, [s.id])
        if not at.ways_to.get(s.id) and s.id not in on_path:
            yield finding("screen_unreachable", f"nothing leads to the screen {s.name!r}", [s.id])
        twice = _twice(button_name(x) for x in lines_of(s, "action"))
        if twice:
            text = f"two things one can touch on the screen {s.name!r} have the same name: {', '.join(twice)}"
            yield finding("same_button", text, [s.id])
        missing = [
            kind for kind in ("purpose", "shows", "action", "special") if not lines_of(s, kind)
        ]
        if not s.people:
            missing.append("who may open it")
        if missing:
            text = f"the screen {s.name!r} does not say: {', '.join(missing)}"
            yield finding("screen_line_missing", text, [s.id])
    for person in p.people:
        row = at.row_of.get(person.id, [])
        if len(row) > MAX_MAIN_PLACES:
            text = f"the bottom row of {person.name!r} holds {len(row)} screens, at most five fit"
            yield finding("main_places", text, row)


def _paths(p: AppPackage, at: Links) -> Iterable[PackageFinding]:
    screens = {s.id: s for s in p.screens}
    for path in p.paths:
        missing = [k for k in ("what_if", "done_when") if not lines_of(path, k)]
        if len(path.steps) < 2:
            missing.append("two steps")
        if missing:
            text = f"the path {path.name!r} does not say: {', '.join(missing)}"
            yield finding("path_incomplete", text, [path.id])
        for n, (step, following) in enumerate(pairwise(path.steps)):
            if not way_on(at, path, n):
                a, b = step.screen, following.screen
                text = f"the path {path.name!r} goes from {a} to {b} ({step.action!r}), but no action on {a} leads there"
                yield finding("path_step_without_way", text, [a, path.id])
        who = path.people[0] if path.people else ""
        closed = [
            step.screen
            for step in path.steps
            if who and step.screen in screens and who not in screens[step.screen].people
        ]
        if closed:
            text = f"{who} goes the path {path.name!r} but may not open {', '.join(dict.fromkeys(closed))}"
            yield finding("path_person_cannot_open", text, [path.id, *closed])


def _marks(p: AppPackage) -> Iterable[PackageFinding]:
    known = {w.id for w in p.user_words}
    sentences = [as_said(w) for w in p.user_words]
    for place in places(p):
        where = f"{place.target} {place.line}"
        if place.mark == "said" and not set(place.words) & known:
            text = f"{where} is marked as said but names no sentence: {place.text!r}"
            yield finding("said_without_words", text, [place.target])
        estimate = place.kind == "how_many" or (place.target, place.line) == (APP, "name")
        if place.mark == "guess" and not estimate and not place.reason.strip():
            text = f"{where} is a guess without a reason: {place.text!r}"
            yield finding("guess_without_reason", text, [place.target])
        if place.mark != "open":
            for fact in business_facts(place.text):
                if not was_said(fact, sentences):
                    text = f"{where} names {fact!r}, which the person never said: leave it open, with a stand-in"
                    yield finding("invented_fact", text, [place.target])


def _things(p: AppPackage) -> Iterable[PackageFinding]:
    state_words = package_words().state_words
    for thing in p.things:
        empty = [
            name
            for name, there in (
                ("what is remembered about each one", any(d.strip() for d in thing.details)),
                ("how many there are", bool(thing.how_many.strip())),
            )
            if not there
        ]
        if empty:
            text = f"{thing.name!r} does not say: {', '.join(empty)}"
            yield finding("thing_incomplete", text, [thing.id])
        if not thing.states and any(state_words & set(words_of(d)) for d in thing.details):
            text = f"{thing.name!r} remembers a state, but its states are not written"
            yield finding("thing_without_life", text, [thing.id])
        holes = [s.name for s in thing.states if not (s.how.strip() and s.others.strip())]
        if holes:
            text = f"{thing.name!r}: the states {', '.join(holes)} do not say how they come about or what the others see"
            yield finding("state_incomplete", text, [thing.id])


def _messages(p: AppPackage) -> Iterable[PackageFinding]:
    for m in p.messages:
        missing = [n for n in ("when", "text", "opens", "to", "features") if not getattr(m, n)]
        if missing:
            text = f"the message {m.text or m.when!r} does not say: {', '.join(missing)}"
            yield finding("message_incomplete", text, [m.id, *m.features])


def _parts(p: AppPackage) -> Iterable[PackageFinding]:
    app = _missing([line.kind for line in p.app.lines if line.text.strip()], APP_LINES)
    niche = _missing([line.kind for line in p.niche.lines if line.text.strip()], NICHE_LINES)
    if app or niche:
        text = f"nothing is said about: {', '.join([*app, *niche])}"
        yield finding("app_line_missing", text)
    if not any(line.kind == OFFLINE and line.text.strip() for line in p.offline):
        yield finding("app_line_missing", "nothing is said about what works without internet")
    for part in RECORD_LISTS:
        if part in ("rules", "user_words", "open_points"):
            continue
        seen: dict[str, str] = {}
        for record in getattr(p, part):
            name = fold(str(getattr(record, "name", "")))
            if name and name in seen:
                text = f"two {part} have the same name: {record.name!r}"
                yield finding("same_name", text, [seen[name], record.id])
            seen.setdefault(name, record.id)


def run_checks(
    package: AppPackage, offered: Sequence[FeatureDecision] = ()
) -> list[PackageFinding]:
    """Everything that does not hold, in a stable order; empty for a package that is ready."""
    at = links_of(package)
    found = [
        *_features(package, at),
        *_groups(package),
        *_left_out(package),
        *_options(package, offered),
        *_words(package),
        *_figures(package),
        *_people(package),
        *_niche(package),
        *_ids(package),
        *_rules(package),
        *_screens(package, at),
        *_paths(package, at),
        *_marks(package),
        *_things(package),
        *_messages(package),
        *_parts(package),
    ]
    seen: set[tuple[str, str]] = set()
    out: list[PackageFinding] = []
    for f in found:
        if (f.code, f.text) not in seen:
            seen.add((f.code, f.text))
            out.append(f)
    return out


def has_button(screen: ScreenSheet, label: str, to: str) -> bool:
    """Whether something with this name can be touched on the screen, or something else that leads to the same place."""
    wanted = set(stems(label))
    for line in lines_of(screen, "action"):
        if to and to != screen.id and to in line.leads:
            return True
        for text in filter(None, (line.case, line.text)):
            have = set(stems(text))
            if have <= wanted or alike(text, label) >= SAME_BUTTON:
                return True
            # behind a name stands what happens then: that it uses the word of the button proves nothing
            if wanted <= have and (text == line.case or not line.case):
                return True
    return False


def owed_checks(package: AppPackage, buttons: Buttons) -> list[PackageFinding]:
    """What the first writing owes the plan and no later check can know: the buttons the plan put on a screen, because
    a feature written by somebody else names them, and what a state stops and what comes after it."""
    out: list[PackageFinding] = []
    for s in package.screens:
        missing = [label for label, to in buttons.get(s.id, ()) if not has_button(s, label, to)]
        if missing:
            text = f"the screen {s.name!r} lacks buttons the plan put there: {', '.join(missing)}"
            out.append(finding("planned_button_missing", text, [s.id]))
    for thing in package.things:
        silent = [state.name for state in thing.states if not state.then.strip()]
        if silent:
            text = f"{thing.name!r}: the states {', '.join(silent)} do not say what stops, what goes on and what comes next"
            out.append(finding("state_without_next", text, [thing.id]))
    return out


def errors(findings: Iterable[PackageFinding]) -> list[PackageFinding]:
    return [f for f in findings if f.severity == "error"]


__all__ = [
    "MAX_MAIN_PLACES",
    "MIN_CONSEQUENCES",
    "NEEDED_FEATURE_LINES",
    "Buttons",
    "FeatureDecision",
    "errors",
    "finding",
    "has_button",
    "owed_checks",
    "run_checks",
]
