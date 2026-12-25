"""The flat records the writing calls speak in, going in and coming out.

The sheets of the book nest deeper than a model's answer may (five levels, ``mde_llm_gateway.strict_schema``). So a model
writes flat lists: every record carries the number of its sheet and, where it needs one, the app, the layout or the zone it
belongs to. ``book/sheet_build.py`` puts the nested sheets together and leaves out a record that belongs nowhere.

In every record the numbers it rests on come before the text: who names the evidence first writes less that has none.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from mde_research_agent.domain.book import MUST_STATES, FindKind, Mark, StateKind

SHEET = "The number of the sheet this belongs to, exactly as it stands in the task."
RESTS = (
    "First decide this: the numbers this line rests on. found: finds (K..) or a seen or described layout (Y..). "
    "advice: K.., Y.., X.. or a number of our package. package: the number of the package that says it. usual: empty."
)
MARK = (
    "found = the named finds say it; package = our package says it, the user has decided it or our package guessed it; usual = well known for this "
    "kind of app, no find says it; advice = our own conclusion or proposal from what is named."
)


class R(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ------------------------------------------------------------------------------------------------------ going in


class FindRow(R):
    """One find as a writing call sees it."""

    id: str
    app: str = ""
    app_name: str = ""
    page: str = ""  # the title of the page, when no app of ours speaks
    kind: FindKind = "other"
    fact: str
    quote: str = ""
    dates: str = ""
    near: str = ""  # the neighbour it was found for; "" = found for this sheet
    new: bool = False  # not known yet when the draft was written

    def lines(self) -> list[str]:
        who = f"{self.app} {self.app_name}".strip()
        who = who or (f"none of our apps, a page called “{self.page}”" if self.page else "no app")
        tail = f" (found for {self.near})" if self.near else " (NEW)" if self.new else ""
        head = f"{self.id} | {who} | {self.kind}{tail} | {self.fact}"
        more = " | ".join(p for p in (f'"{self.quote}"' if self.quote else "", self.dates) if p)
        return [head, f"    {more}"] if more else [head]


class LayoutRow(R):
    """One layout reference, written out by code."""

    id: str
    app: str = ""
    app_name: str = ""
    screen: str = ""
    mark: str = ""
    text: str = ""


class AppRow(R):
    id: str
    name: str
    kind: str
    why: str = ""


class AskedRow(R):
    """A question the builder asked about the draft."""

    n: int
    question: str
    who: str


_ANSWERS = {
    "look_up": "a QUESTION our package wants looked up",
    "figure": "a FIGURE our package guessed",
}


class SheetJob(R):
    """Everything one sheet is written from."""

    id: str
    kind: str
    name: str
    main: bool = False
    says: str = ""  # the package's own words
    named: str = ""  # rules and messages these words only point to
    near: list[str] = Field(default_factory=list)  # one line for each neighbour
    must_have: list[str] = Field(default_factory=list)
    finds: list[FindRow] = Field(default_factory=list)
    layouts: list[LayoutRow] = Field(default_factory=list)
    draft: str = ""  # only when the sheet is written again
    asked: list[AskedRow] = Field(default_factory=list)
    wrong: list[str] = Field(default_factory=list)  # what code found wrong with the draft

    def block(self) -> str:
        """The job as the model reads it."""
        size = _ANSWERS.get(self.kind) or ("MAIN" if self.main else "ordinary")
        out = [f"===== SHEET {self.id} | {self.name} | {size} ====="]

        def part(title: str, rows: list[str]) -> None:
            if rows:
                out.extend(["", title, *rows])

        part("What our package says about it:", [self.says] if self.says else [])
        part("Rules and messages it names:", [self.named] if self.named else [])
        part("Next to it (these have their own sheets):", [f"- {n}" for n in self.near])
        part(
            "In how many of the apps it was seen (counted early; a find may name more):",
            [f"- {m}" for m in self.must_have],
        )
        part("THE DRAFT, line by line:", [self.draft] if self.draft else [])
        part("Wrong in the draft, put it right:", [f"- {w}" for w in self.wrong])
        part(
            "The builder asked about the draft:",
            [f"{a.n}. [{a.who}] {a.question}" for a in self.asked],
        )
        rows = [line for f in self.finds for line in f.lines()]
        part("Finds:", rows or ["(none: nothing was found for this one)"])
        for y in self.layouts:
            who = f"{y.app} {y.app_name}".strip() or "nobody's app, our own basic structure"
            part(f"Layout reference {y.id} | {who} | {y.screen} | {y.mark}", [y.text])
        return "\n".join(out)


Kind = Literal["feature", "path", "screen", "content", "build", "answer"]


class SheetsIn(R):
    """One writing call: one main sheet, or several ordinary ones of the same kind."""

    kind: Kind
    states: list[StateKind] = Field(default_factory=lambda: list(MUST_STATES))
    about: str  # the app, its people, languages, place, what was refused
    style: str = ""  # the user's look, only for screens
    apps: list[AppRow] = Field(default_factory=list)
    jobs: list[SheetJob]
    text: str = ""  # all of it as ONE untrusted block for the prompt

    @model_validator(mode="after")
    def _build_text(self) -> SheetsIn:
        out = ["OUR APP", self.about]
        if self.style:
            out += ["", "THE LOOK THE USER CHOSE", self.style]
        if self.apps:
            out += ["", "THE APPS WE LOOKED AT"]
            out += [f"{a.id} {a.name} ({a.kind}): {a.why}" for a in self.apps]
        self.text = "\n".join([*out, "", "\n\n".join(j.block() for j in self.jobs)])
        return self


# ---------------------------------------------------------------------------------------------------- coming out


class OfSheet(R):
    sheet: str = Field(description=SHEET)


class Rec(OfSheet):
    """What every line has: its sheet, what it rests on, its mark, and one thing said exactly.

    The classes named ``...Place`` say where a line belongs. They stand second in the bases below because fields are listed
    from the last base to the first: a model then says where a line belongs, what it rests on, and only then its text."""

    rests_on: list[str] = Field(default_factory=list, description=RESTS)
    mark: Mark = Field(description=MARK)
    text: str = Field(description="One thing, said exactly, with numbers and words from the finds.")


FeaturePart = Literal[
    "in_short",
    "app_step",
    "app_detail",
    "step",
    "limit",
    "special_case",
    "goes_wrong",
    "other_side",
    "left_open",
    "advice",
]
JourneyPart = Literal["in_short", "app_step", "app_detail", "gives_up", "left_open", "advice"]
ScreenPart = Literal[
    "first_question", "content", "filter_sort", "app_step", "app_detail", "left_open", "advice"
]
BuildPart = Literal["offer", "problem", "advice"]
AnswerPart = Literal["in_short", "line"]
APP = "For app_step and app_detail: the number of the app (X..). Otherwise empty."


class FeaturePlace(OfSheet):
    part: FeaturePart
    app: str = Field(default="", description=APP)


class FeatureRec(Rec, FeaturePlace):
    pass


class JourneyPlace(OfSheet):
    part: JourneyPart
    app: str = Field(default="", description=APP)


class JourneyRec(Rec, JourneyPlace):
    pass


class ScreenPlace(OfSheet):
    part: ScreenPart
    app: str = Field(default="", description=APP)


class ScreenRec(Rec, ScreenPlace):
    pass


class BuildPlace(OfSheet):
    part: BuildPart


class BuildRec(Rec, BuildPlace):
    pass


class AnswerPlace(OfSheet):
    part: AnswerPart


class AnswerRec(Rec, AnswerPlace):
    pass


class StatePlace(OfSheet):
    state: StateKind
    name: str = Field(default="", description="A short name, for example 'Two people at once'.")


class StateRec(Rec, StatePlace):
    """``text``: what the person sees in this state, word for word where it is known, and what they can do."""


class StepPlace(OfSheet):
    screen: str = Field(default="", description="The number of our screen it happens on, or empty.")


class StepRec(Rec, StepPlace):
    """``text``: what the person does and what they see then."""

    wants: str = Field(default="", description="What they want to know or reach at this moment.")
    fears: str = Field(default="", description="What makes them hesitate at this moment.")


class WhatIfPlace(OfSheet):
    case: str = Field(description="What happens, in one sentence.")


class WhatIfRec(Rec, WhatIfPlace):
    """``text``: the way out: what the app does and what the person can do."""


class MessagePlace(OfSheet):
    moment: str = Field(description="When it comes.")
    to: str = Field(default="", description="Who gets it.")


class MessageRec(Rec, MessagePlace):
    """``text``: the words of the message."""


class StoryRec(Rec):
    """``text``: 'As a ..., I want ..., so that ...'."""

    done_when: list[str] = Field(
        default_factory=list, description="Checks a tester answers with yes or no."
    )


class ButtonPlace(OfSheet):
    name: str = Field(description="The words on it, or its icon in words.")


class ButtonRec(Rec, ButtonPlace):
    """``text``: where it stands, how large it is, and when it is there."""

    states: list[str] = Field(
        default_factory=list,
        description="Each state with its look: 'ready: filled', 'not possible: grey, says why', 'working: ...'.",
    )
    follows: str = Field(
        default="", description="What happens after the touch, here and for the other side."
    )


class OptionPlace(OfSheet):
    piece: str = Field(description="The part of the screen it is for.")
    option: str = Field(description="The name of the component.")


class OptionRec(Rec, OptionPlace):
    """``text``: how the component looks and works."""

    fits_when: str = Field(default="", description="When it is the better choice.")


class LayoutRec(OfSheet):
    """One layout for OUR screen. Its zones, parts and touches stand in their own lists."""

    layout: str = Field(description="A letter for this layout: a, b or c.")
    name: str = Field(description="Two or three words that say what is special about it.")
    rests_on: list[str] = Field(
        default_factory=list, description="The layouts and finds it learns from (Y.., K..)."
    )
    text: str = Field(description="Its idea in one sentence.")
    good_when: str = Field(default="", description="When this one is the better choice.")
    fixed: str = Field(default="", description="What stays in place while the rest scrolls.")
    scrolls: str = Field(default="", description="What scrolls, and in which direction.")
    layers: str = Field(default="", description="What lies above what.")
    style: str = Field(default="", description="How the user's style and colours show in it.")


class ZoneRec(OfSheet):
    layout: str = Field(description="The letter of the layout.")
    zone: str = Field(description="The name of the zone. Zones are listed from top to bottom.")
    from_pct: int = Field(ge=0, le=100, description="Upper edge in per cent of the height.")
    to_pct: int = Field(ge=0, le=100, description="Lower edge; the next zone begins there.")


class PartRec(OfSheet):
    layout: str = Field(description="The letter of the layout.")
    zone: str = Field(description="The name of the zone it stands in.")
    what: str = Field(description="The component, for example 'filled button' or 'row'.")
    place: str = Field(description="Where it stands inside the zone.")
    size: str = Field(default="", description="Its size against the screen.")
    shape: str = Field(default="", description="Shape, line, filling, shadow.")
    content: str = Field(default="", description="What stands in it, with real words of our app.")


class TouchRec(OfSheet):
    layout: str = Field(description="The letter of the layout.")
    on: str = Field(description="What is tapped, swiped, pulled or held.")
    follows: str = Field(description="What happens and what comes next.")


class ValuePlace(OfSheet):
    field: str = Field(description="Which detail of the thing it is for.")
    kind: Literal["usual", "list", "longest", "hard_case"]
    language: str = Field(default="", description="ISO 639-1 code when the value has a language.")


class ValueRec(Rec, ValuePlace):
    """``text``: the value itself, or the list."""


class FigurePlace(OfSheet):
    what: str = Field(description="What the figure is of.")


class FigureRec(Rec, FigurePlace):
    """``text``: the figure in words, with its unit and how many sources say it."""

    low: str = Field(default="", description="The lowest figure found, with its unit.")
    high: str = Field(default="", description="The highest figure found, with its unit.")


class WordPlace(OfSheet):
    word: str
    language: str = Field(default="", description="ISO 639-1 code.")


class WordRec(Rec, WordPlace):
    """``text``: where and how it is used."""

    meaning: str = Field(default="", description="What it means, when that is not plain.")


class RunsInRec(OfSheet):
    runs_in: Literal["expo_go", "development_build", "not_stated"] = Field(
        description="Only what a find says; not_stated when none says it."
    )


class VerdictRec(OfSheet):
    verdict: Literal["fits", "differs", "mixed", "not_found"]


class AnsweredRec(OfSheet):
    n: int = Field(description="The number of a builder's question the sheet now answers.")


class FeaturesOut(R):
    lines: list[FeatureRec] = Field(default_factory=list)
    states: list[StateRec] = Field(default_factory=list)


class JourneysOut(R):
    lines: list[JourneyRec] = Field(default_factory=list)
    steps: list[StepRec] = Field(default_factory=list)
    what_ifs: list[WhatIfRec] = Field(default_factory=list)
    messages: list[MessageRec] = Field(default_factory=list)
    stories: list[StoryRec] = Field(default_factory=list)


class ScreensOut(R):
    lines: list[ScreenRec] = Field(default_factory=list)
    buttons: list[ButtonRec] = Field(default_factory=list)
    states: list[StateRec] = Field(default_factory=list)
    components: list[OptionRec] = Field(default_factory=list)
    layouts: list[LayoutRec] = Field(default_factory=list)
    zones: list[ZoneRec] = Field(default_factory=list)
    parts: list[PartRec] = Field(default_factory=list)
    touches: list[TouchRec] = Field(default_factory=list)


class ContentOut(R):
    values: list[ValueRec] = Field(default_factory=list)
    figures: list[FigureRec] = Field(default_factory=list)
    words: list[WordRec] = Field(default_factory=list)


class BuildOut(R):
    lines: list[BuildRec] = Field(default_factory=list)
    runs_in: list[RunsInRec] = Field(default_factory=list)


class AnswersOut(R):
    lines: list[AnswerRec] = Field(default_factory=list)
    verdicts: list[VerdictRec] = Field(default_factory=list)


SheetsOut = FeaturesOut | JourneysOut | ScreensOut | ContentOut | BuildOut | AnswersOut


class Again(R):
    """What a second writing says on top of the sheets."""

    answered: list[AnsweredRec] = Field(default_factory=list)


class FeaturesAgain(Again, FeaturesOut):
    pass


class JourneysAgain(Again, JourneysOut):
    pass


class ScreensAgain(Again, ScreensOut):
    pass


class ContentAgain(Again, ContentOut):
    pass


class BuildAgain(Again, BuildOut):
    pass


class AnswersAgain(Again, AnswersOut):
    pass
