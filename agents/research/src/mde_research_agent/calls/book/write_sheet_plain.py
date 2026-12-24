"""A sheet put together by plain code: every find becomes a ``found`` line in the place its kind belongs to.

This is the fallback of the writing calls. It says nothing that is not a find, so a book made without a model is thin but true.
"""

from __future__ import annotations

from typing import Any, cast

from mde_research_agent.book.sheet_data import writing
from mde_research_agent.calls.book.wire import (
    AnswerRec,
    AnswersOut,
    BuildOut,
    BuildRec,
    ContentOut,
    FeatureRec,
    FeaturesOut,
    FigureRec,
    FindRow,
    JourneyRec,
    JourneysOut,
    ScreenRec,
    ScreensOut,
    SheetJob,
    SheetsIn,
    StateRec,
    StepRec,
    ValueRec,
    VerdictRec,
    WordRec,
)
from mde_research_agent.core.numbers import figures
from mde_research_agent.core.text import tokens
from mde_research_agent.domain.book import StateKind


def state_of(text: str) -> StateKind:
    """Which state a sentence speaks about, by the words of the data file; ``other`` when none fits."""
    low = f" {' '.join(tokens(text))} "
    for state, signs in writing().state_words.items():
        if any(f" {' '.join(tokens(sign))} " in low for sign in signs):
            return cast(StateKind, state)
    return "other"


def _own(job: SheetJob) -> list[FindRow]:
    return [f for f in job.finds if not f.near]


def _said(job: SheetJob, find: FindRow) -> dict[str, Any]:
    return {"sheet": job.id, "rests_on": [find.id], "mark": "found", "text": find.fact}


def _state(job: SheetJob, find: FindRow) -> StateRec:
    return StateRec(state=state_of(find.fact), **_said(job, find))


def plain_features(inp: SheetsIn) -> FeaturesOut:
    out = FeaturesOut()
    places = {"rule": "limit", "problem": "goes_wrong", "steps": "step"}
    for job in inp.jobs:
        for f in _own(job):
            if f.kind == "state":
                out.states.append(_state(job, f))
                continue
            part = places.get(f.kind, "special_case")
            if f.app and part in ("step", "special_case"):
                part = "app_step" if part == "step" else "app_detail"
            out.lines.append(FeatureRec(part=part, app=f.app, **_said(job, f)))  # type: ignore[arg-type]
    return out


def plain_journeys(inp: SheetsIn) -> JourneysOut:
    out = JourneysOut()
    for job in inp.jobs:
        for f in _own(job):
            if f.kind == "steps":
                out.steps.append(StepRec(**_said(job, f)))
            elif f.kind == "problem" or not f.app:
                out.lines.append(JourneyRec(part="gives_up", **_said(job, f)))
            else:
                out.lines.append(JourneyRec(part="app_detail", app=f.app, **_said(job, f)))
    return out


def plain_screens(inp: SheetsIn) -> ScreensOut:
    out = ScreensOut()
    for job in inp.jobs:
        for f in _own(job):
            if f.kind == "state":
                out.states.append(_state(job, f))
            elif f.app and f.kind in ("steps", "problem", "praise", "look", "rule"):
                part = "app_step" if f.kind == "steps" else "app_detail"
                out.lines.append(ScreenRec(part=part, app=f.app, **_said(job, f)))
            else:
                out.lines.append(ScreenRec(part="content", **_said(job, f)))
    return out


def plain_content(inp: SheetsIn) -> ContentOut:
    out = ContentOut()
    for job in inp.jobs:
        for f in _own(job):
            if f.kind == "words":
                out.words.append(WordRec(word=job.name, **_said(job, f)))
            elif f.kind == "rule":
                out.figures.append(FigureRec(what=job.name, **_said(job, f)))
            else:
                out.values.append(ValueRec(field=job.name, kind="usual", **_said(job, f)))
    return out


def plain_build(inp: SheetsIn) -> BuildOut:
    return BuildOut(
        lines=[
            BuildRec(part="problem" if f.kind == "problem" else "offer", **_said(job, f))
            for job in inp.jobs
            for f in _own(job)
        ]
    )


def verdict_of(job: SheetJob) -> VerdictRec:
    """Our figures against the figures of the finds: the same in every one, in some, in none. Only what can be counted."""
    ours = {f.key for f in figures(job.says, claim_side=True)}
    theirs = [{f.key for f in figures(find.fact)} for find in _own(job)]
    same = [bool(ours & t) for t in theirs if t]
    if not ours or not same:
        return VerdictRec(sheet=job.id, verdict="not_found")
    return VerdictRec(
        sheet=job.id, verdict="fits" if all(same) else "mixed" if any(same) else "differs"
    )


def plain_answers(inp: SheetsIn) -> AnswersOut:
    return AnswersOut(
        lines=[AnswerRec(part="line", **_said(job, f)) for job in inp.jobs for f in _own(job)],
        verdicts=[verdict_of(job) for job in inp.jobs if job.kind == "figure"],
    )
