"""The research book (``research.book.v1``): how the best apps already solve what one package asks for.

One JSON file of numbered records, in eleven parts. ``research_book.md`` is printed from it by code
(``book/printer.py``); nothing is written twice. The readers are the later agents: Spec, Verify and, most of all, the
front-end engine that writes the React Native code.

* **Numbers.** A sheet carries the number of the package record it belongs to; those are taken as they are, their form is
  never assumed. New records: ``X`` app, ``K`` find, ``Y`` layout reference, ``D`` look direction, ``J`` content,
  ``H`` build hint, ``E`` offer, ``Z`` not found, ``Q`` source page.
* **Marks.** Every :class:`Line` has exactly one: ``found`` (read on a page: has find ids), ``usual`` (well known, no page
  found) or ``advice`` (our conclusion: names the finds it rests on). Layouts have their own three: ``seen`` (from a
  picture), ``described`` (from text), ``basic`` (own thinking).
* **Exact figures of a layout** (shares of height and width) stand in fields of their own, so the check "every number in a
  sheet stands in a find or in the package" reads running text only.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

BOOK_SCHEMA = "research.book.v1"
BOOK_FILE = "research_book.json"
BOOK_PRINT = "research_book.md"

Mark = Literal["found", "usual", "advice"]
LayoutMark = Literal["seen", "described", "basic"]
AppKind = Literal["rival", "leader", "neighbour"]
Depth = Literal["full", "short"]
PageKind = Literal[
    "help",  # help centre or support article
    "store",  # app store page
    "reviews",
    "maker",  # the maker's own site, blog or release notes
    "experience",  # people who use or run it: forums, interviews, field reports
    "docs",  # official developer documentation
    "design",  # design story, case study, redesign
    "list",  # a content list or a reference page
    "other",
    "agency",  # app agencies, listicles, template shops: ranked last
]
FindKind = Literal[
    "how", "rule", "figure", "state", "wrong", "praise", "words", "content", "design", "build"
]
Verdict = Literal["fits", "differs", "no_evidence"]


class Rec(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Line(Rec):
    """One statement of the book with its mark."""

    text: str
    mark: Mark
    finds: list[str] = Field(default_factory=list)  # K ids; needed for "found"


# --------------------------------------------------------------------------------------------- 11 sources and the finds
class SourcePage(Rec):
    """``Q01``: a page the agent read."""

    id: str
    url: str
    title: str = ""
    site: str = ""
    kind: PageKind = "other"
    app: str = ""  # an X id when the page belongs to an app of the cast
    published: date | None = None
    read: date
    language: str = ""
    words: int = 0
    search: str = ""  # the trace id of the search or step that found it
    query: str = ""  # the words of that search, "" when a link or the store led here
    gone: bool = False  # at the end of the run the site had no such page any more; the words stand in its stored copy


class Find(Rec):
    """``K01``: one fact, one quote, one page. Kept only when code found the quote on the stored page."""

    id: str
    fact: str
    quote: str
    page: str  # a Q id
    kind: FindKind = "how"
    app: str = ""  # an X id, "" when it is about no app of the cast
    app_name: str = ""  # the app as the page names it
    orders: list[str] = Field(default_factory=list)  # package numbers or order ids it serves
    question: str = ""  # the id of the question it answers, "" for the first reading of an app
    language: str = ""
    against: list[str] = Field(default_factory=list)  # package numbers it speaks against
    thin: bool = False  # true, and not exact: it goes into a sheet when there is room
    note: str = ""


class NotFound(Rec):
    """``Z01``: what was looked for and not found, with the searches that were tried."""

    id: str
    about: list[str] = Field(default_factory=list)
    question: str
    searches: list[str] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------------- 2 app profiles
class ReviewPoint(Line):
    reviews: int = 0  # how many of the reviews that were read say it (counted by code)


class ReviewStats(Rec):
    """Counted by code from the reviews that were read. ``first`` and ``last`` say from when they are."""

    read: int = 0
    low: int = 0  # with one or two stars
    high: int = 0  # with four or five stars
    first: date | None = None
    last: date | None = None
    rating: str = ""  # the store's own average, as text
    ratings: int = 0  # how many ratings the store counts


class AppFeature(Rec):
    name: str
    finds: list[str] = Field(default_factory=list)


class AppProfile(Rec):
    """``X01``: one app of the cast, taken apart as a whole."""

    id: str
    name: str
    kind: AppKind
    why: str  # why it was chosen; for a neighbour: which of our moments it solves best
    platforms: list[str] = Field(default_factory=list)  # ios, android, web
    site: str = ""
    store: str = ""
    help: str = ""
    in_short: Line | None = None
    menu: list[Line] = Field(default_factory=list)
    screens: list[Line] = Field(default_factory=list)
    main_path: list[Line] = Field(default_factory=list)  # step by step
    states: list[Line] = Field(default_factory=list)  # empty, taken, closed, offline; messages
    look: list[Line] = Field(default_factory=list)
    words: list[Line] = Field(default_factory=list)  # the words it uses for things and buttons
    praise: list[ReviewPoint] = Field(default_factory=list)
    hate: list[ReviewPoint] = Field(default_factory=list)
    limits: list[Line] = Field(default_factory=list)
    features: list[AppFeature] = Field(default_factory=list)
    reviews: ReviewStats = Field(default_factory=ReviewStats)
    not_seen: list[str] = Field(
        default_factory=list
    )  # what no page of it showed ("not seen", never "not there")


# ----------------------------------------------------------------------------------------------------- 3 the must-haves
class MustHave(Rec):
    feature: str
    seen_in: list[str] = Field(default_factory=list)  # X ids, counted by code
    of: int = 0  # how many apps were taken apart
    level: Literal["must_have", "common", "special"] = "common"
    ours: Literal["there", "refused", "later", "missing"] = "missing"
    numbers: list[str] = Field(default_factory=list)  # the package records it belongs to
    finds: list[str] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------- parts used by sheets
class AppWay(Rec):
    """How one app does it."""

    app: str  # an X id, or the name of an app outside the cast whose own page was read
    steps: list[Line] = Field(default_factory=list)
    good: str = ""  # what is good about it, in one sentence
    weak: str = ""


class StateNote(Line):
    """One state; ``text`` says what the person sees, ``way_out`` what they can do."""

    state: str
    way_out: str = ""


class OpenPoint(Rec):
    """What the package leaves open and no page can answer. ``until_then`` is a safe answer to build with."""

    question: str
    belongs_to: Literal["spec", "user"]
    until_then: str = ""


class GuessNote(Line):
    """A figure or small decision the package only guessed, against what was found."""

    number: str  # the package number it stands under
    guess: str
    verdict: Verdict = "no_evidence"


class SheetBase(Rec):
    number: str  # the package number, as it is
    name: str
    depth: Depth = "full"
    neighbours: list[str] = Field(default_factory=list)  # package numbers
    in_short: Line | None = None
    open_points: list[OpenPoint] = Field(default_factory=list)
    guesses: list[GuessNote] = Field(default_factory=list)
    against_user: list[Line] = Field(
        default_factory=list
    )  # a find that contradicts the user: the user wins
    advice: list[Line] = Field(default_factory=list)
    not_found: list[str] = Field(default_factory=list)  # Z ids


# --------------------------------------------------------------------------------------------------- 4 feature sheets
class FeatureSheet(SheetBase):
    ways: list[AppWay] = Field(default_factory=list)  # two to four apps, one by one
    steps: list[Line] = Field(default_factory=list)  # the best way for our app, step by step
    states: list[StateNote] = Field(default_factory=list)
    limits: list[Line] = Field(default_factory=list)
    special: list[Line] = Field(default_factory=list)
    goes_wrong: list[Line] = Field(default_factory=list)
    other_side: list[Line] = Field(default_factory=list)


# --------------------------------------------------------------------------------------------------- 5 journey sheets
class JourneyStep(Rec):
    step: str  # the step of the package
    screen: str = ""  # its screen number
    does: Line
    wants: Line
    fears: Line


class WhatIf(Line):
    """``text`` is the way out."""

    case: str


class MessageNote(Line):
    """``text`` is the proposed wording."""

    when: str
    to: str = ""


class UserStory(Rec):
    """A proposal: Spec makes it final."""

    who: str
    wants: str
    so_that: str
    done_when: list[str] = Field(default_factory=list)
    finds: list[str] = Field(default_factory=list)


class JourneySheet(SheetBase):
    ways: list[AppWay] = Field(default_factory=list)
    steps: list[JourneyStep] = Field(default_factory=list)
    gives_up: list[Line] = Field(default_factory=list)
    what_if: list[WhatIf] = Field(default_factory=list)
    messages: list[MessageNote] = Field(default_factory=list)
    stories: list[UserStory] = Field(default_factory=list)


# --------------------------------------------------------------------------------------------------------- 6 layouts
class Part(Rec):
    """One component inside a zone. ``width`` and ``height`` are percent of the screen, 0 when it cannot be told."""

    what: str
    place: str = ""  # left, centre, bottom right of the photo ...
    width: int = Field(default=0, ge=0, le=100)
    height: int = Field(default=0, ge=0, le=100)
    shape: str = ""  # square, pill, softly rounded, outlined, filled ...
    content: str = ""
    text_style: str = ""  # size and weight of its text, against the other text
    colour: str = ""  # by role: ground, main, quiet text ...
    tap: str = ""  # what a tap or a swipe does and what comes next
    states: str = ""  # selected, disabled, with a badge ...


class Zone(Rec):
    """A band of the screen from ``top`` to ``bottom`` percent of its height."""

    name: str
    top: int = Field(ge=0, le=100)
    bottom: int = Field(ge=0, le=100)
    behaves: Literal["fixed", "scrolls", "floats"] = "scrolls"
    above: str = ""  # what it lies on top of, "" when nothing
    parts: list[Part] = Field(default_factory=list)


class ColourUse(Rec):
    role: str  # ground, card, text, main action, accent, warning ...
    colour: str  # in words or as #RRGGBB


class LayoutBody(Rec):
    """So exact that somebody could draw the screen without seeing it. Text only, never a picture."""

    idea: str  # the screen in one sentence: one thing at a time, scrolls ...
    zones: list[Zone] = Field(default_factory=list)
    after: list[str] = Field(default_factory=list)  # what follows a tap or a swipe, step by step
    colours: list[ColourUse] = Field(default_factory=list)
    letters: str = ""  # sizes and weights against each other
    density: str = ""  # spacing, how much fits on one screen
    states: list[str] = Field(default_factory=list)  # states that can be seen or are described


class LayoutRef(LayoutBody):
    """``Y01``: a screen of a real app."""

    id: str
    app: str = ""  # an X id
    app_name: str = ""
    screen: str
    mark: LayoutMark
    read: date
    page: str = ""  # the Q id of the page that shows or describes it
    finds: list[str] = Field(default_factory=list)  # for "described"
    helps: list[str] = Field(default_factory=list)  # package screen numbers
    good: list[str] = Field(default_factory=list)
    not_to_take: list[str] = Field(default_factory=list)


class OurLayout(LayoutBody):
    """A proposal for one of our screens, in the user's style. Always our advice."""

    name: str
    fits_when: str = ""
    borrows: list[str] = Field(default_factory=list)  # Y and K ids
    trade_off: str = ""


# ----------------------------------------------------------------------------------------------------- 6 screen sheets
class ContentPart(Line):
    """``text`` says what stands there and why it stands at this place of the order."""

    part: str


class ButtonNote(Line):
    """``text`` says when it is there and what it does."""

    button: str
    states: list[str] = Field(default_factory=list)
    follows: str = ""


class ComponentOption(Line):
    """``text`` says how it works here."""

    part: str
    option: str
    fits_when: str = ""


class ScreenSheet(SheetBase):
    main: bool = False
    ways: list[AppWay] = Field(default_factory=list)  # how good apps solve this screen
    rules: list[Line] = Field(default_factory=list)
    data: list[Line] = Field(default_factory=list)  # what the screen reads and saves
    pictures: list[Line] = Field(default_factory=list)
    first_question: Line | None = None
    content: list[ContentPart] = Field(default_factory=list)  # in order of importance
    buttons: list[ButtonNote] = Field(default_factory=list)
    states: list[StateNote] = Field(default_factory=list)
    filter_sort: list[Line] = Field(default_factory=list)
    components: list[ComponentOption] = Field(default_factory=list)
    references: list[str] = Field(default_factory=list)  # Y ids
    no_reference: str = ""  # why there are fewer than two apps to look at
    layouts: list[OurLayout] = Field(default_factory=list)


# --------------------------------------------------------------------------------------------------------- 7 the look
class Palette(Rec):
    """Named roles, each ``#RRGGBB``. Code checks the contrast."""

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


class Typeface(Rec):
    family: str
    use: str  # headlines, text, figures
    scripts: list[str] = Field(
        default_factory=list
    )  # filled by code from the list of free typefaces
    why: str = ""


class Direction(Rec):
    """``D01``: one complete direction. Parts of two directions are never mixed. Always our advice."""

    id: str
    name: str
    idea: str  # one sentence
    fits: str = ""  # how it stays inside the user's style and colours
    light: Palette
    dark: Palette | None = None  # None when the user refused a dark look
    typefaces: list[Typeface] = Field(default_factory=list)
    shapes: str = ""
    density: str = ""
    pictures: str = ""
    icons: str = ""
    components: list[str] = Field(default_factory=list)
    motion: list[str] = Field(default_factory=list)
    moment: str = ""  # the one moment people remember
    borrows: list[str] = Field(default_factory=list)  # Y and K ids
    keep_away: list[str] = Field(default_factory=list)


class LookPart(Rec):
    frame: str = ""  # the user's style and colours, which every direction keeps
    colours_open: bool = False
    all_do: list[Line] = Field(default_factory=list)
    nobody_does: list[Line] = Field(default_factory=list)
    directions: list[Direction] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------- 8 content, 9 build hints
class FigureNote(Line):
    """``text`` says what the figure counts."""

    low: str
    high: str = ""
    unit: str = ""
    sources: int = 0  # on how many different sites (counted by code)


class ContentRecord(Rec):
    """``J01``: real content for a thing the app keeps."""

    id: str
    about: list[str] = Field(default_factory=list)  # package numbers
    thing: str
    language: str = ""
    entries: list[Line] = Field(default_factory=list)  # real names and list entries
    samples: list[Line] = Field(
        default_factory=list
    )  # rows nobody could find: made by us from the package
    figures: list[FigureNote] = Field(default_factory=list)
    longest: list[Line] = Field(default_factory=list)
    hard_cases: list[Line] = Field(default_factory=list)
    words: list[Line] = Field(default_factory=list)  # what people really call it


class BuildHint(Rec):
    """``H01``: a hint for one special part of this app, never a fixed version."""

    id: str
    part: str
    about: list[str] = Field(default_factory=list)
    offers: list[Line] = Field(default_factory=list)  # what Expo or React Native offers
    runs_in: Literal["expo_go", "development_build", "not_sure"] = "not_sure"
    runs_note: str = ""
    problems: list[Line] = Field(default_factory=list)
    link: str = ""  # the official page, filled by code from the finds
    read: date | None = None


# ---------------------------------------------------------------------------------------- 10 offers and warnings, look-ups
class Offer(Rec):
    """``E01``: a feature the user may add. Never one they refused."""

    id: str
    name: str
    why: Line
    seen_in: list[str] = Field(default_factory=list)
    of: int = 0
    about: list[str] = Field(default_factory=list)


class Side(Rec):
    text: str
    find: str
    when: date | None = None


class Contradiction(Rec):
    topic: str
    about: list[str] = Field(default_factory=list)
    sides: list[Side] = Field(default_factory=list)


class LookUpAnswer(Rec):
    """The short answer to one "please look this up" of the package."""

    number: str
    question: str
    helps: list[str] = Field(default_factory=list)
    answer: list[Line] = Field(default_factory=list)
    not_found: list[str] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------------------- the book
class BookCounts(Rec):
    """Filled by code from the trace."""

    searches: int = 0
    pages: int = 0
    pictures: int = 0
    calls: int = 0
    fallbacks: int = 0
    gap_rounds: int = 0
    finds_kept: int = 0
    finds_dropped: int = 0
    cost_micros: int = 0


class OrderStamp(Rec):
    """What an order looked like when its sheet was written: a later run keeps the sheets whose stamp is the same."""

    id: str
    stamp: str


class Book(Rec):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    schema_: Literal["research.book.v1"] = Field(default=BOOK_SCHEMA, alias="schema")
    label: str = ""  # STAND-IN, MOCK, SEARCH-ONLY; "" for a live run
    status: Literal["complete", "partial"] = "complete"
    gaps: list[str] = Field(default_factory=list)  # why it is partial, in plain words
    run_id: str = ""
    as_of: date
    program_id: str = ""
    brief_hash: str = ""
    package_hash: str = ""
    size: str = ""
    languages: list[str] = Field(default_factory=list)
    country: str = ""  # "" when the package leaves it open
    summary: list[Line] = Field(default_factory=list)  # the five things that matter most
    apps: list[AppProfile] = Field(default_factory=list)
    no_rival: str = ""  # said when no direct rival exists
    must_haves: list[MustHave] = Field(default_factory=list)
    everywhere: list[Line] = Field(
        default_factory=list
    )  # what holds on every page where the package is silent
    features: list[FeatureSheet] = Field(default_factory=list)
    journeys: list[JourneySheet] = Field(default_factory=list)
    screens: list[ScreenSheet] = Field(default_factory=list)
    layouts: list[LayoutRef] = Field(default_factory=list)
    look: LookPart = Field(default_factory=LookPart)
    content: list[ContentRecord] = Field(default_factory=list)
    hints: list[BuildHint] = Field(default_factory=list)
    offers: list[Offer] = Field(default_factory=list)
    look_ups: list[LookUpAnswer] = Field(default_factory=list)
    contradictions: list[Contradiction] = Field(default_factory=list)
    not_found: list[NotFound] = Field(default_factory=list)
    finds: list[Find] = Field(default_factory=list)
    sources: list[SourcePage] = Field(default_factory=list)
    orders: list[OrderStamp] = Field(default_factory=list)
    refs: dict[str, str] = Field(
        default_factory=dict
    )  # id in the older Brief -> number in the package
    counts: BookCounts = Field(default_factory=BookCounts)

    def to_json_dict(self) -> dict[str, Any]:
        return self.model_dump(mode="json", by_alias=True)


def sheets_of(book: Book) -> Iterator[FeatureSheet | JourneySheet | ScreenSheet]:
    yield from book.features
    yield from book.journeys
    yield from book.screens


def walk(node: Any, path: str = "") -> Iterator[tuple[str, BaseModel]]:
    """Every record under ``node`` with its address, depth first: ``states[2]``, ``ways[0].steps[1]``."""
    if isinstance(node, BaseModel):
        yield path, node
        for name in type(node).model_fields:
            yield from walk(getattr(node, name), f"{path}.{name}" if path else name)
    elif isinstance(node, (list, tuple)):
        for i, item in enumerate(node):
            yield from walk(item, f"{path}[{i}]")


def lines_of(node: Any, path: str = "") -> Iterator[tuple[str, Line]]:
    """Every marked line under ``node`` with its address."""
    for where, rec in walk(node, path):
        if isinstance(rec, Line):
            yield where, rec
