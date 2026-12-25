"""The research book (``research.book.v1``): how the best apps already solve what this app needs.

One numbered record per thing. A sheet keeps the number of the package it belongs to (``F07``, ``P02``, ``S03``, ``L01``,
``R07``: taken as they are, their form is never assumed). New records: X app, K find, Y layout reference, D look direction,
J content, H build hint, E offer, Z not found, Q source page.

**A sheet is a body plus what code knows** (number, name, neighbours, what is open). A model writes the content of a body as
flat records (the gateway's schemas may nest five levels at most, which every vendor accepts); code puts the body together.

**Every line has one mark** (``Line``). ``found``: read on a page, ``rests_on`` names the finds. ``usual``: well known for
this kind of app, no page found, ``rests_on`` is empty. ``advice``: our conclusion, ``rests_on`` names what it rests on.
Layouts have their own three marks (``LayoutMark``).

**Every line has an address**: its place in the file, counted from 1, for example ``S03.states.2`` or
``F02.app_ways.1.steps.3`` (``domain/book_lines.py``). The address is not stored, so it cannot be wrong.

Text and lists only: no field holds a picture or the text of a page.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SCHEMA = "research.book.v1"

Mark = Literal["found", "usual", "advice", "package"]
LayoutMark = Literal["seen", "described", "basic"]
SheetSize = Literal["full", "short"]
AppKind = Literal["rival", "leader", "neighbour"]
RunLabel = Literal["live", "stand-in", "mock", "search-only"]
StateKind = Literal[
    "first_time",
    "empty",
    "loading",
    "failed",
    "offline",
    "full",
    "too_late",
    "nothing_found",
    "waiting",
    "blocked",
    "done",
    "other",
]
MUST_STATES: tuple[StateKind, ...] = ("empty", "loading", "failed", "offline", "full", "too_late")
"""What every main screen says something about (section 5, part 6 of the order)."""
FindKind = Literal[
    "steps",  # what a person does and sees, in order
    "rule",  # a rule, limit or figure with its unit
    "state",  # empty, failed, full, too late, no internet
    "problem",  # what goes wrong, a complaint
    "praise",
    "layout",  # where something stands on a screen
    "look",  # colour, type, shape, motion
    "words",  # words a person reads or uses
    "content",  # real lists, names, figures of the things the app keeps
    "build",  # what the platform or a library offers
    "feature",  # the app has it
    "other",
]
SourceKind = Literal[
    "help",  # the maker's help centre
    "store",  # a store page
    "review",  # reviews of people who use it
    "maker",  # the maker's own site
    "story",  # a design story or an interview with the makers
    "docs",  # official documentation of a platform or library
    "people",  # a forum, a blog of somebody with experience
    "public",  # a public body, a house, a club: its own rules
    "press",
    "agency",  # sells app development: ranked last
    "list",  # "the ten best": ranked last
    "other",
]


class B(BaseModel):
    """Every part of the book: closed (a stray field is a bug) and never changed after it was made."""

    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------------------------------------------------------------------------------------------------------- lines


class Line(B):
    text: str = Field(
        description="One thing, said exactly: numbers and words instead of 'easy' or 'modern'."
    )
    mark: Mark = Field(
        description="found = stands in the finds named in rests_on; usual = well known for this kind of app, "
        "no find says it; advice = our conclusion from what rests_on names; package = the user's own package says it."
    )
    rests_on: list[str] = Field(
        default_factory=list,
        description="found: the numbers of the finds (K..). advice: what it rests on (K.., Y.., X.. or a number of "
        "the package). package: the numbers of the package. usual: empty.",
    )


class StateLine(Line):
    """``text``: what the person sees in this state and what they can do."""

    state: StateKind
    name: str = Field(
        default="", description="A short name of the state, for example 'Two people at once'."
    )


class ButtonLine(Line):
    """``text``: where it stands and when it is there."""

    name: str = Field(description="The words on it, or its icon in words.")
    states: list[str] = Field(
        default_factory=list,
        description="Its states with their looks: ready, not possible, working, done.",
    )
    follows: str = Field(
        default="", description="What happens after the touch, also what the other side sees."
    )


class WhatIfLine(Line):
    """``text``: the way out."""

    case: str = Field(description="What happens, in one sentence.")


class MessageLine(Line):
    """``text``: the words of the message."""

    moment: str = Field(description="When it comes.")
    to: str = Field(default="", description="Who gets it.")


class JourneyStep(Line):
    """``text``: what the person does and sees."""

    screen: str = Field(default="", description="The number of our screen, when it is one of ours.")
    wants: str = Field(default="", description="What they want to know or reach at this moment.")
    fears: str = Field(default="", description="What makes them hesitate at this moment.")


class StoryLine(Line):
    """``text``: 'As a ..., I want ..., so that ...'. A proposal: Spec makes it final."""

    done_when: list[str] = Field(
        default_factory=list, description="Checks a tester can answer with yes or no."
    )


class OptionLine(Line):
    """``text``: how the component looks and works."""

    part: str = Field(description="The part of the screen it is for.")
    option: str = Field(description="The name of the component.")
    fits_when: str = Field(default="", description="When it is the better choice.")


class FigureLine(Line):
    """``text``: the figure in words, with its unit and what it is of."""

    what: str
    low: str = Field(default="", description="The lowest figure found, with its unit.")
    high: str = Field(default="", description="The highest figure found, with its unit.")


class ContentLine(Line):
    """``text``: the value itself, or the list."""

    field: str = Field(description="Which detail of the thing it is for.")
    kind: Literal["usual", "list", "longest", "hard_case"]
    language: str = Field(
        default="", description="The language of the value (ISO 639-1), when it has one."
    )


class WordLine(Line):
    """``text``: where and how it is used."""

    word: str
    language: str = ""
    meaning: str = ""


class ReviewLine(Line):
    """``text``: what people praise or hate. The count is made by code from the numbered reviews."""

    count: int = 0
    of: int = 0


# --------------------------------------------------------------------------------------------------------- layouts


class Part(B):
    what: str = Field(
        description="The component, for example 'round button', 'outlined pill', 'card'."
    )
    place: str = Field(
        description="Where it stands inside the zone, for example 'bottom right, over the photo'."
    )
    size: str = Field(
        default="", description="Its size against the screen, for example 'about 12% of the width'."
    )
    shape: str = Field(default="", description="Shape, line, filling, shadow.")
    content: str = Field(default="", description="What stands in it.")


class Zone(B):
    name: str
    from_pct: int = Field(
        ge=0, le=100, description="Upper edge, in per cent of the screen's height."
    )
    to_pct: int = Field(ge=0, le=100, description="Lower edge, in per cent of the screen's height.")
    holds: list[Part] = Field(default_factory=list)


class Touch(B):
    on: str = Field(description="What is tapped, swiped, pulled or held.")
    follows: str = Field(description="What happens and what comes next.")


class ColourUse(B):
    role: str = Field(description="What the colour is for: ground, text, action, line, warning ...")
    colour: str = Field(
        description="The colour in words, with its code only when it can be read off."
    )


class LayoutBody(B):
    """So exact that somebody could draw the screen without seeing it."""

    in_short: str = Field(description="How the screen is arranged, in one sentence.")
    zones: list[Zone] = Field(
        description="From top to bottom; together they cover the whole height."
    )
    fixed: str = Field(default="", description="What stays in place while the rest scrolls.")
    scrolls: str = Field(default="", description="What scrolls, and in which direction.")
    layers: str = Field(default="", description="What lies above what.")
    touches: list[Touch] = Field(default_factory=list)
    colours: list[ColourUse] = Field(default_factory=list)
    letters: str = Field(
        default="", description="Sizes and weights of the text, from large to small."
    )
    density: str = Field(default="", description="Density and spacing.")
    states: list[str] = Field(
        default_factory=list, description="States that can be seen or are described."
    )
    good: list[str] = Field(default_factory=list, description="What is good about it, and why.")
    not_to_take: list[str] = Field(
        default_factory=list,
        description="Their logo, their own icons, their texts, what the user refused.",
    )


class LayoutReference(LayoutBody):
    id: str  # Y01
    app: str  # X id; "" for a basic structure
    screen: str  # what this screen is in that app
    helps: list[str] = Field(default_factory=list)  # our numbers it is a reference for (S.., F..)
    mark: LayoutMark
    source: str = ""  # Q id of the page the picture or the text stands on
    seen_on: str = ""  # ISO date
    finds: list[str] = Field(default_factory=list)  # K ids, for a layout described from text


class OurLayout(Line):
    """A layout for OUR screen in the user's chosen style. ``text``: its idea in one sentence. Always advice."""

    name: str
    good_when: str = Field(default="", description="When this one is the better choice.")
    zones: list[Zone]
    fixed: str = ""
    scrolls: str = ""
    layers: str = ""
    touches: list[Touch] = Field(default_factory=list)
    style: str = Field(
        default="", description="How the user's chosen style and colours show in it."
    )


# ---------------------------------------------------------------------------------------------------------- sheets


class AppWay(B):
    """How one app does it."""

    app: str = Field(description="The number of the app (X..).")
    steps: list[Line] = Field(
        default_factory=list, description="What the person does and sees there, step by step."
    )
    details: list[Line] = Field(
        default_factory=list, description="Its limits, states, words, and what is special."
    )


class OpenPoint(B):
    question: str
    who: Literal["spec", "user", "research"]


class SheetHead(B):
    """What code knows about a sheet."""

    id: str
    name: str
    size: SheetSize = "full"
    neighbours: list[str] = Field(default_factory=list)
    open_points: list[OpenPoint] = Field(default_factory=list)
    not_found: list[str] = Field(default_factory=list)  # Z ids


class FeatureBody(B):
    in_short: Line
    app_ways: list[AppWay] = Field(default_factory=list, description="2 to 4 apps, one by one.")
    steps: list[Line] = Field(
        default_factory=list, description="How it usually goes, step by step, across the apps."
    )
    states: list[StateLine] = Field(default_factory=list)
    limits: list[Line] = Field(default_factory=list, description="Usual rules, limits and figures.")
    special_cases: list[Line] = Field(default_factory=list)
    goes_wrong: list[Line] = Field(
        default_factory=list, description="What goes wrong and what people complain about."
    )
    other_side: list[Line] = Field(
        default_factory=list, description="What the other side sees and gets."
    )
    left_open: list[Line] = Field(
        default_factory=list, description="What our package does not say."
    )
    advice: list[Line] = Field(default_factory=list)


class FeatureSheet(FeatureBody, SheetHead):
    pass


class JourneyBody(B):
    in_short: Line
    steps: list[JourneyStep] = Field(default_factory=list)
    app_ways: list[AppWay] = Field(default_factory=list)
    gives_up: list[Line] = Field(default_factory=list, description="Where people give up, and why.")
    what_ifs: list[WhatIfLine] = Field(default_factory=list)
    messages: list[MessageLine] = Field(default_factory=list)
    stories: list[StoryLine] = Field(default_factory=list)
    left_open: list[Line] = Field(default_factory=list)
    advice: list[Line] = Field(default_factory=list)


class JourneySheet(JourneyBody, SheetHead):
    pass


class ScreenBody(B):
    first_question: Line = Field(description="The first question the person has on this screen.")
    content: list[Line] = Field(default_factory=list, description="In the order of importance.")
    buttons: list[ButtonLine] = Field(default_factory=list)
    states: list[StateLine] = Field(default_factory=list)
    filter_sort: list[Line] = Field(default_factory=list)
    components: list[OptionLine] = Field(default_factory=list)
    app_ways: list[AppWay] = Field(default_factory=list)
    our_layouts: list[OurLayout] = Field(
        default_factory=list, description="2 or 3 for a main screen."
    )
    left_open: list[Line] = Field(default_factory=list)
    advice: list[Line] = Field(default_factory=list)


class ScreenSheet(ScreenBody, SheetHead):
    main: bool = False
    layout_refs: list[str] = Field(default_factory=list)  # Y ids


class ContentBody(B):
    values: list[ContentLine] = Field(default_factory=list)
    figures: list[FigureLine] = Field(default_factory=list)
    words: list[WordLine] = Field(default_factory=list)


class ContentSheet(ContentBody, SheetHead):
    thing: str  # T id


class BuildBody(B):
    offers: list[Line] = Field(
        default_factory=list, description="What the platform or a library offers for this part."
    )
    runs_in: Literal["expo_go", "development_build", "not_stated"] = "not_stated"
    problems: list[Line] = Field(
        default_factory=list, description="Known problems and their way out."
    )
    advice: list[Line] = Field(default_factory=list)


class BuildHint(BuildBody, SheetHead):
    helps: list[str] = Field(default_factory=list)
    official: str = ""  # Q id of the official page
    read_on: str = ""


class AnswerBody(B):
    in_short: Line
    lines: list[Line] = Field(default_factory=list)


class Answer(AnswerBody, SheetHead):
    """A 'please look up' of the package, answered shortly."""

    question: str
    helps: list[str] = Field(default_factory=list)


class FigureCheck(SheetHead):
    """A figure the package only guessed, against what was found."""

    ours: str  # the sentence of the package
    verdict: Literal["fits", "differs", "mixed", "not_found"]
    lines: list[Line] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------------- the look


class Palette(B):
    """Every colour as #RRGGBB."""

    ground: str
    card: str
    text: str
    quiet_text: str
    main: str
    text_on_main: str
    second: str
    text_on_second: str
    line: str
    good: str
    warning: str


class Typeface(B):
    family: str
    use: str = Field(description="Headlines, text, figures ...")
    licence: str = Field(default="", description="Free to use in an app, and under which licence.")
    scripts: list[str] = Field(
        default_factory=list, description="Latin, Cyrillic, Greek, Devanagari ..."
    )


class DirectionBody(Line):
    """One complete direction; never mixed with another. ``text``: the idea in one sentence. Always advice."""

    name: str
    light: Palette
    dark: Palette | None = Field(
        default=None, description="null when the user refused a dark look."
    )
    typefaces: list[Typeface]
    shapes: str
    density: str
    pictures: str
    icons: str
    components: str
    motion: str
    moment: str = Field(default="", description="The one thing a person will remember.")
    keeps: str = Field(
        default="", description="How it keeps to the style and colours the user chose."
    )


class Contrast(B):
    pair: str  # "text on ground, light"
    ratio: str  # "7.4", a decimal string
    ok: bool


class LookDirection(DirectionBody):
    id: str  # D01
    contrasts: list[Contrast] = Field(default_factory=list)  # worked out by code


class LookSheet(B):
    all_do: list[Line] = Field(default_factory=list)
    nobody_does: list[Line] = Field(default_factory=list)
    directions: list[LookDirection] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------- apps, table, offers


class AppProfile(B):
    id: str  # X01
    name: str
    kind: AppKind
    why: str  # why it was chosen
    category: str = ""
    store_url: str = ""
    help_url: str = ""
    sources: list[str] = Field(default_factory=list)  # Q ids
    rating: str = ""  # "4.6 of 5, 12,340 ratings"
    reviews_from: str = ""  # ISO dates of the oldest and the newest review read
    reviews_to: str = ""
    reviews_read: int = 0
    main_menu: list[Line] = Field(default_factory=list)
    main_screens: list[Line] = Field(default_factory=list)
    main_path: list[Line] = Field(default_factory=list)
    look: list[Line] = Field(default_factory=list)
    words: list[Line] = Field(default_factory=list)
    limits: list[Line] = Field(default_factory=list)
    features: list[Line] = Field(default_factory=list)
    praised: list[ReviewLine] = Field(default_factory=list)
    hated: list[ReviewLine] = Field(default_factory=list)


class MustHaveRow(B):
    feature: str
    level: Literal["must", "common", "special"]
    seen_in: list[str]  # X ids
    not_seen_in: list[str] = Field(default_factory=list)  # "not seen", never "not there"
    maybe_in: list[str] = Field(
        default_factory=list
    )  # a find on the same number speaks of this app
    maybe_finds: list[str] = Field(default_factory=list)  # those finds
    of: int  # how many apps were looked at
    ours: Literal["there", "later", "refused", "missing"]
    ours_ids: list[str] = Field(default_factory=list)  # numbers of the package
    finds: list[str] = Field(default_factory=list)


class Offer(Line):
    """Something the user may want to decide. Never a refused feature."""

    id: str  # E01
    kind: Literal["feature", "guess", "contradiction"]
    title: str
    about: list[str] = Field(default_factory=list)  # numbers of the package


class NotFound(B):
    id: str  # Z01
    about: list[str]
    what: str
    tried: list[str] = Field(default_factory=list)  # the searches


# ------------------------------------------------------------------------------------------- finds and sources


class Find(B):
    id: str  # K001
    fact: str
    quote: str  # word for word on the page
    source: str  # Q id
    app: str = ""  # X id, "" when it is not about one app
    kind: FindKind = "other"
    about: list[str] = Field(default_factory=list)  # the orders it helps
    read_on: str = ""
    published: str = ""
    language: str = ""
    round: int = 0  # 0 = taking the apps apart, 1 = the first questions, 2 and 3 = the gap rounds


class Source(B):
    id: str  # Q001
    url: str
    title: str = ""
    kind: SourceKind = "other"
    app: str = ""  # X id
    language: str = ""
    read_on: str = ""
    published: str = ""


# ------------------------------------------------------------------------------------------------------ the book


class BookCounts(B):
    searches: int = 0
    pages_read: int = 0
    pictures_read: int = 0
    model_calls: int = 0
    gap_rounds: int = 0
    finds_kept: int = 0
    finds_dropped: int = 0
    cost_micros: int = 0


class BookAbout(B):
    run_id: str
    label: RunLabel
    status: Literal["complete", "partial"]
    made_on: str  # ISO date (UTC)
    app: str  # what the app is, in one sentence of the package
    size: str
    place: str = ""  # "open" when the package does not say it
    languages: list[str] = Field(default_factory=list)
    package_hash: str = ""
    notes: list[str] = Field(
        default_factory=list
    )  # what a reader must know: partial, no pictures, a small book
    counts: BookCounts = BookCounts()


class ResearchBook(B):
    schema_: Literal["research.book.v1"] = Field(default=SCHEMA, alias="schema")
    about: BookAbout
    summary: list[Line] = Field(default_factory=list)
    apps: list[AppProfile] = Field(default_factory=list)
    must_have: list[MustHaveRow] = Field(default_factory=list)
    features: list[FeatureSheet] = Field(default_factory=list)
    paths: list[JourneySheet] = Field(default_factory=list)
    screens: list[ScreenSheet] = Field(default_factory=list)
    layouts: list[LayoutReference] = Field(default_factory=list)
    look: LookSheet = LookSheet()
    content: list[ContentSheet] = Field(default_factory=list)
    build_hints: list[BuildHint] = Field(default_factory=list)
    answers: list[Answer] = Field(default_factory=list)
    figure_checks: list[FigureCheck] = Field(default_factory=list)
    offers: list[Offer] = Field(default_factory=list)
    not_found: list[NotFound] = Field(default_factory=list)
    finds: list[Find] = Field(default_factory=list)
    sources: list[Source] = Field(default_factory=list)

    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)


Sheet = FeatureSheet | JourneySheet | ScreenSheet | ContentSheet | BuildHint | Answer | FigureCheck
