"""Reading the package from the other side (prompt 14, 3.5). A link is stored once, on one record; this module gives the
reverse: the rules of a screen, the screens of a feature, where a screen is reached from, which messages open it, and
everything a record touches. It also walks every line of the package that says something, with the address the approval
page and the edits use. Pure functions, no texts, no model."""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel

from mde_compass.domain.package import (
    PACKAGE_ID_PREFIXES,
    SHORT_LETTER,
    AppPackage,
    FeatureCard,
    Line,
    Mark,
    PathRecord,
    ScreenSheet,
)

ID_IN_TEXT = re.compile(r"\b(?:" + "|".join(PACKAGE_ID_PREFIXES.values()) + r")-\d{3,}\b")
SHORT_IN_TEXT = re.compile(r"\b([A-Z])(\d{1,3})\b")
_PREFIX_OF_LETTER = {letter: prefix for prefix, letter in SHORT_LETTER.items()}
RECORD_LISTS: tuple[str, ...] = tuple(PACKAGE_ID_PREFIXES)
# the parts that are addressed by a name, not by an id
APP, NICHE, OFFLINE, LOOK, GROUPS = "app", "niche", "offline", "look", "groups"
PART_NAMES: tuple[str, ...] = (APP, NICHE, OFFLINE, LOOK, GROUPS)
WAY = "way"  # the line of the offline part that holds for every screen; the others are "offline"
WRITTEN_PARTS: tuple[str, ...] = (APP, NICHE, OFFLINE, LOOK)  # a writer can write their lines again


def records(package: AppPackage) -> dict[str, Any]:
    """Every record with an id, by its id."""
    return {r.id: r for name in RECORD_LISTS for r in getattr(package, name)}


def long_id(text: str) -> str:
    """``F04`` as printed is ``FTR-004``; an id stays as it is; anything else gives ""."""
    text = text.strip()
    if ID_IN_TEXT.fullmatch(text):
        return text
    m = SHORT_IN_TEXT.fullmatch(text)
    prefix = _PREFIX_OF_LETTER.get(m.group(1)) if m else None
    return f"{prefix}-{int(m.group(2)):03d}" if m and prefix else ""


def name_of(record: Any) -> str:
    """What a record is called, in the person's words."""
    for key in ("name", "what", "question", "text", "when", "answer"):
        value = getattr(record, key, "")
        if value:
            return str(value)
    return ""


# ------------------------------------------------------------------------------------------------ the links


@dataclass(frozen=True)
class Way:
    """One way to a screen: from another screen, a message, the bottom row, outside the app or as a first screen."""

    kind: Literal["screen", "message", "main_place", "outside", "first_screen"]
    id: str = ""
    text: str = ""


@dataclass(frozen=True)
class Links:
    screens_of_feature: Mapping[str, list[str]] = field(default_factory=dict)
    rules_of_feature: Mapping[str, list[str]] = field(default_factory=dict)
    messages_of_feature: Mapping[str, list[str]] = field(default_factory=dict)
    paths_of_feature: Mapping[str, list[str]] = field(default_factory=dict)
    things_of_feature: Mapping[str, list[str]] = field(default_factory=dict)
    needed_by: Mapping[str, list[str]] = field(default_factory=dict)
    rules_of_screen: Mapping[str, list[str]] = field(default_factory=dict)
    paths_of_screen: Mapping[str, list[str]] = field(default_factory=dict)
    messages_opening: Mapping[str, list[str]] = field(default_factory=dict)
    ways_to: Mapping[str, list[Way]] = field(default_factory=dict)
    leads_to: Mapping[str, list[str]] = field(default_factory=dict)
    states_of_message: Mapping[str, list[str]] = field(default_factory=dict)  # message -> things
    row_of: Mapping[str, list[str]] = field(
        default_factory=dict
    )  # person -> their bottom row, in order


def _put(table: dict[str, list[Any]], keys: Iterable[str], value: Any) -> None:
    for key in keys:
        if key and value not in table.setdefault(key, []):
            table[key].append(value)


def links_of(package: AppPackage) -> Links:
    t: dict[str, dict[str, list[Any]]] = {name: {} for name in Links.__dataclass_fields__}
    for s in package.screens:
        _put(t["screens_of_feature"], s.features, s.id)
        if s.main_place:
            _put(t["ways_to"], [s.id], Way("main_place", text=str(s.main_place)))
        if s.start:
            _put(t["ways_to"], [s.id], Way("outside", text=s.start))
        for line in s.lines:
            if line.to:
                _put(t["leads_to"], [s.id], line.to)
                if line.to != s.id:
                    _put(t["ways_to"], [line.to], Way("screen", s.id, button_name(line)))
    for r in package.rules:
        _put(t["rules_of_feature"], r.features, r.id)
        _put(t["rules_of_screen"], r.screens, r.id)
    for m in package.messages:
        _put(t["messages_of_feature"], m.features, m.id)
        _put(t["messages_opening"], [m.opens], m.id)
        _put(t["ways_to"], [m.opens], Way("message", m.id, m.when))
    for p in package.paths:
        _put(t["paths_of_feature"], p.features, p.id)
        _put(t["paths_of_screen"], [step.screen for step in p.steps], p.id)
    for thing in package.things:
        _put(t["things_of_feature"], thing.features, thing.id)
        for state in thing.states:
            _put(t["states_of_message"], [state.message], thing.id)
    for f in package.features:
        for thing_id in f.remembers:
            _put(t["things_of_feature"], [f.id], thing_id)
        _put(t["needed_by"], f.needs, f.id)
    for s in main_screens(package):
        _put(t["row_of"], in_row_of(s), s.id)
    for person in package.people:
        _put(t["ways_to"], [person.first_screen], Way("first_screen", person.id, person.name))
    return Links(**t)


Step = Literal["stays", "button", "main_place", "message", "outside", "back", ""]


def way_on(links: Links, path: PathRecord, n: int) -> Step:
    """How one gets from step ``n`` of a path to the next one: by a button on the screen, or without one (the bottom
    row of who walks it, a message, from outside, by going back). "" when nothing leads there: then a button is
    missing."""
    here, there = path.steps[n].screen, path.steps[n + 1].screen
    if here == there:
        return "stays"
    if there in links.leads_to.get(here, []):
        return "button"
    if there in links.row_of.get(next(iter(path.people), ""), []):
        return "main_place"
    kinds = {w.kind for w in links.ways_to.get(there, [])}
    for kind in ("message", "outside"):
        if kind in kinds:
            return kind
    been = {step.screen for step in path.steps[:n]}
    return "back" if there in been or here in links.leads_to.get(there, []) else ""


def touches(package: AppPackage, record_id: str, links: Links | None = None) -> list[str]:
    """Everything that hangs on a record: what has to be looked at again when it changes. One step, not a chain."""
    at = links or links_of(package)
    found: list[str] = []
    record = records(package).get(record_id)

    def add(ids: Iterable[str]) -> None:
        found.extend(i for i in ids if i and i != record_id and i not in found)

    if record is None:
        return found
    if record_id.startswith("FTR-"):
        for table in (
            at.screens_of_feature,
            at.rules_of_feature,
            at.messages_of_feature,
            at.things_of_feature,
            at.paths_of_feature,
            at.needed_by,
        ):
            add(table.get(record_id, []))
        add(record.leads_to)
    elif record_id.startswith("SCR-"):
        add(record.features)
        add(at.rules_of_screen.get(record_id, []))
        add(w.id for w in at.ways_to.get(record_id, []))
    elif record_id.startswith("RUL-"):
        add(record.features)
        add(record.screens)
        add(t for f in record.features for t in at.things_of_feature.get(f, []))
    elif record_id.startswith("ENT-"):
        add(record.features)
        add(s.message for s in record.states)
        add(f.id for f in package.features if record_id in f.remembers)
    elif record_id.startswith("MSG-"):
        add([*record.features, record.opens, *at.states_of_message.get(record_id, [])])
    elif record_id.startswith("ROL-"):
        for name in ("features", "screens", "paths", "rules"):
            add(r.id for r in getattr(package, name) if record_id in r.people)
    elif record_id.startswith("FLW-"):
        add([*record.features, *(s.screen for s in record.steps)])
    elif record_id.startswith("CHK-"):
        add(record.targets)
    return found


# ------------------------------------------------------------------------------------------- every line, with address


@dataclass(frozen=True)
class Place:
    """One text of the package and where it stands: ``target`` + ``line`` is the address of a ``package_action``."""

    target: str
    line: str
    item: Any  # the pydantic record that holds the text; changed in place on a copy
    attr: str = "text"
    mark_attr: str = "mark"
    words_attr: str = "words"
    kind: str = ""
    about: str = ""  # the record it belongs to, in words

    @property
    def text(self) -> str:
        return str(getattr(self.item, self.attr))

    @property
    def mark(self) -> Mark:
        return getattr(self.item, self.mark_attr)

    @property
    def words(self) -> list[str]:
        return list(getattr(self.item, self.words_attr))

    @property
    def reason(self) -> str:
        return str(getattr(self.item, "reason", ""))

    def write(self, text: str, words: Iterable[str]) -> None:
        """The person's own text takes the place of the line: from now on it was said."""
        setattr(self.item, self.attr, text)
        setattr(self.item, self.mark_attr, "said")
        setattr(self.item, self.words_attr, list(dict.fromkeys([*self.words, *words])))
        if hasattr(self.item, "reason"):
            self.item.reason = ""


def _lines(target: str, lines: list[Line], about: str) -> Iterator[Place]:
    """``what_if`` is the first of its kind, ``what_if.1`` the second one."""
    seen: dict[str, int] = {}
    for line in lines:
        n = seen.get(line.kind, 0)
        seen[line.kind] = n + 1
        if line.applies:
            address = f"{line.kind}.{n}" if n else line.kind
            yield Place(target, address, line, kind=line.kind, about=about)


def places(package: AppPackage) -> Iterator[Place]:
    """Every text that says where it comes from, in the order of the fourteen parts."""
    p = package
    if p.app.name:
        yield Place(APP, "name", p.app, "name", "name_mark", "name_words", kind="name")
    yield from _lines(APP, p.app.lines, "")
    yield from _lines(NICHE, p.niche.lines, "")
    for n, c in enumerate(p.niche.follows):
        yield Place(NICHE, f"follows.{n}", c, kind="follows")
    for person in p.people:
        yield Place(person.id, "name", person, "name", kind="name", about=person.name)
        yield from _lines(person.id, person.lines, person.name)
    for g in p.groups:
        if g.answer != "in":
            yield Place(GROUPS, g.group, g, "reason", kind=g.answer)
    for f in p.features:
        yield Place(f.id, "name", f, "name", kind="name", about=f.name)
        yield from _lines(f.id, f.lines, f.name)
    for x in p.not_included:
        yield Place(x.id, "what", x, "what", kind=x.kind, about=x.what)
    for path in p.paths:
        yield Place(path.id, "name", path, "name", kind="name", about=path.name)
        yield from _lines(path.id, path.lines, path.name)
    for r in p.rules:
        yield Place(r.id, "text", r, kind="rule", about=_first_name(p, r.features or r.screens))
    for m in p.messages:
        yield Place(m.id, "text", m, kind="message", about=m.when)
    for t in p.things:
        if t.how_many:
            yield Place(
                t.id, "how_many", t, "how_many", "how_many_mark", kind="how_many", about=t.name
            )
        for n, s in enumerate(t.states):
            yield Place(t.id, f"state.{n}", s, "how", kind="state", about=f"{t.name}: {s.name}")
    for n, service in enumerate(p.services):
        yield Place("services", str(n), service, "used_for", kind="service", about=service.name)
    yield from _lines(OFFLINE, p.offline, "")
    yield from _lines(LOOK, p.look.lines, "")
    for s in p.screens:
        yield Place(s.id, "name", s, "name", kind="name", about=s.name)
        yield from _lines(s.id, s.lines, s.name)


def _first_name(package: AppPackage, ids: list[str]) -> str:
    wanted = ids[0] if ids else ""
    for record in (*package.features, *package.screens):
        if record.id == wanted:
            return record.name
    return ""


def plain(text: str, names: Mapping[str, str]) -> str:
    """The text as the page shows it: an id of ours inside it is the name of what it means."""
    return ID_IN_TEXT.sub(lambda m: names.get(m.group(0), ""), text).strip()


def place_at(package: AppPackage, target: str, line: str) -> Place | None:
    """The text an address of the approval page means. A record without a line means its main text."""
    first: Place | None = None
    for place in places(package):
        if place.target != target:
            continue
        if place.line == line:
            return place
        first = first or place
    return first if not line else None


# ------------------------------------------------------------------------------------------------ what is used


def walk(value: Any) -> Iterator[tuple[str, Any]]:
    """``(field name, value)`` of everything inside a model, a list or a plain value."""
    if isinstance(value, BaseModel):
        for name in type(value).model_fields:
            child = getattr(value, name)
            yield name, child
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            if isinstance(child, BaseModel):
                yield from walk(child)


def used_words(package: AppPackage) -> set[str]:
    """The sentences of the person that some line outside part 14 rests on."""
    used: set[str] = set()
    for part in type(package).model_fields:
        if part in ("user_words", "findings"):
            continue
        for name, value in walk(getattr(package, part)):
            if name in ("words", "name_words"):
                used.update(value)
    return used


def in_row_of(screen: ScreenSheet) -> list[str]:
    """The people who have this screen at the bottom of theirs."""
    if not screen.main_place:
        return []
    return [p for p in screen.main_for if p in screen.people] or screen.people


def main_screens(package: AppPackage) -> list[ScreenSheet]:
    """Every screen of a bottom row, by its place. Whose row it is says ``Links.row_of``."""
    return sorted((s for s in package.screens if s.main_place), key=lambda s: s.main_place)


def home_screen(package: AppPackage) -> ScreenSheet | None:
    """Where the app stands when nothing else is said: the first main place, else a person's first screen, else the
    first screen there is."""
    main = main_screens(package)
    if main:
        return main[0]
    first = {p.first_screen for p in package.people}
    return next((s for s in package.screens if s.id in first), next(iter(package.screens), None))


def lines_of(record: FeatureCard | ScreenSheet | Any, kind: str) -> list[Line]:
    return [line for line in record.lines if line.kind == kind and line.applies]


def button_name(line: Line) -> str:
    """What stands on the thing one can touch: ``case`` holds the name and ``text`` what happens then; when there is
    nothing more to say than the name, it stands alone in ``text``."""
    return line.case or line.text


__all__ = [
    "APP",
    "GROUPS",
    "ID_IN_TEXT",
    "LOOK",
    "NICHE",
    "OFFLINE",
    "PART_NAMES",
    "RECORD_LISTS",
    "WAY",
    "WRITTEN_PARTS",
    "Links",
    "Place",
    "Way",
    "button_name",
    "home_screen",
    "in_row_of",
    "lines_of",
    "links_of",
    "long_id",
    "main_screens",
    "name_of",
    "place_at",
    "places",
    "plain",
    "records",
    "touches",
    "used_words",
    "walk",
    "way_on",
]
