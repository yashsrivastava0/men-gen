"""What a book run works with between its first and its last step. Every shape can be saved and read back, so a run that
was stopped goes on where it was (``book/steps.py``)."""

from __future__ import annotations

from datetime import date
from typing import Literal, TypeVar

from pydantic import Field

from mde_research_agent.domain.book import (
    AppKind,
    AppProfile,
    BuildHint,
    ContentRecord,
    Contradiction,
    Depth,
    FeatureSheet,
    Find,
    FindKind,
    JourneySheet,
    LayoutRef,
    Line,
    LookPart,
    LookUpAnswer,
    MustHave,
    NotFound,
    Offer,
    PageKind,
    Rec,
    ScreenSheet,
)

R = TypeVar("R", bound=Rec)
OrderKind = Literal["feature", "path", "screen", "look", "content", "hints", "look_up", "app"]
View = Literal["user", "other_side", "goes_wrong", "designer", "developer"]


# ------------------------------------------------------------------------------------------------------ step 1: orders
class GuessedFigure(Rec):
    number: str  # the package number (an assumed line or a rule)
    text: str


class Order(Rec):
    """One piece of work. ``id`` is the package number for a feature, path, screen or look-up, else the kind."""

    id: str
    kind: OrderKind
    name: str
    in_short: str = ""  # one line, in our own neutral words of the package
    must: bool = False
    main: bool = False  # a main screen or a main path
    depth: Depth = "full"
    neighbours: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    guesses: list[GuessedFigure] = Field(default_factory=list)
    place_matters: bool = False  # the answer depends on the country (prices, holidays, words)
    rank: int = 0  # 0 first: holes in low ranks get the extra searches
    stamp: str = ""  # hash of everything the package says about it


class StopList(Rec):
    refused: list[str] = Field(default_factory=list)  # never searched, never offered
    left_out: list[str] = Field(default_factory=list)  # topics the book leaves out


# -------------------------------------------------------------------------------------------------------- step 2: cast
class Candidate(Rec):
    """An app that turned up. ``seen`` counts the searches that named it."""

    key: str
    name: str
    maker: str = ""
    about: str = ""  # its own description, cut
    platforms: list[str] = Field(default_factory=list)
    site: str = ""
    store: str = ""
    store_id: str = ""
    store_country: str = ""
    rating: str = ""
    ratings: int = 0
    pictures: list[str] = Field(default_factory=list)  # addresses of store pictures
    reviews: str = ""  # address of its reviews, as the store search gave it
    seen: int = 1
    liked: bool = False  # the user named it
    searches: list[str] = Field(default_factory=list)


class CastApp(Rec):
    id: str  # X01
    name: str
    kind: AppKind
    why: str
    moment: str = ""  # a neighbour: which of our moments it solves
    helps: list[str] = Field(default_factory=list)  # package numbers
    platforms: list[str] = Field(default_factory=list)
    site: str = ""
    store: str = ""
    store_id: str = ""
    store_country: str = ""
    help: str = ""
    rating: str = ""
    ratings: int = 0
    reviews: str = ""
    pictures: list[str] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------- pool: searches and pages
class SearchRecord(Rec):
    id: str  # s0001, also its trace id
    query: str
    objective: str = ""
    family: str = ""
    question: str = ""
    orders: list[str] = Field(default_factory=list)
    provider: str = ""
    urls: list[str] = Field(default_factory=list)
    error: str = ""


class PicturePlace(Rec):
    """A picture a page or the store shows. ``near`` is the text around it, so one can tell what it shows."""

    url: str
    alt: str = ""
    near: str = ""


class PageRecord(Rec):
    """A page of the pool; its text lies in the run folder, never in the book and never in git."""

    id: str  # Q01
    url: str
    title: str = ""
    site: str = ""
    kind: PageKind = "other"
    app: str = ""
    published: date | None = None
    read: date
    language: str = ""
    words: int = 0
    search: str = ""
    query: str = ""
    orders: list[str] = Field(default_factory=list)
    pictures: list[PicturePlace] = Field(default_factory=list)
    links: list[tuple[str, str]] = Field(default_factory=list)  # (address, words)


class PictureRecord(Rec):
    sha256: str
    url: str
    media_type: str
    bytes: int
    width: int = 0
    height: int = 0
    file: str  # inside the run folder


# --------------------------------------------------------------------------------------------- steps 5 to 7: questions
class PlannedSearch(Rec):
    query: str
    family: str = ""
    site: str = ""  # search only here (a help centre)
    place: bool = False  # the words of the place were added


class Question(Rec):
    id: str  # q001
    orders: list[str]
    view: View = "user"
    text: str
    searches: list[PlannedSearch] = Field(default_factory=list)
    round: int = 0  # 0 = the first, 1.. = gap rounds
    must: bool = False


class DroppedFind(Rec):
    fact: str
    quote: str = ""
    page: str = ""
    kind: FindKind = "how"
    orders: list[str] = Field(default_factory=list)
    reason: str  # quote_not_on_page, number_not_in_quote, refused, wrong_kind_of_app, other_question, left_out, double
    note: str = ""


# ------------------------------------------------------------------------------------------- steps 8 to 11: the writing
class SheetSet(Rec):
    """All sheets of one pass. A number stands at most once in each list."""

    features: list[FeatureSheet] = Field(default_factory=list)
    journeys: list[JourneySheet] = Field(default_factory=list)
    screens: list[ScreenSheet] = Field(default_factory=list)
    content: list[ContentRecord] = Field(default_factory=list)
    hints: list[BuildHint] = Field(default_factory=list)
    look_ups: list[LookUpAnswer] = Field(default_factory=list)
    contradictions: list[Contradiction] = Field(default_factory=list)

    def merged(self, newer: SheetSet) -> SheetSet:
        """These sheets with the newer ones in the place of those with the same number; the order stays."""
        return SheetSet(
            features=_replace(self.features, newer.features, "number"),
            journeys=_replace(self.journeys, newer.journeys, "number"),
            screens=_replace(self.screens, newer.screens, "number"),
            content=_replace(self.content, newer.content, "id"),
            hints=_replace(self.hints, newer.hints, "id"),
            look_ups=_replace(self.look_ups, newer.look_ups, "number"),
            contradictions=_replace(self.contradictions, newer.contradictions, "topic"),
        )

    def sheet(self, number: str) -> FeatureSheet | JourneySheet | ScreenSheet | None:
        every = [*self.features, *self.journeys, *self.screens]
        return next((x for x in every if x.number == number), None)


def _replace(old: list[R], new: list[R], key: str) -> list[R]:
    fresh = {getattr(x, key): x for x in new}
    kept = [fresh.pop(getattr(x, key), x) for x in old]
    return [*kept, *fresh.values()]


class BuilderQuestion(Rec):
    """What the reader who writes the screen would still have to make up."""

    order: str
    text: str
    answer_by: Literal["research", "spec", "user"]
    searches: list[str] = Field(default_factory=list)  # proposals, checked by code like every query
    safe_answer: str = ""  # what the developer builds when nobody answers


class BookState(Rec):
    """Everything a run knows. Each step fills its own fields and nothing else."""

    orders: list[Order] = Field(default_factory=list)
    stop: StopList = Field(default_factory=StopList)
    candidates: list[Candidate] = Field(default_factory=list)
    cast: list[CastApp] = Field(default_factory=list)
    no_rival: str = ""
    profiles: list[AppProfile] = Field(default_factory=list)
    layouts: list[LayoutRef] = Field(default_factory=list)
    must_haves: list[MustHave] = Field(default_factory=list)
    questions: list[Question] = Field(default_factory=list)
    finds: list[Find] = Field(default_factory=list)
    dropped: list[DroppedFind] = Field(default_factory=list)
    not_found: list[NotFound] = Field(default_factory=list)
    drafts: SheetSet = Field(default_factory=SheetSet)
    builder_first: list[BuilderQuestion] = Field(default_factory=list)
    builder_last: list[BuilderQuestion] = Field(default_factory=list)
    gap_rounds: int = 0
    sheets: SheetSet = Field(default_factory=SheetSet)
    look: LookPart = Field(default_factory=LookPart)
    summary: list[Line] = Field(default_factory=list)
    offers: list[Offer] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)  # named holes: a service was down, limits reached

    def order(self, order_id: str) -> Order | None:
        return next((o for o in self.orders if o.id == order_id), None)

    def finds_for(self, *order_ids: str) -> list[Find]:
        wanted = set(order_ids)
        return [f for f in self.finds if wanted & set(f.orders)]


# ----------------------------------------------------------------------------------------------------------- the trace
class TraceLine(Rec):
    """One line of ``trace.jsonl``."""

    id: str
    parent: str = ""
    kind: Literal["run", "step", "search", "page", "picture", "call", "note"]
    name: str  # the step, the search family, the site, the call id
    at: str  # UTC, ISO 8601
    ms: int = 0
    orders: list[str] = Field(default_factory=list)
    went_in: str = ""  # in short
    came_out: str = ""
    refs: list[str] = Field(default_factory=list)  # ids of what came out: Q, K, Y ...
    tokens_in: int = 0
    tokens_out: int = 0
    cost_micros: int = 0
    cached: bool = False
    error: str = ""
