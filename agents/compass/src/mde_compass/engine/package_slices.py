"""Cutting the package into pieces that one writer can finish (prompt 14, 3.5), and what each writer gets to read.

A slice is a few features of neighbouring groups with their screens and the things they own; one more slice is the
frame: the people, the main paths, the look and what works without internet. Every record is written by exactly one
slice. The same slices are used again for the one repair and for edits: then the writer also sees the lines as they
stand and what is wrong with them."""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from itertools import pairwise
from typing import Any

from mde_compass.domain.package import AppPackage, Line, Marked, ScreenSheet, Thing
from mde_compass.engine.package_links import (
    APP,
    LOOK,
    NICHE,
    OFFLINE,
    WAY,
    WRITTEN_PARTS,
    button_name,
    lines_of,
    links_of,
    records,
    way_on,
)
from mde_compass.engine.package_wire import PackageSliceInput, row, table

# How many rows a record costs its writer, roughly. A slice of 70 rows stays under the output cap of the call.
MAX_ROWS = 70
_FEATURE, _SCREEN, _THING, _LIFE, _PERSON, _PATH = 14, 8, 2, 5, 6, 3
MAX_LABELS = 10  # so many buttons of a screen are named to the other writers


@dataclass
class Slice:
    features: list[str] = field(default_factory=list)
    screens: list[str] = field(default_factory=list)
    things: list[str] = field(default_factory=list)
    people: list[str] = field(default_factory=list)
    paths: list[str] = field(default_factory=list)
    frame: bool = False  # it also writes the look and what works without internet

    @property
    def ids(self) -> list[str]:
        return [*self.features, *self.screens, *self.things, *self.people, *self.paths]

    @property
    def allowed(self) -> list[str]:
        return [*self.ids, *(WRITTEN_PARTS if self.frame else ())]


def cut(
    package: AppPackage, things: Mapping[str, tuple[str, bool]], max_rows: int = MAX_ROWS
) -> list[Slice]:
    """The slices of a whole package. ``things`` says which group's writer describes a thing and whether it has a life."""
    home: dict[str, str] = {}  # screen or thing -> the feature whose writer writes it
    features = {f.id: f for f in package.features}
    for s in package.screens:
        own = [f for f in s.features if f in features and features[f].group == s.group]
        home[s.id] = next(iter(own or s.features), next(iter(features), ""))
    for t in package.things:
        group = things.get(t.id, ("", False))[0]
        inside = [f.id for f in package.features if f.group == group]
        home[t.id] = next(iter(inside), next(iter(features), ""))
    slices: list[Slice] = []
    used = max_rows + 1
    for f in package.features:
        screens = [s.id for s in package.screens if home[s.id] == f.id]
        mine = [t for t in package.things if home[t.id] == f.id]
        cost = _FEATURE + _SCREEN * len(screens)
        cost += sum(_THING + _LIFE * things.get(t.id, ("", False))[1] for t in mine)
        if used + cost > max_rows:
            slices.append(Slice())
            used = 0
        slices[-1].features.append(f.id)
        slices[-1].screens += screens
        slices[-1].things += [t.id for t in mine]
        used += cost
    frame = Slice(people=[p.id for p in package.people], frame=True)
    used = _PERSON * len(frame.people) + _PERSON
    slices.append(frame)
    for path in package.paths:
        if used + _PATH > max_rows:
            slices.append(Slice())
            used = 0
        slices[-1].paths.append(path.id)
        used += _PATH
    return slices


def slices_of(slices: Sequence[Slice], package: AppPackage, targets: Iterable[str]) -> list[int]:
    """The slices a finding concerns: who wrote the record. A rule or a message belongs to the writer of its first
    feature; the parts without records, what is left out and a finding that names nothing belong to the frame."""
    at = records(package)
    owner = {i: n for n, s in enumerate(slices) for i in s.ids}
    frame = next((n for n, s in enumerate(slices) if s.frame), 0)
    found: list[int] = []
    for target in targets:
        if target in WRITTEN_PARTS or target.startswith("NIN-"):
            found.append(frame)
            continue
        record = at.get(target)
        ids = [target]
        if target not in owner and record is not None:
            ids = [*getattr(record, "features", []), *getattr(record, "targets", [])][:1]
        found += [owner[i] for i in ids if i in owner]
    return list(dict.fromkeys(found)) or [frame]


# ---------------------------------------------------------------------------------------- what a writer reads


@dataclass(frozen=True)
class Background:
    """What stays the same for every writer."""

    project_card: str = ""
    user_words: str = ""
    facts: str = ""
    look: str = ""
    switches: str = ""
    things: Mapping[str, tuple[str, bool]] = field(default_factory=dict)
    states: Mapping[str, Sequence[str]] = field(default_factory=dict)  # as planned, thing -> names
    # as planned, screen -> (name, where it leads)
    buttons: Mapping[str, Sequence[tuple[str, str]]] = field(default_factory=dict)


def _ids(ids: Iterable[str]) -> str:
    return " ".join(ids)


def _bottom(package: AppPackage) -> dict[str, str]:
    """Screen -> its place in the bottom row of each person who has it there: ``1 ROL-001, 2 ROL-002``."""
    out: dict[str, list[str]] = {}
    for person, screens in links_of(package).row_of.items():
        for n, screen in enumerate(screens, 1):
            out.setdefault(screen, []).append(f"{n} {person}")
    return {screen: ", ".join(where) for screen, where in out.items()}


def plan_text(
    package: AppPackage,
    states: Mapping[str, Sequence[str]] | None = None,
    bottom: Mapping[str, str] | None = None,
) -> str:
    """The names of everything with their ids: ``id | name | group | place``; a thing with the names of its states."""
    planned = states or {}
    lines = [row(p.id, p.name, "", "") for p in package.people]
    lines += [row(f.id, f.name, f.group, "") for f in package.features]
    at = _bottom(package) if bottom is None else bottom
    lines += [row(s.id, s.name, s.group, at.get(s.id, "")) for s in package.screens]
    for t in package.things:
        names = [s.name for s in t.states] or planned.get(t.id, ())
        lines.append(row(t.id, t.name, "", "", f"states: {', '.join(names)}" if names else ""))
    for path in package.paths:
        lines.append(row(path.id, path.name, _ids(step.screen for step in path.steps), ""))
    return table(lines)


def buttons_text(package: AppPackage, planned: Mapping[str, Sequence[tuple[str, str]]]) -> str:
    """What can be touched on every screen, by name, for writers who do not see each other's screens: as it stands,
    before the first writing as it is planned."""
    lines: list[str] = []
    for s in package.screens:
        names = [button_name(x) for x in lines_of(s, "action")] or [
            name for name, _ in planned.get(s.id, ())
        ]
        if names:
            lines.append(row(s.id, "; ".join(names[:MAX_LABELS])))
    return table(lines)


def ways(
    package: AppPackage,
    screens: Collection[str],
    planned: Mapping[str, Sequence[tuple[str, str]]] | None = None,
) -> list[tuple[str, str, str, str]]:
    """The steps of the main paths that start on one of these screens and lead to another one, with how one gets
    there. Only what nothing else leads to needs a button; a button of the plan is one, also before it is written. The
    bottom row counts where one has it in front of one: on its own places, or on the way back to one."""
    links = links_of(package)
    buttons = {(s, to): name for s, rows in (planned or {}).items() for name, to in rows}
    out: dict[tuple[str, str], tuple[str, str]] = {}
    for path in package.paths:
        places = links.row_of.get(next(iter(path.people), ""), [])
        for n, (a, b) in enumerate(pairwise(path.steps)):
            if a.screen in screens and a.screen != b.screen:
                named = buttons.get((a.screen, b.screen))
                if named:
                    out.setdefault((a.screen, b.screen), (named, "button"))
                    continue
                by: str = way_on(links, path, n) or "button"
                if by == "main_place":
                    been = {step.screen for step in path.steps[:n]}
                    by = "bottom row" if a.screen in places or b.screen in been else "button"
                out.setdefault((a.screen, b.screen), (a.action, by))
    return [(a, b, action, by) for (a, b), (action, by) in out.items()]


def _line_rows(target: str, lines: Iterable[Line]) -> list[str]:
    return [
        row(target, x.kind, x.case, x.text, _mark(x), _ids(x.leads)) for x in lines if x.applies
    ]


def _mark(item: Marked) -> str:
    return " ".join([item.mark, *item.words])


def _life(thing: Thing) -> list[str]:
    out: list[str] = []
    if thing.details:
        out.append(row(thing.id, "details", "", ", ".join(thing.details), _mark(thing), ""))
    if thing.how_many:
        out.append(row(thing.id, "how_many", "", thing.how_many, thing.how_many_mark, ""))
    for s in thing.states:
        text = f"how: {s.how} others: {s.others} then: {s.then}"
        out.append(row(thing.id, "state", s.name, text, _mark(s), s.message))
    return out


def current_lines(package: AppPackage, piece: Slice) -> str:
    """The lines of a slice as they stand, with the rules and messages of its features and screens."""
    at = records(package)
    out: list[str] = []
    if piece.frame:
        out += _line_rows(APP, package.app.lines) + _line_rows(NICHE, package.niche.lines)
        out += _line_rows(LOOK, package.look.lines) + _line_rows(OFFLINE, package.offline)
        for n in package.not_included:
            out.append(row(n.id, "instead", n.what, n.instead, _mark(n), ""))
            out.append(row(n.id, "falls_away", n.what, "; ".join(n.falls_away), _mark(n), ""))
    for i in piece.ids:
        record: Any = at.get(i)
        if record is None:
            continue
        if isinstance(record, ScreenSheet):
            out.append(row(i, "start", "", record.start or "-", record.mark, ""))
            out.append(row(i, "people", "", _ids(record.people), record.mark, ""))
        out += _life(record) if isinstance(record, Thing) else _line_rows(i, record.lines)
    mine = {*piece.features, *piece.screens}
    for r in package.rules:
        if mine & {*r.features, *r.screens}:
            places = f"{_ids(r.features)} {_ids(r.screens)}"
            figures = ", ".join(f"{f.value} {f.unit}" for f in r.figures)
            more = [
                f"figures: {figures}" if figures else "",
                f"except: {r.exceptions}" * bool(r.exceptions),
            ]
            out.append(row(r.id, "rule", places, r.text, _mark(r), "; ".join(filter(None, more))))
    for m in package.messages:
        if mine & {*m.features, m.opens}:
            to = f"{m.opens}; to {_ids(m.to)} ({m.to_whom}); switch: {m.switch or 'none'}"
            out.append(row(m.id, "message", m.when, m.text, _mark(m), to))
    return table(out)


def slice_input(
    package: AppPackage,
    piece: Slice,
    background: Background,
    *,
    issues: Sequence[str] = (),
    request: str = "",
    current: bool = False,
) -> PackageSliceInput:
    at = records(package)
    links = links_of(package)
    bottom = _bottom(package)
    features = [at[i] for i in piece.features if i in at]
    screens = [at[i] for i in piece.screens if i in at]
    paths = [at[i] for i in piece.paths if i in at]
    return PackageSliceInput(
        language=package.language,
        project_card=background.project_card,
        user_words=background.user_words,
        facts=background.facts,
        plan=plan_text(package, background.states, bottom),
        buttons=buttons_text(package, background.buttons),
        one_way=next((x.text for x in package.offline if x.kind == WAY), ""),
        not_included=table(
            row(n.what, n.kind, ", ".join(n.also_called)) for n in package.not_included
        ),
        rules=table(
            row(
                r.id,
                f"{r.text} ({r.exceptions})" if r.exceptions else r.text,
                _ids(r.features),
                _ids(r.screens),
            )
            for r in package.rules
        ),
        switches=background.switches,
        features=table(
            row(
                f.id,
                f.group,
                f.name,
                f.mark,
                _ids(f.words),
                _ids(f.people),
                _ids(links.screens_of_feature.get(f.id, [])),
                next((x.text for x in lines_of(f, "sentence")), ""),
            )
            for f in features
        ),
        screens=table(
            row(
                s.id,
                s.group,
                s.name,
                _ids(s.people),
                _ids(s.features),
                bottom.get(s.id, ""),
                s.start,
            )
            for s in screens
        ),
        things=table(
            row(i, at[i].name, "yes" if background.things.get(i, ("", False))[1] else "no")
            for i in piece.things
            if i in at
        ),
        people=table(row(i, at[i].name, at[i].first_screen) for i in piece.people if i in at),
        paths=table(
            row(
                p.id,
                p.name,
                _ids(p.people),
                "; ".join(f"{step.screen} {step.action}" for step in p.steps),
            )
            for p in paths
        ),
        ways=table(row(*way) for way in ways(package, piece.screens, background.buttons)),
        look=(background.look or "-") if piece.frame else "",
        current=current_lines(package, piece) if current else "",
        request=request,
        issues=table(f"{n}. {text}" for n, text in enumerate(issues, 1)),
    )


__all__ = [
    "MAX_ROWS",
    "Background",
    "Slice",
    "buttons_text",
    "current_lines",
    "cut",
    "plan_text",
    "slice_input",
    "slices_of",
    "ways",
]
