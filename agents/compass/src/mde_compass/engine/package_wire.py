"""What the calls of the complete package read and write (D-285).

Flat models for strict schemas (at most five levels, so the user's words of a line are one string: ``"U01, U03"``). A
record is named by its number; something new gets a short name (``new1``), code gives it its number. Nothing in here is
trusted: ``engine/package_join`` resolves the numbers, ``engine/package_marks`` settles the marks.

One field of a request holds at most :data:`ROOM` characters: the gateway cuts a longer one, and it does so silently.
Long material therefore travels as a list of blocks made by :func:`blocks`, and :func:`too_long` says what would be cut.
"""

from __future__ import annotations

import json
from collections.abc import Iterable, Sequence
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mde_compass.domain.package import Mark

CUT_AT = 20_000  # the gateway's limit for one field (mde_llm_gateway.untrusted)
ROOM = 18_000  # what we fill: cleaning a text can make it a little longer


class Wire(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------------------------- records on the wire
class LineOut(Wire):
    text: str = ""
    mark: Mark = "guess"
    words: str = ""  # U numbers, "U01, U03"
    reason: str = ""


class Marked(Wire):
    id: str  # its number, or new1, new2 ... for something new
    mark: Mark = "guess"
    words: str = ""
    reason: str = ""


class PersonOut(Marked):
    name: str = ""
    who: LineOut = Field(default_factory=LineOut)
    wants: LineOut = Field(default_factory=LineOut)
    signs_in: LineOut = Field(default_factory=LineOut)
    first_screen: str = ""
    may_see: LineOut = Field(default_factory=LineOut)
    may_change: LineOut = Field(default_factory=LineOut)
    never_sees: LineOut = Field(default_factory=LineOut)


class FeatureOut(Marked):
    must: bool = True
    people: list[str] = Field(default_factory=list)
    sentence: LineOut = Field(default_factory=LineOut)
    why: LineOut = Field(default_factory=LineOut)
    starts: LineOut = Field(default_factory=LineOut)
    does: LineOut = Field(default_factory=LineOut)
    follows: LineOut = Field(default_factory=LineOut)
    other_side: LineOut = Field(default_factory=LineOut)
    what_if: list[LineOut] = Field(default_factory=list)
    not_part: list[LineOut] = Field(default_factory=list)
    done_when: LineOut = Field(default_factory=LineOut)
    rules: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)
    remembers: list[str] = Field(default_factory=list)
    needs: list[str] = Field(default_factory=list)
    leads_to: list[str] = Field(default_factory=list)
    not_applicable: list[str] = Field(default_factory=list)


class ActionOut(Wire):
    text: str = ""
    follows: str = ""
    to: str = ""


class ScreenOut(Marked):
    name: str = ""
    people: list[str] = Field(default_factory=list)
    purpose: LineOut = Field(default_factory=LineOut)
    features: list[str] = Field(default_factory=list)
    rules: list[str] = Field(default_factory=list)
    shows: list[LineOut] = Field(default_factory=list)
    does: list[ActionOut] = Field(default_factory=list)
    special: list[LineOut] = Field(default_factory=list)
    loading: str = ""
    empty: str = ""
    error: str = ""
    retry: str = ""
    picture: str = ""  # what the picture shows; "" = the screen needs none
    picture_mood: str = ""
    picture_shape: str = ""
    picture_source: str = ""  # stock, upload or placeholder


class FigureOut(Wire):
    value: str = ""
    unit: str = ""
    of: str = ""


class RuleOut(Marked):
    text: str = ""
    applies_to: list[str] = Field(default_factory=list)
    figures: list[FigureOut] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)


class MessageOut(Marked):
    when: str = ""
    to: str = ""
    text: str = ""
    opens: str = ""
    switch: str = ""
    channel: str = ""  # push, text message, sms, email, in the app, inbox
    if_refused: str = ""


class StateOut(Wire):
    name: str = ""
    how: str = ""
    others: str = ""
    message: str = ""
    mark: Mark = "guess"


class ThingOut(Marked):
    name: str = ""
    details: list[str] = Field(default_factory=list)
    how_many: LineOut = Field(default_factory=LineOut)
    states: list[StateOut] = Field(default_factory=list)


class StepOut(Wire):
    text: str = ""
    screen: str = ""


class PathOut(Marked):
    name: str = ""
    people: list[str] = Field(default_factory=list)
    steps: list[StepOut] = Field(default_factory=list)
    what_if: list[LineOut] = Field(default_factory=list)
    done_when: LineOut = Field(default_factory=LineOut)


class ServiceOut(Marked):
    name: str = ""
    used_for: str = ""
    features: list[str] = Field(default_factory=list)
    in_preview: str = ""


class RecordsOut(Wire):
    """Records written again, whole. What is not named stays as it is."""

    people: list[PersonOut] = Field(default_factory=list)
    features: list[FeatureOut] = Field(default_factory=list)
    screens: list[ScreenOut] = Field(default_factory=list)
    rules: list[RuleOut] = Field(default_factory=list)
    messages: list[MessageOut] = Field(default_factory=list)
    things: list[ThingOut] = Field(default_factory=list)
    paths: list[PathOut] = Field(default_factory=list)
    services: list[ServiceOut] = Field(default_factory=list)


class DoubtOut(Wire):
    """Something only the person can know and that is expensive to get wrong."""

    question: str = ""
    why: str = ""
    about: list[str] = Field(default_factory=list)
    answers: list[str] = Field(default_factory=list)  # 2 or 3
    proposal: int = 0  # the safe one, counted from 0
    weight: int = 1  # 1 one screen, 2 several screens, 3 the data as well


# ------------------------------------------------------------------------------------------------------ the outline
class AreaIn(Wire):
    id: str
    means: str


class FeatureIn(Wire):
    id: str
    name: str
    group: str = ""  # a G number
    area: str = ""
    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)
    sentence: str = ""


class GroupIn(Wire):
    id: str
    name: str
    area: str = ""


class Chosen(Wire):
    """What the person decided about the features. No call may change it."""

    groups: list[GroupIn] = Field(default_factory=list)
    features: list[FeatureIn] = Field(default_factory=list)


class OutlineInput(Wire):
    language: str = "en"
    areas: list[AreaIn] = Field(default_factory=list)
    chosen: list[Chosen] = Field(default_factory=list)  # in as many blocks as it needs
    left_out: list[str] = Field(default_factory=list)
    look: list[str] = Field(default_factory=list)
    known: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)
    keep: list[str] = Field(default_factory=list)  # records the person changed by hand
    screens: str = ""  # how many screens this app should come to: "12 to 16"


class AppOut(Wire):
    name: LineOut = Field(default_factory=LineOut)
    sentence: LineOut = Field(default_factory=LineOut)
    problem: LineOut = Field(default_factory=LineOut)
    goal: LineOut = Field(default_factory=LineOut)
    place: LineOut = Field(default_factory=LineOut)
    languages: LineOut = Field(default_factory=LineOut)
    money: LineOut = Field(default_factory=LineOut)
    devices: LineOut = Field(default_factory=LineOut)
    apps: LineOut = Field(default_factory=LineOut)
    payment: str = ""  # one of PAYMENTS, only when money moves


class ConsequenceOut(LineOut):
    points: list[str] = Field(default_factory=list)


class NicheOut(Wire):
    who: LineOut = Field(default_factory=LineOut)
    situation: LineOut = Field(default_factory=LineOut)
    gap: LineOut = Field(default_factory=LineOut)
    consequences: list[ConsequenceOut] = Field(default_factory=list)


class AreaOut(Wire):
    area: str
    state: Literal["in", "not_needed", "asked"] = "in"
    reason: str = ""


class GroupOut(Wire):
    id: str
    name: str
    area: str = ""
    features: list[str] = Field(default_factory=list)


class AddOut(Wire):
    """A feature that is missing and without which a chosen one cannot work."""

    id: str
    name: str
    area: str = ""
    needed_by: str = ""  # an F number
    reason: str = ""


class PlanScreen(Wire):
    id: str
    name: str
    group: str = ""
    main_place: int = 0
    features: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    goal: str = ""
    to: list[str] = Field(default_factory=list)  # where one can go from here


class PlanThing(Wire):
    id: str
    name: str
    states: list[str] = Field(default_factory=list)


class PlanPath(Wire):
    id: str
    name: str
    people: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)


class LeftOutNote(Wire):
    """What it means for this app that something is not included."""

    id: str  # an N number, or newN1 for a no that stands only in their own words
    what: str = ""  # newN1 only
    also_called: list[str] = Field(default_factory=list)  # newN1 only
    words: list[str] = Field(default_factory=list)  # newN1 only: the sentence that says no
    instead: str = ""  # how people do without it
    falls_away: list[str] = Field(
        default_factory=list
    )  # what usually comes with it and is not built


class OutlineOutput(Wire):
    app: AppOut = Field(default_factory=AppOut)
    niche: NicheOut = Field(default_factory=NicheOut)
    people: list[PersonOut] = Field(default_factory=list)
    areas: list[AreaOut] = Field(default_factory=list)
    adds: list[AddOut] = Field(default_factory=list)
    groups: list[GroupOut] = Field(default_factory=list)
    screens: list[PlanScreen] = Field(default_factory=list)
    rules: list[RuleOut] = Field(default_factory=list)
    messages: list[MessageOut] = Field(default_factory=list)
    things: list[PlanThing] = Field(default_factory=list)
    paths: list[PlanPath] = Field(default_factory=list)
    left_out: list[LeftOutNote] = Field(default_factory=list)


# ------------------------------------------------------------------------------------ one group with its screens
class Todo(Wire):
    """The features and screens this call writes, as the outline planned them."""

    features: list[FeatureIn] = Field(default_factory=list)
    screens: list[PlanScreen] = Field(default_factory=list)


class SliceInput(Wire):
    language: str = "en"
    todo: Todo = Field(default_factory=Todo)
    app: list[str] = Field(default_factory=list)
    plan: list[str] = Field(default_factory=list)  # every number of the package with its name
    left_out: list[str] = Field(default_factory=list)
    known: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)


class GapOut(Wire):
    text: str = ""
    about: list[str] = Field(default_factory=list)


class SliceOutput(Wire):
    features: list[FeatureOut] = Field(default_factory=list)
    screens: list[ScreenOut] = Field(default_factory=list)
    new_rules: list[RuleOut] = Field(default_factory=list)
    doubts: list[DoubtOut] = Field(default_factory=list)
    gaps: list[GapOut] = Field(default_factory=list)  # what the plan is missing


# ---------------------------------------------------------------------------------------- what belongs to everybody
SharedPart = Literal["paths", "things"]


class SharedPlan(Wire):
    paths: list[PlanPath] = Field(default_factory=list)
    things: list[PlanThing] = Field(default_factory=list)
    messages: list[MessageOut] = Field(default_factory=list)


class SharedInput(Wire):
    language: str = "en"
    wanted: list[SharedPart] = Field(default_factory=lambda: ["paths", "things"])
    todo: SharedPlan = Field(default_factory=SharedPlan)
    app: list[str] = Field(default_factory=list)
    plan: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    look: list[str] = Field(default_factory=list)
    known: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)


class OpenOut(Wire):
    question: str = ""
    stand_in: str = ""
    about: list[str] = Field(default_factory=list)


class LookUpOut(Wire):
    question: str = ""
    helps: list[str] = Field(default_factory=list)
    here: str = ""


class AssumedOut(Wire):
    text: str = ""
    about: list[str] = Field(default_factory=list)
    reason: str = ""
    figure: bool = False


class SharedOutput(Wire):
    # wanted: paths
    paths: list[PathOut] = Field(default_factory=list)
    messages: list[MessageOut] = Field(default_factory=list)
    # wanted: things
    things: list[ThingOut] = Field(default_factory=list)
    services: list[ServiceOut] = Field(default_factory=list)
    offline: list[LineOut] = Field(default_factory=list)
    pretend_world: LineOut = Field(default_factory=LineOut)
    first_sight: LineOut = Field(default_factory=LineOut)
    letters: LineOut = Field(default_factory=LineOut)
    tone: LineOut = Field(default_factory=LineOut)
    pictures: LineOut = Field(default_factory=LineOut)
    avoid: list[LineOut] = Field(default_factory=list)
    effects: list[str] = Field(default_factory=list)
    motion: list[str] = Field(default_factory=list)  # at most 3
    assumed: list[AssumedOut] = Field(default_factory=list)
    doubts: list[DoubtOut] = Field(default_factory=list)
    open_points: list[OpenOut] = Field(default_factory=list)
    look_ups: list[LookUpOut] = Field(default_factory=list)


# -------------------------------------------------------------------------------------- the second reading, the repair
class ReadInput(Wire):
    language: str = "en"
    part: int = 1
    of: int = 1
    document: list[str] = Field(default_factory=list)  # the printed package, or a part of it
    index: list[str] = Field(default_factory=list)  # every number with its name
    left_out: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)  # what the person said: every part is held to it


FoundKind = Literal[
    "contradiction", "gap", "unreachable", "no_way_back", "figure", "came_back", "other"
]


class FoundOut(Wire):
    kind: FoundKind = "other"
    text: str = ""
    ids: list[str] = Field(default_factory=list)
    bad: int = 1  # 1 trivial, 2 one screen changes, 3 several screens or the data change
    fix: str = ""  # what to write instead
    only_person: bool = False  # only the person can decide it
    question: str = ""
    answers: list[str] = Field(default_factory=list)
    proposal: int = 0


class ReadOutput(Wire):
    findings: list[FoundOut] = Field(default_factory=list)


class RepairInput(Wire):
    language: str = "en"
    findings: list[str] = Field(default_factory=list)  # "1 | contradiction | F03, S04 | text | fix"
    change: list[str] = Field(default_factory=list)  # the records it may write again, as JSON
    around: list[str] = Field(default_factory=list)  # to read only
    plan: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)


class PartLineOut(LineOut):
    path: str = ""  # app.goal, niche.gap, offline[0], pretend_world


class OutcomeOut(Wire):
    n: int  # the number of the finding
    done: bool = True
    why: str = ""
    question: str = ""  # not done: what to ask the person
    answers: list[str] = Field(default_factory=list)
    proposal: int = 0


class NoPlaceOut(Wire):
    id: str  # a U number
    why: str = ""


class RepairOutput(RecordsOut):
    lines: list[PartLineOut] = Field(default_factory=list)
    no_place: list[NoPlaceOut] = Field(default_factory=list)
    outcome: list[OutcomeOut] = Field(default_factory=list)


class ChangeInput(Wire):
    language: str = "en"
    asked: list[str] = Field(default_factory=list)  # what the person changed, in plain words
    write: Todo = Field(default_factory=Todo)  # features that come into the first version
    change: list[str] = Field(default_factory=list)  # records that point to the change, as JSON
    around: list[str] = Field(default_factory=list)
    plan: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)


class ChangeOutput(RecordsOut):
    lines: list[PartLineOut] = Field(default_factory=list)
    notices: list[str] = Field(default_factory=list)  # what else changed, for the person


# ---------------------------------------------------------------------------------------- what the person just typed
class TextInput(Wire):
    language: str = "en"  # of the package
    text: list[str] = Field(default_factory=list)  # what they typed, word for word
    about: str = ""  # the line they were looking at
    near: list[str] = Field(
        default_factory=list
    )  # that record and those their words speak of, as JSON
    lines: list[str] = Field(default_factory=list)  # lines without a number, "path | mark | text"
    plan: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    assumed: list[str] = Field(default_factory=list)
    checks: list[str] = Field(default_factory=list)
    open_points: list[str] = Field(default_factory=list)
    look: list[str] = Field(default_factory=list)


TouchName = Literal[
    "set_feature",
    "add_feature",
    "refuse_new",
    "change_line",
    "answer_check",
    "answer_open",
    "assumed",
    "change_look",
    "set_size",
    "other",
]


class TouchOut(Wire):
    said: str = ""  # the piece of their text it comes from, word for word
    action: TouchName = "other"
    target: str = ""  # as in ``domain/events.PackageAction``; add_feature: the group
    value: str = ""
    text: str = ""
    name: str = ""  # add_feature, refuse_new: what they would call it
    ids: list[str] = Field(default_factory=list)  # other: the records to write again


class TextOutput(Wire):
    touches: list[TouchOut] = Field(default_factory=list)
    reply: str = ""  # the answer when they asked something
    unclear: list[str] = Field(default_factory=list)  # pieces of their text nothing was made of


# --------------------------------------------------------------------------------------------- nothing is ever cut
def blocks(rows: Iterable[str], room: int = ROOM) -> list[str]:
    """The rows joined into as few blocks as fit. A row that is too long alone is divided at a space, never cut off."""
    out: list[str] = []
    now = ""
    for row in rows:
        for piece in _pieces(row, room):
            if now and len(now) + 1 + len(piece) > room:
                out.append(now)
                now = piece
            else:
                now = f"{now}\n{piece}" if now else piece
    if now:
        out.append(now)
    return out


def _pieces(text: str, room: int) -> list[str]:
    out: list[str] = []
    while len(text) > room:
        at = text.rfind("\n", room // 2, room)  # at the end of a line where there is one
        at = at if at > 0 else text.rfind(" ", room // 2, room)
        at = at if at > 0 else room
        out.append(text[:at])
        text = text[at:].lstrip()
    return [*out, text] if text or not out else out


def too_long(request: BaseModel, limit: int = CUT_AT) -> list[str]:
    """The fields of a request the gateway would cut. Empty for every request the engine sends."""
    bad: list[str] = []
    for name in type(request).model_fields:
        value = getattr(request, name)
        rows: Sequence[object] = value if isinstance(value, list) else [value]
        for i, row in enumerate(rows):
            text = (
                row
                if isinstance(row, str)
                else json.dumps(
                    row.model_dump(mode="json") if isinstance(row, BaseModel) else row,
                    ensure_ascii=False,
                )
            )
            if len(text) > limit:
                bad.append(f"{name}[{i}]: {len(text)}")
    return bad
