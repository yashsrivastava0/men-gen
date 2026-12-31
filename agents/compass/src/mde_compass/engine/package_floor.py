"""The package without a model: thin, honest and complete enough to pass the checks (hard rule 4).

It uses only what the person decided (the features by name, their groups, the noes) and says of every line that it is a
guess. It writes no figure, no rule and no fact about the business. The same functions fill a single record that a model
forgot. All texts are in ``catalog/package_text.yaml`` under ``floor``.
"""

from __future__ import annotations

from collections.abc import Sequence
from itertools import pairwise

from mde_compass.engine.package_text import areas, t
from mde_compass.engine.package_wire import (
    ActionOut,
    AppOut,
    AreaOut,
    ChangeInput,
    ChangeOutput,
    ConsequenceOut,
    FeatureIn,
    FeatureOut,
    GroupOut,
    LineOut,
    LookUpOut,
    NicheOut,
    NoPlaceOut,
    OutcomeOut,
    OutlineInput,
    OutlineOutput,
    PathOut,
    PersonOut,
    PlanPath,
    PlanScreen,
    PlanThing,
    ReadInput,
    ReadOutput,
    RepairInput,
    RepairOutput,
    ScreenOut,
    SharedInput,
    SharedOutput,
    SliceInput,
    SliceOutput,
    StepOut,
    ThingOut,
)

TEAM_AREA = "behind_the_scenes"
DEFAULT_AREA = "main_thing"
MAX_PLACES = 4


def _line(lang: str, key: str, **values: object) -> LineOut:
    return LineOut(text=t(lang, f"floor.{key}", **values), mark="guess", reason=_why(lang))


def _why(lang: str) -> str:
    return t(lang, "floor.reason")


# ------------------------------------------------------------------------------------------------ the outline
def floor_outline(inp: OutlineInput) -> OutlineOutput:
    lang = inp.language
    label = {a.id: a.name(lang) for a in areas()}
    features = [f for c in inp.chosen for f in c.features]
    groups: dict[str, GroupOut] = {
        g.id: GroupOut(id=g.id, name=g.name, area=g.area) for c in inp.chosen for g in c.groups
    }
    by_area = {g.area: g for g in groups.values() if g.area}
    home: dict[str, str] = {}
    for f in features:
        group = groups.get(f.group)
        if group is None:
            area = f.area if f.area in label else DEFAULT_AREA
            group = by_area.get(area)
            if group is None:
                group = GroupOut(id=f"new-{area}", name=label[area], area=area)
                by_area[area] = groups[group.id] = group
        group.features.append(f.id)
        home[f.id] = group.id
    order = [f for g in groups.values() for f in features if home[f.id] == g.id]
    team = [f for f in order if (f.area or groups[home[f.id]].area) == TEAM_AREA]
    everyone = [f for f in order if f not in team] or order
    screens = _screens(lang, order, home, {f.id for f in team} if everyone != order else set())
    first = screens[0].id if screens else ""
    people = [_person(lang, "W01", "person", first)]
    if team and everyone != order:
        first_team = next(s.id for s in screens if s.features[0] == team[0].id)
        people.append(_person(lang, "W02", "team", first_team))
    present = {g.area for g in groups.values() if g.features}
    return OutlineOutput(
        app=_app(lang, order, inp.words),
        niche=_niche(lang, order, screens),
        people=people,
        areas=[
            AreaOut(area=a, state="in" if a in present else "not_needed")
            if a in present
            else AreaOut(area=a, state="not_needed", reason=t(lang, "floor.area_reason"))
            for a in label
        ],
        groups=list(groups.values()),
        screens=screens,
        things=[PlanThing(id="T01", name=t(lang, "floor.thing"))],
        paths=[
            PlanPath(
                id=f"P{i:02d}",
                name=t(lang, "floor.path", group=g.name),
                people=["W02"] if g.area == TEAM_AREA and len(people) > 1 else ["W01"],
                screens=_walk(screens, g.features),
            )
            for i, g in enumerate((g for g in groups.values() if g.features), 1)
        ],
    )


def _screens(
    lang: str, order: Sequence[FeatureIn], home: dict[str, str], team: set[str]
) -> list[PlanScreen]:
    out = [
        PlanScreen(
            id=f"S{i:02d}",
            name=f.name,
            group=home[f.id],
            features=[f.id],
            people=["W02"] if f.id in team else ["W01"],
            goal=t(lang, "floor.goal", name=f.name),
        )
        for i, f in enumerate(order, 1)
    ]
    mine = [s for s in out if s.features[0] not in team]
    seen: set[str] = set()
    place = 0
    for s in mine:  # the first screen of each of the first groups is a main place
        if s.group not in seen and place < MAX_PLACES:
            place += 1
            s.main_place = place
        seen.add(s.group)
    for row in (mine, [s for s in out if s.features[0] in team]):
        for a, b in pairwise(row):  # one leads to the next, so nothing is out of reach
            a.to = [b.id]
    return out


def _walk(screens: Sequence[PlanScreen], features: Sequence[str]) -> list[str]:
    return [s.id for s in screens if s.features[0] in features]


def _person(lang: str, ref: str, kind: str, first: str) -> PersonOut:
    return PersonOut(
        id=ref,
        name=t(lang, f"floor.{kind}"),
        reason=_why(lang),
        who=_line(lang, f"{kind}_who"),
        wants=_line(lang, f"{kind}_wants"),
        signs_in=_line(lang, "signs_in"),
        first_screen=first,
        may_see=_line(lang, f"{kind}_sees"),
        may_change=_line(lang, f"{kind}_changes"),
        never_sees=_line(lang, "never_sees"),
    )


def _first_words(words: Sequence[str]) -> LineOut | None:
    """The first thing the person wrote, when it is short enough to stand as the sentence about the app."""
    # a row of the words is "U01 | what was asked, or - | what they said"
    parts = [x.strip() for x in words[0].split("\n")[0].split(" | ", 2)] if words else []
    if len(parts) != 3 or parts[1] != "-" or not 4 <= len(parts[2].split()) <= 40:
        return None
    return LineOut(text=parts[2], mark="said", words=parts[0])


def _app(lang: str, order: Sequence[FeatureIn], words: Sequence[str]) -> AppOut:
    names = ", ".join(f.name for f in order[:3])
    return AppOut(
        name=_line(lang, "app_name"),
        sentence=_first_words(words) or _line(lang, "app_sentence", names=names),
        goal=_line(lang, "app_goal"),
        devices=_line(lang, "app_devices"),
        apps=_line(lang, "app_apps"),
    )


def _niche(lang: str, order: Sequence[FeatureIn], screens: Sequence[PlanScreen]) -> NicheOut:
    """What is special here, then what the person said themselves, then the rest: at least three where there are three."""
    rank = {"special": 0, DEFAULT_AREA: 2}
    best = sorted(order, key=lambda f: (rank.get(f.area, 3), 0 if f.mark == "said" else 1))[:3]
    where = {s.features[0]: s.id for s in screens}
    return NicheOut(
        consequences=[
            ConsequenceOut(
                text=t(lang, "floor.consequence", name=f.name),
                mark=f.mark if f.mark == "said" and f.words else "guess",
                words=", ".join(f.words),
                reason=_why(lang),
                points=[f.id, where[f.id]],
            )
            for f in best
        ]
    )


# ---------------------------------------------------------------------------------------- one group of features
def floor_feature(lang: str, f: FeatureIn, screens: Sequence[PlanScreen]) -> FeatureOut:
    mine = [s for s in screens if f.id in s.features]
    where = mine[0].name if mine else f.name
    return FeatureOut(
        id=f.id,
        mark=f.mark,
        words=", ".join(f.words),
        reason=_why(lang),
        people=mine[0].people if mine else [],
        sentence=LineOut(text=f.sentence, mark="usual")
        if f.sentence
        else _line(lang, "sentence", name=f.name),
        why=_line(lang, "why"),
        starts=_line(lang, "starts", screen=where),
        does=_line(lang, "does", screen=where),
        follows=_line(lang, "follows", name=f.name),
        done_when=_line(lang, "done_when", name=f.name),
        what_if=[_line(lang, "what_if")],
        screens=[s.id for s in mine],
        not_applicable=[
            "other_side",
            "not_part",
            "rules",
            "remembers",
            "needs",
            "leads_to",
        ],
    )


def floor_screen(lang: str, s: PlanScreen, names: dict[str, str]) -> ScreenOut:
    return ScreenOut(
        id=s.id,
        name=s.name,
        reason=_why(lang),
        people=s.people,
        features=s.features,
        purpose=LineOut(text=s.goal, reason=_why(lang))
        if s.goal
        else _line(lang, "goal", name=s.name),
        shows=[_line(lang, "shows", name=s.name)],
        does=[ActionOut(text=t(lang, "floor.open", name=names.get(to, to)), to=to) for to in s.to]
        or [ActionOut(text=t(lang, "details.back"), follows=t(lang, "details.back"))],
        special=[_line(lang, "empty")],
        loading=t(lang, "details.loading"),
        empty=t(lang, "details.empty"),
        error=t(lang, "details.error"),
        retry=t(lang, "details.retry"),
    )


def floor_slice(inp: SliceInput) -> SliceOutput:
    names = {s.id: s.name for s in inp.todo.screens}
    return SliceOutput(
        features=[floor_feature(inp.language, f, inp.todo.screens) for f in inp.todo.features],
        screens=[floor_screen(inp.language, s, names) for s in inp.todo.screens],
    )


# --------------------------------------------------------------------------------------- what belongs to everybody
def floor_path(lang: str, p: PlanPath) -> PathOut:
    return PathOut(
        id=p.id,
        name=p.name,
        reason=_why(lang),
        people=p.people,
        steps=[StepOut(text=t(lang, "floor.step"), screen=s) for s in p.screens],
        what_if=[_line(lang, "leaves")],
        done_when=_line(lang, "path_done"),
    )


def floor_thing(lang: str, x: PlanThing) -> ThingOut:
    return ThingOut(
        id=x.id,
        name=x.name,
        reason=_why(lang),
        details=[t(lang, "floor.detail_name"), t(lang, "floor.detail_sign_in")],
        how_many=_line(lang, "how_many"),
    )


def floor_shared(inp: SharedInput) -> SharedOutput:
    lang = inp.language
    out = SharedOutput()
    if "paths" in inp.wanted:
        out.paths = [floor_path(lang, p) for p in inp.todo.paths]
        out.messages = [m for m in inp.todo.messages if m.text.strip()]
    if "things" in inp.wanted:
        out.things = [floor_thing(lang, x) for x in inp.todo.things]
        out.offline = [_line(lang, "offline")]
        out.pretend_world = _line(lang, "pretend")
        out.look_ups = [LookUpOut(question=t(lang, "floor.look_up"))]
    return out


# ------------------------------------------------------------------------- reading, repairing, changing by hand
def floor_read(inp: ReadInput) -> ReadOutput:
    """Without a model there are no other eyes: only the checks by code ran, and the package says so."""
    return ReadOutput()


def floor_repair(inp: RepairInput) -> RepairOutput:
    """Without a model nothing is repaired. A sentence without a place stays word for word in part 14, with that reason."""
    out = RepairOutput()
    for row in "\n".join(inp.findings).splitlines():
        cells = [c.strip() for c in row.split(" | ", 4)]
        if len(cells) < 3 or not cells[0].isdigit():
            continue
        placed = cells[1] == "words_without_place"
        if placed:
            out.no_place.append(NoPlaceOut(id=cells[2], why=t(inp.language, "floor.no_place")))
        out.outcome.append(OutcomeOut(n=int(cells[0]), done=placed))
    return out


def floor_change(inp: ChangeInput) -> ChangeOutput:
    """The features that come in get their thin card and screen; everything else is left to the code."""
    done = floor_slice(SliceInput(language=inp.language, todo=inp.write))
    return ChangeOutput(features=done.features, screens=done.screens)


__all__ = [
    "floor_change",
    "floor_feature",
    "floor_outline",
    "floor_path",
    "floor_read",
    "floor_repair",
    "floor_screen",
    "floor_shared",
    "floor_slice",
    "floor_thing",
]
