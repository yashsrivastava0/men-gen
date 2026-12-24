"""The offline answers of the writing calls: the finds in their places, and usual lines that name this app's own things.

A mock answer is a complete sheet in form (every state, two layouts for a main screen, a story for a path), so a whole run
without a model shows what a book looks like and every later step has something to work on. It is not a good sheet.
"""

from __future__ import annotations

from mde_research_agent.book.sheet_data import writing
from mde_research_agent.calls.book.wire import (
    AnswersOut,
    BuildOut,
    BuildRec,
    ButtonRec,
    ContentOut,
    FeatureRec,
    FeaturesOut,
    FindRow,
    JourneyRec,
    JourneysOut,
    LayoutRec,
    OptionRec,
    PartRec,
    ScreenRec,
    ScreensOut,
    SheetJob,
    SheetsIn,
    StateRec,
    StepRec,
    StoryRec,
    TouchRec,
    ValueRec,
    WhatIfRec,
    ZoneRec,
)
from mde_research_agent.calls.book.write_sheet_plain import (
    plain_answers,
    plain_build,
    plain_content,
    plain_features,
    plain_journeys,
    plain_screens,
)
from mde_research_agent.domain.book import MUST_STATES, StateKind

ZONES = (("Top", 0, 14), ("Middle", 14, 88), ("Bottom", 88, 100))
LAYOUTS = (
    ("a", "Names first", "row", "full width", "The name of each entry is the strongest thing on"),
    ("b", "Pictures first", "card", "two in a row", "A large picture for each entry on"),
)


def _best(job: SheetJob) -> FindRow | None:
    return next((f for f in job.finds if not f.near), None)


def _states(job: SheetJob, wanted: tuple[StateKind, ...], have: list[StateRec]) -> list[StateRec]:
    known = {s.state for s in have if s.sheet == job.id}
    names = writing().state_names
    return [
        StateRec(
            sheet=job.id,
            state=state,
            mark="usual",
            text=f"“{job.name}”, {names[state]}: one sentence says so, and one button leads on.",
        )
        for state in wanted
        if state not in known
    ]


def mock_features(inp: SheetsIn) -> FeaturesOut:
    out = plain_features(inp)
    for job in inp.jobs:
        out.states += _states(job, ("offline", "too_late") if job.main else (), out.states)
        out.lines.append(
            FeatureRec(
                sheet=job.id,
                part="left_open",
                mark="usual",
                text=f"What “{job.name}” does when two people act in the same moment.",
            )
        )
        if best := _best(job):
            out.lines.append(
                FeatureRec(
                    sheet=job.id,
                    part="advice",
                    mark="advice",
                    rests_on=[best.id],
                    text=f"Build “{job.name}” around this: {best.fact}",
                )
            )
    return out


def mock_journeys(inp: SheetsIn) -> JourneysOut:
    out = plain_journeys(inp)
    for job in inp.jobs:
        out.lines.append(
            JourneyRec(
                sheet=job.id,
                part="in_short",
                mark="advice",
                rests_on=[job.id],
                text=f"“{job.name}” from the first touch to the end, without a dead end.",
            )
        )
        if not any(s.sheet == job.id for s in out.steps):
            out.steps.append(
                StepRec(sheet=job.id, mark="usual", text=f"The person starts “{job.name}”.")
            )
        out.what_ifs.append(
            WhatIfRec(
                sheet=job.id,
                mark="usual",
                case=f"The connection breaks in the middle of “{job.name}”.",
                text=f"What was entered for “{job.name}” stays, and the app offers to go on.",
            )
        )
        out.stories.append(
            StoryRec(
                sheet=job.id,
                mark="advice",
                rests_on=[job.id],
                text=f"As a person who uses the app, I want to finish “{job.name}”, so that I need nobody's help.",
                done_when=[f"“{job.name}” can be finished without leaving the app."],
            )
        )
    return out


def mock_screens(inp: SheetsIn) -> ScreensOut:
    out = plain_screens(inp)
    for job in inp.jobs:
        out.lines.append(
            ScreenRec(
                sheet=job.id,
                part="first_question",
                mark="usual",
                text=f"What is on “{job.name}” for me?",
            )
        )
        out.states += _states(job, MUST_STATES if job.main else ("empty", "offline"), out.states)
        out.buttons.append(
            ButtonRec(
                sheet=job.id,
                mark="usual",
                name="Back",
                text=f"Top left on “{job.name}”, always there.",
                states=["ready: an arrow"],
                follows=f"“{job.name}” closes, and the place one came from is as it was.",
            )
        )
        if job.main:
            out.components.append(
                OptionRec(
                    sheet=job.id,
                    piece="An entry",
                    option="Row",
                    mark="usual",
                    text=f"One entry of “{job.name}” below the other, name left, state right.",
                    fits_when="Names matter more than pictures.",
                )
            )
            _layouts(job, out)
    return out


def _layouts(job: SheetJob, out: ScreensOut) -> None:
    learnt = [y.id for y in job.layouts][:2] or [job.id]
    for letter, name, piece, place, idea in LAYOUTS:
        out.layouts.append(
            LayoutRec(
                sheet=job.id,
                layout=letter,
                name=name,
                rests_on=learnt,
                text=f"{idea} “{job.name}”.",
                good_when=f"People come to “{job.name}” with "
                + ("a name in mind." if letter == "a" else "a picture in mind."),
                fixed="Top and bottom.",
                scrolls="The middle, up and down.",
            )
        )
        for zone, start, end in ZONES:
            out.zones.append(
                ZoneRec(sheet=job.id, layout=letter, zone=zone, from_pct=start, to_pct=end)
            )
            what, where = (piece, place) if zone == "Middle" else ("bar", "full width")
            out.parts.append(
                PartRec(sheet=job.id, layout=letter, zone=zone, what=what, place=where)
            )
        out.touches.append(
            TouchRec(sheet=job.id, layout=letter, on=f"a {piece}", follows="it opens")
        )


def mock_content(inp: SheetsIn) -> ContentOut:
    out = plain_content(inp)
    for job in inp.jobs:
        out.values.append(
            ValueRec(
                sheet=job.id,
                field="name",
                kind="usual",
                mark="usual",
                text=f"{job.name} from the everyday life of the people who use it",
            )
        )
    return out


def mock_build(inp: SheetsIn) -> BuildOut:
    out = plain_build(inp)
    for job in inp.jobs:
        if best := _best(job):
            out.lines.append(
                BuildRec(
                    sheet=job.id,
                    part="advice",
                    mark="advice",
                    rests_on=[best.id],
                    text=f"Try “{job.name}” on a real phone before the screens around it are built.",
                )
            )
    return out


def mock_answers(inp: SheetsIn) -> AnswersOut:
    return plain_answers(inp)
