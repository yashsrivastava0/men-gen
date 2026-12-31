"""The outline becomes the skeleton of the package, and the skeleton becomes the pieces the calls write (D-285).

The outline call proposes; here code makes sure of what everything else stands on: the person's features and groups as they
are, a screen for every feature, a feature for every screen, a path, a person, an answer for each of the ten areas, and at
most five added features, none of them refused.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any

from mde_compass.domain.package import (
    APP_LINES,
    PAYMENTS,
    RECORD_LISTS,
    AppPart,
    AreaAnswer,
    Consequence,
    FeatureCard,
    FeatureGroupRecord,
    LifeState,
    Line,
    NichePart,
    NotIncluded,
    Package,
    PathRecord,
    ScreenSheet,
    ThingRecord,
)
from mde_compass.engine import fixed_cards
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_join as join
from mde_compass.engine.package_base import WriteInput
from mde_compass.engine.package_checks import names_it
from mde_compass.engine.package_details import MAX_SCREENS_BUILT, on_screen_text
from mde_compass.engine.package_marks import supported
from mde_compass.engine.package_text import areas, fold, t
from mde_compass.engine.package_wire import (
    ROOM,
    AreaIn,
    Chosen,
    FeatureIn,
    GroupIn,
    MessageOut,
    OutlineInput,
    OutlineOutput,
    PlanPath,
    PlanScreen,
    PlanThing,
    SharedPlan,
    Todo,
    blocks,
)

MAX_ADDED = 3
MAX_FEATURES = 6  # a bigger group is split
MAX_SCREENS = 9  # and so is one with many screens
SPLIT_SHARED = 10  # from here the shared call runs as two, side by side


@dataclass
class Plan:
    """The skeleton: numbers and names stand, nothing is told yet."""

    pack: Package
    to: dict[str, list[str]] = field(default_factory=dict)  # screen -> where one can go
    added: dict[str, str] = field(default_factory=dict)  # added feature -> the one that needs it


def left_out_rows(pack: Package) -> list[str]:
    return blocks(
        f"{n.id} | {t('en', f'kind.{n.kind}')} | {n.what}"
        + (f" | also called: {', '.join(n.also_called)}" if n.also_called else "")
        + (f" | {n.why}" if n.why else "")
        for n in pack.not_included
    )


def word_rows(pack: Package) -> list[str]:
    return blocks(f"{u.id} | {u.asked or '-'} | {u.text}" for u in pack.words if not u.no_place)


def look_rows(pack: Package) -> list[str]:
    look = pack.look
    rows = [
        f"{name}: {c.label} {c.own_words}".strip() + f" ({c.mark}, {c.strength})"
        for name, c in (
            ("style", look.style),
            ("colours", look.colours),
            ("main screen", look.main_screen),
            ("an app they like", look.liked_app),
        )
        if c.label or c.own_words
    ]
    if look.sketch is not None and look.sketch.places:
        rows.append(
            f"places at the bottom in the picture they saw: {', '.join(look.sketch.places)}"
        )
    return blocks(rows)


def feature_in(pack: Package, f: FeatureCard) -> FeatureIn:
    group = next((g for g in pack.groups if g.id == f.group), None)
    return FeatureIn(
        id=f.id,
        name=f.name,
        group=f.group,
        area=group.area if group else "",
        mark=f.mark,
        words=list(f.words),
        sentence=f.sentence.text if f.sentence.filled() else f.reason,
    )


def screen_budget(features: int) -> tuple[int, int]:
    """How many screens an app with this many chosen features comes to. Without a figure the same answers gave 10
    screens in one run and 19 in the next."""
    low = min(features + 6, MAX_SCREENS_BUILT - 8)
    high = min(features * 3 // 2 + 9, MAX_SCREENS_BUILT)
    return low, max(high, low + 3)


def outline_input(inp: WriteInput) -> OutlineInput:
    pack = inp.package
    return OutlineInput(
        language=pack.language,
        areas=[AreaIn(id=a.id, means=a.means) for a in areas()],
        chosen=_chosen(pack),
        left_out=left_out_rows(pack),
        look=look_rows(pack),
        known=blocks([*fixed_cards.decided_rows(pack), *inp.known]),
        words=word_rows(pack),
        keep=blocks(
            f"{r.id} {r.model_dump_json(exclude_defaults=True)}" for r in _edited(inp.before)
        ),
        screens="{} to {}".format(*screen_budget(len(pack.features))),
    )


def _chosen(pack: Package) -> list[Chosen]:
    out = [Chosen(groups=[GroupIn(id=g.id, name=g.name, area=g.area) for g in pack.groups])]
    size = 0
    for f in (feature_in(pack, f) for f in pack.features):
        length = len(json.dumps(f.model_dump(mode="json"), ensure_ascii=False)) + 2
        if size + length > ROOM - 2000 and out[-1].features:
            out.append(Chosen())
            size = 0
        out[-1].features.append(f)
        size += length
    return out


def _edited(before: Package | None) -> list[Any]:
    if before is None:
        return []
    return [r for r in before.records() if getattr(r, "edited", False) and r.id[0] in "WPRMTVS"]


# ------------------------------------------------------------------------------------------------ the skeleton
def make_plan(inp: WriteInput, out: OutlineOutput, numbers: join.Numbers) -> Plan:
    pack = numbers.pack
    plan = Plan(pack=pack)
    # an old number the call was given means the record that has it (a group, a record changed by hand)
    out = join.renumber(out, _new_numbers(pack, out, numbers, plan))
    _groups(pack, out, numbers)
    decided = pack.app
    pack.app = AppPart()
    for name in APP_LINES:
        setattr(pack.app, name, join.line(getattr(out.app, name)))
    # the phones are asked or assumed by code; how paying works is the person's answer, else what the model read
    pack.app.platform = decided.platform or "both"
    pack.app.payment = decided.payment or (out.app.payment if out.app.payment in PAYMENTS else "")
    pack.niche = NichePart(
        who=join.line(out.niche.who),
        situation=join.line(out.niche.situation),
        gap=join.line(out.niche.gap),
        consequences=[
            Consequence(**join.line(c).model_dump(), points=list(c.points))
            for c in out.niche.consequences
            if c.text.strip()
        ],
    )
    keep_said(pack, inp.before)
    pack.people = [join.person(w, w.id) for w in _once(out.people)]
    _screens(out, plan, numbers)
    pack.rules = [join.rule(r, r.id) for r in _once(out.rules) if r.text.strip()]
    pack.messages = [join.message(m, m.id) for m in _once(out.messages) if m.when.strip()]
    pack.things = [
        ThingRecord(
            id=x.id, name=x.name, states=[LifeState(name=s, how="") for s in x.states if s.strip()]
        )
        for x in _once(out.things)
    ]
    _paths(pack, out, numbers)
    _areas(pack, out)
    _left_out(pack, out, numbers)
    _keep_edited(pack, inp.before)
    join.drop_dangling(pack)
    return plan


def _once(rows: Sequence[Any]) -> list[Any]:
    seen: set[str] = set()
    good: list[Any] = []
    for r in rows:
        number = r.id
        if number and number not in seen:
            seen.add(number)
            good.append(r)
    return good


def _new_numbers(
    pack: Package, out: OutlineOutput, numbers: join.Numbers, plan: Plan
) -> dict[str, str]:
    refs: dict[str, str] = {}
    known = {f.id for f in pack.features}
    names = {fold(f.name) for f in pack.features}
    refused = [n for n in pack.not_included if n.kind == "refused"]
    groups = {g.id for g in pack.groups}
    for g in out.groups:
        same = next((x for x in pack.groups if fold(x.name) == fold(g.name)), None)
        if g.id not in groups:
            refs[g.id] = same.id if same else numbers.give("G", g.name or g.id)
    for a in out.adds:
        name = a.name.strip()
        taken = any(
            names_it(name, x) for n in refused for x in (n.what, *n.also_called) if x.strip()
        )
        if (
            not name
            or a.id in known
            or fold(name) in names
            or taken
            or len(plan.added) >= MAX_ADDED
        ):
            continue
        names.add(fold(name))
        number = numbers.give("F", name)
        refs[a.id] = number
        group = next((g.id for g in out.groups if a.id in g.features), "")
        pack.features.append(
            FeatureCard(
                id=number, name=name, group=group, mark="guess", reason=a.reason.strip(), added=True
            )
        )
        plan.added[number] = a.needed_by if a.needed_by in known else ""
    rows = (
        ("W", out.people, "name"),
        ("S", out.screens, "name"),
        ("R", out.rules, "text"),
        ("M", [m for m in out.messages if not on_screen_text(m.when, m.text, "")], "when"),
        ("T", out.things, "name"),
        ("P", out.paths, "name"),
    )
    for kind, records, key in rows:
        for r in records:
            if r.id and r.id not in refs and getattr(r, key).strip():
                refs[r.id] = numbers.give(kind, getattr(r, key))
    return refs


def _groups(pack: Package, out: OutlineOutput, numbers: join.Numbers) -> None:
    """The person's groups stay; a feature without one goes where the outline or its area puts it."""
    label = {a.id: a.name(pack.language) for a in areas()}
    known = {g.id: g for g in pack.groups}
    for g in _once(out.groups):
        old = known.get(g.id)
        if old is None:
            old = FeatureGroupRecord(
                id=g.id, name=str(g.name.strip() or label.get(g.area) or g.id), area=g.area
            )
            known[g.id] = old
            pack.groups.append(old)
        if old.area not in label:
            old.area = g.area if g.area in label else ""
    home = {f: g.id for g in out.groups for f in g.features if g.id in known}
    for f in pack.features:
        if f.group not in known:
            f.group = home.get(f.id, "")
        if f.group not in known:
            group = next((g for g in pack.groups if g.area == floor.DEFAULT_AREA), None)
            if group is None:
                name = label[floor.DEFAULT_AREA]
                group = FeatureGroupRecord(
                    id=numbers.give("G", name), name=name, area=floor.DEFAULT_AREA
                )
                pack.groups.append(group)
                known[group.id] = group
            f.group = group.id
    used = {f.group for f in pack.features}
    pack.groups = [g for g in pack.groups if g.id in used]


def _screens(out: OutlineOutput, plan: Plan, numbers: join.Numbers) -> None:
    pack = plan.pack
    group_of = {f.id: f.group for f in pack.features}
    groups = {g.id for g in pack.groups}
    places: set[tuple[int, str]] = set()  # each kind of person has a row of places of its own
    for s in _once(out.screens):
        if len(pack.screens) >= MAX_SCREENS_BUILT:
            break
        mine = [f for f in dict.fromkeys(s.features) if f in group_of]
        if not mine:
            mine = [f.id for f in pack.features if f.group == s.group][:1]
        if not mine or not s.name.strip():
            continue
        row = {(s.main_place, who) for who in s.people or [w.id for w in pack.people]}
        place = s.main_place if 1 <= s.main_place <= 5 and not row & places else 0
        places |= row if place else set()
        pack.screens.append(
            ScreenSheet(
                id=s.id,
                name=s.name.strip(),
                group=s.group if s.group in groups else group_of[mine[0]],
                main_place=place,
                people=list(s.people),
                features=mine,
                purpose=Line(text=s.goal.strip()),
            )
        )
        plan.to[s.id] = list(s.to)
    covered = {f for s in pack.screens for f in s.features}
    for f in pack.features:
        if f.id in covered:
            continue
        number = numbers.give("S", f.name)
        frm = next((s for s in pack.screens if s.group == f.group), None) or next(
            iter(pack.screens), None
        )
        pack.screens.append(
            ScreenSheet(
                id=number,
                name=f.name,
                group=f.group,
                features=[f.id],
                people=list(f.people),
                purpose=Line(text=t(pack.language, "floor.goal", name=f.name)),
            )
        )
        plan.to[number] = []
        if frm is not None:
            plan.to[frm.id].append(number)
    for s in pack.screens:  # somebody opens every screen: those of its group, else everybody
        near = [w for x in pack.screens if x.group == s.group for w in x.people]
        s.people = s.people or list(dict.fromkeys(near)) or [w.id for w in pack.people]
    there = {s.id for s in pack.screens}
    for number, to in plan.to.items():
        plan.to[number] = [x for x in dict.fromkeys(to) if x in there and x != number]


def _paths(pack: Package, out: OutlineOutput, numbers: join.Numbers) -> None:
    there = {s.id for s in pack.screens}
    for p in _once(out.paths):
        walked = [s for s in p.screens if s in there]
        if walked and p.name.strip():
            pack.paths.append(
                PathRecord(id=p.id, name=p.name.strip(), people=list(p.people), screens=walked)
            )
    met = {s for p in pack.paths for s in p.screens}
    for g in pack.groups:  # a screen the outline forgot is met on the way through its group
        rest = [s.id for s in pack.screens if s.group == g.id and s.id not in met]
        if not rest:
            continue
        home = next(
            (p for p in pack.paths if any(s in p.screens for s in _screens_of(pack, g.id))), None
        )
        if home is None:
            name = t(pack.language, "floor.path", group=g.name)
            pack.paths.append(PathRecord(id=numbers.give("P", name), name=name, screens=rest))
        else:
            home.screens += rest


def _screens_of(pack: Package, group: str) -> list[str]:
    return [s.id for s in pack.screens if s.group == group]


def _areas(pack: Package, out: OutlineOutput) -> None:
    used = {g.area for g in pack.groups}
    said = {a.area: a for a in out.areas}
    for area in areas():
        given = said.get(area.id)
        if area.id in used:
            pack.areas.append(AreaAnswer(area=area.id, state="in"))
        elif given is not None and (given.state != "in" or given.reason.strip()):
            pack.areas.append(
                AreaAnswer(area=area.id, state=given.state, reason=given.reason.strip())
            )
        elif given is not None:
            pack.areas.append(AreaAnswer(area=area.id, state="in"))
        else:
            reason = t(pack.language, "floor.area_reason")
            pack.areas.append(AreaAnswer(area=area.id, state="not_needed", reason=reason))


def _left_out(pack: Package, out: OutlineOutput, numbers: join.Numbers) -> None:
    """What the no means for the app; a sentence that stands there already is the person's and stays. A no that stood
    only in their own words becomes an entry, when the sentence it points to really speaks of it."""
    said = {u.id: u for u in pack.words}
    for note in out.left_out:
        entry = next((n for n in pack.not_included if n.id == note.id), None)
        if entry is None and join.IS_NEW.match(note.id) and note.what.strip():
            what = note.what.strip()
            words = [w for w in dict.fromkeys(note.words) if w in said]
            known = [x for n in pack.not_included for x in (n.what, *n.also_called)]
            built = any(
                names_it(f.name, what) for f in pack.features
            )  # they chose it: the card decides
            if (
                built
                or any(names_it(what, x) or names_it(x, what) for x in known if x.strip())
                or not supported(what, [said[w] for w in words], pack.language)
            ):
                continue
            entry = NotIncluded(
                id=numbers.give("N", what), what=what, kind="refused", mark="said", words=words
            )
            entry.also_called = [x.strip() for x in note.also_called if x.strip()][:3]
            pack.not_included.append(entry)
        if entry is None or entry.edited:
            continue
        entry.instead = entry.instead or note.instead.strip()
        entry.falls_away = entry.falls_away or [x.strip() for x in note.falls_away if x.strip()]


def keep_said(pack: Package, before: Package | None) -> None:
    """The parts without numbers have no "changed by hand": what the person said there stands when all is written again."""
    if before is None or not before.written:
        return
    for name in ("app", "niche"):
        old, new = getattr(before, name), getattr(pack, name)
        for key in type(old).model_fields:
            row = getattr(old, key)
            if isinstance(row, Line) and _said(row):
                setattr(new, key, row.model_copy(deep=True))
    have = {fold(x.text) for x in pack.offline}
    pack.offline += [
        x.model_copy(deep=True) for x in before.offline if _said(x) and fold(x.text) not in have
    ]
    if _said(before.pretend_world):
        pack.pretend_world = before.pretend_world.model_copy(deep=True)


def _said(row: Line) -> bool:
    return row.mark == "said" and row.filled()


def _keep_edited(pack: Package, before: Package | None) -> None:
    """A record the person changed by hand comes back as it was, also when the outline forgot it."""
    for rec in _edited(before):
        name = RECORD_LISTS[rec.id[0]]
        rows = getattr(pack, name)
        at = next((i for i, r in enumerate(rows) if r.id == rec.id), None)
        copy = rec.model_copy(deep=True)
        if at is None:
            rows.append(copy)
        else:
            rows[at] = copy


# ------------------------------------------------------------------------------------------------ the pieces
def plan_rows(pack: Package, to: dict[str, list[str]] | None = None) -> list[str]:
    """Every number of the package with its name: what a call may point to."""
    rows: list[str] = []
    rows += [f"{w.id} | person | {w.name}: {w.who.text}" for w in pack.people]
    rows += [f"{g.id} | group | {g.name} ({g.area})" for g in pack.groups]
    rows += [f"{f.id} | feature | {f.name} | {f.group}" for f in pack.features]
    for s in pack.screens:
        lead = (to or {}).get(s.id) or [a.to for a in s.does if a.to]
        place = f" | main place {s.main_place}" if s.main_place else ""
        go = f" | leads to {', '.join(dict.fromkeys(lead))}" if lead else ""
        rows.append(f"{s.id} | screen | {s.name} | {', '.join(s.features)}{place}{go}")
    rows += [
        f"{r.id} | rule ({r.mark}) | {r.text} | {', '.join([*r.features, *r.screens])}"
        for r in pack.rules
    ]
    rows += [
        f"{m.id} | message | {m.when} | to {m.to} | opens {m.opens or '-'}"
        + (f' | "{m.text}"' if m.text else "")
        for m in pack.messages
    ]
    rows += [
        f"{x.id} | thing | {x.name}"
        + (f" | states: {', '.join(s.name for s in x.states)}" if x.states else "")
        for x in pack.things
    ]
    rows += [f"{p.id} | path | {p.name} | {' > '.join(p.screens)}" for p in pack.paths]
    rows += [f"{v.id} | service | {v.name}" for v in pack.services]
    return blocks(rows)


def app_rows(pack: Package) -> list[str]:
    rows = [
        f"{n}: {line.text} ({line.mark})"
        for n in APP_LINES
        if (line := getattr(pack.app, n)).filled()
    ]
    rows += fixed_cards.decided_rows(pack)
    rows += [
        f"niche, {n}: {getattr(pack.niche, n).text}"
        for n in ("who", "situation", "gap")
        if getattr(pack.niche, n).filled()
    ]
    rows += [
        f"niche, follows from it: {c.text} ({', '.join(c.points)})" for c in pack.niche.consequences
    ]
    return blocks(rows)


def screen_in(s: ScreenSheet, to: Sequence[str]) -> PlanScreen:
    return PlanScreen(
        id=s.id,
        name=s.name,
        group=s.group,
        main_place=s.main_place,
        features=list(s.features),
        people=list(s.people),
        goal=s.purpose.text,
        to=list(to),
    )


def slices(plan: Plan) -> list[Todo]:
    """Which call writes what. Each feature and each screen stands in exactly one piece; a big group is split, a group
    of one feature goes together with its neighbour."""
    pack = plan.pack
    parts: list[list[FeatureCard]] = []
    for g in pack.groups:
        mine = [f for f in pack.features if f.group == g.id and not f.edited]
        if mine:
            parts += _split(pack, mine)
    joined: list[list[FeatureCard]] = []
    for part in parts:
        alone = joined and (len(part) == 1 or len(joined[-1]) == 1)
        if alone and _fits(pack, [*joined[-1], *part]):
            joined[-1] = [*joined[-1], *part]
        else:
            joined.append(part)
    out: list[Todo] = []
    taken: set[str] = set()
    for part in joined:
        mine_ids = {f.id for f in part}
        todo = Todo(features=[feature_in(pack, f) for f in part])
        for s in pack.screens:
            if s.id not in taken and not s.edited and mine_ids & set(s.features):
                taken.add(s.id)
                todo.screens.append(screen_in(s, plan.to.get(s.id, [])))
        out.append(todo)
    rest = [s for s in pack.screens if s.id not in taken and not s.edited]
    if rest:  # screens that serve only features the person wrote by hand
        out.append(Todo(screens=[screen_in(s, plan.to.get(s.id, [])) for s in rest]))
    return out


def _count(pack: Package, part: Sequence[FeatureCard]) -> int:
    ids = {f.id for f in part}
    return sum(1 for s in pack.screens if ids & set(s.features))


def _fits(pack: Package, part: Sequence[FeatureCard]) -> bool:
    return len(part) <= MAX_FEATURES and _count(pack, part) <= MAX_SCREENS


def _split(pack: Package, part: list[FeatureCard]) -> list[list[FeatureCard]]:
    if len(part) == 1 or _fits(pack, part):
        return [part]
    half = (len(part) + 1) // 2
    return [*_split(pack, part[:half]), *_split(pack, part[half:])]


def shared_plan(pack: Package) -> SharedPlan:
    return SharedPlan(
        paths=[
            PlanPath(id=p.id, name=p.name, people=list(p.people), screens=list(p.screens))
            for p in pack.paths
            if not p.edited
        ],
        things=[
            PlanThing(id=x.id, name=x.name, states=[s.name for s in x.states])
            for x in pack.things
            if not x.edited
        ],
        messages=[
            MessageOut(
                id=m.id,
                mark=m.mark,
                when=m.when,
                to=m.to,
                text=m.text,
                opens=m.opens,
                switch=m.switch,
            )
            for m in pack.messages
            if not m.edited
        ],
    )


__all__ = [
    "MAX_FEATURES",
    "SPLIT_SHARED",
    "Plan",
    "app_rows",
    "left_out_rows",
    "look_rows",
    "make_plan",
    "outline_input",
    "plan_rows",
    "shared_plan",
    "slices",
    "word_rows",
]
