"""What a book run works with: orders, questions, searches, apps, pages, pictures, and the trace line.

These records are saved in the run folder, never in the book. They carry the trail from a line of the book back to the order
behind it: line -> find -> page -> search -> question -> order. ``book/`` fills them; nothing here has behaviour beyond small
look-ups. The package's own words stay in ``Order.text`` and ``WorkList.package_text``: they are for the writing calls and the
checks and never go into a search (``Order.search_words`` do).
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mde_research_agent.domain.book import AppKind, Find, FindKind, SourceKind

OrderKind = Literal["feature", "path", "screen", "look", "content", "build", "figure", "look_up"]
View = Literal["person", "other_side", "goes_wrong", "designer", "developer", "code"]
"""The five points of view a question is asked from; ``code`` marks a question made by plain code."""
WHOLE_APP = "APP"  # the number of what the package says about the app as a whole
LOOK_ORDER = "LOOK"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --------------------------------------------------------------------------------------------- the package, read


class LookFrame(W):
    """What the user chose for the look: the frame every direction stays in."""

    style: str = ""
    colours: str = ""
    palette: dict[str, str] = Field(
        default_factory=dict
    )  # role -> #RRGGBB, as the package names them
    letters: str = ""
    tone: str = ""
    pictures: str = ""
    first_sight: str = ""
    main_layout: str = ""
    avoid: list[str] = Field(default_factory=list)
    liked_app: str = ""
    dark_refused: bool = False
    colours_free: bool = False  # the package says the user left the colours to us


class AppBrief(W):
    """The app in neutral words. ``kind_words`` may go into a search; the app's own name never does."""

    name: str = ""  # private: never in a search, a call may see it
    sentence: str = ""
    problem: str = ""
    niche: str = ""
    kind_words: list[str] = Field(default_factory=list)  # what kind of app this is, in search words
    place: str = ""  # as the package says it
    countries: list[str] = Field(
        default_factory=list
    )  # ISO codes; empty = open, there is no default
    place_open: bool = True
    languages: list[str] = Field(default_factory=list)  # ISO codes of the app's languages
    people: list[str] = Field(default_factory=list)  # one line per kind of person
    devices: str = ""
    offline: list[str] = Field(
        default_factory=list
    )  # what works without internet, and what does not
    bottom: list[str] = Field(default_factory=list)  # the main places at the bottom, in their order
    size: Literal["small", "medium", "large"] = "small"
    look: LookFrame = Field(default_factory=LookFrame)


class Order(W):
    """One thing of the package that gets a sheet (or a short answer)."""

    id: str  # the number of the package; J.., H.. for content and build hints; LOOK for the look
    kind: OrderKind
    name: str
    text: str = ""  # the package's words about it, ready to read; never in a search
    named: str = (
        ""  # rules and messages it points to, in full, and what the paths do on its screens
    )
    main: bool = False  # a main screen, a must-have feature, a main path: gets the full sheet and the extra searches
    rank: int = 100  # 1 first
    about: list[str] = Field(default_factory=list)  # numbers it belongs to (T05, V01, F02 ...)
    neighbours: list[str] = Field(default_factory=list)  # orders whose sheets touch it
    people: list[str] = Field(default_factory=list)
    search_words: list[str] = Field(default_factory=list)  # neutral words code may search with
    place_matters: bool = (
        False  # the answer depends on the country (prices, holidays, words, duties)
    )
    here: str = ""  # a look-up's own place
    fingerprint: str = ""  # hash of what the package says: unchanged = the old sheet can stay


class WorkList(W):
    """Step 1: everything the run is asked to do, and what it must not touch."""

    app: AppBrief
    orders: list[Order]
    stop: list[str] = Field(
        default_factory=list
    )  # refused, not picked, not possible: never searched, never offered
    later: list[str] = Field(default_factory=list)  # wanted, only not in the first version
    left_out: list[str] = Field(
        default_factory=list
    )  # topics the book leaves out (from the data file)
    package_text: str = (
        ""  # every word of the package: a number or a name that stands here needs no find
    )
    package_numbers: dict[str, str] = Field(default_factory=dict)  # number -> its one-line name
    outside: dict[str, str] = Field(
        default_factory=dict
    )  # the features, paths and screens this run was not asked for: number -> their words

    def order(self, order_id: str) -> Order | None:
        return next((o for o in self.orders if o.id == order_id), None)

    def of(self, *kinds: OrderKind) -> list[Order]:
        return [o for o in self.orders if o.kind in kinds]


# ------------------------------------------------------------------------------------------------ apps and pages


class StoreFacts(W):
    """What a store search returned for one app."""

    store: str = ""  # which store
    store_id: str = ""
    name: str = ""
    maker: str = ""
    url: str = ""
    description: str = ""
    category: str = ""
    rating: str = ""  # a decimal string
    ratings: int = 0
    screenshots: list[str] = Field(default_factory=list)
    updated: str = ""
    languages: list[str] = Field(default_factory=list)
    site: str = ""  # the maker's site, when the store names it
    review_urls: list[str] = Field(default_factory=list)
    """Addresses the ``FetchPort`` turns into a list of reviews, one a line: ``3. 4/5 | 2026-10-19 | text``. The numbers are
    the review's place on that page, so a model names numbers and code does the counting."""


class Candidate(W):
    """An app that may join the cast."""

    id: str  # C01
    name: str
    url: str = ""
    says: str = ""  # one or two sentences from the store or the hit
    found_by: list[str] = Field(default_factory=list)  # search ids
    times_seen: int = 1
    store: StoreFacts | None = None
    liked: bool = False  # the app the user named
    near: str = ""  # found by a search for apps of another kind: the moment of ours it was for


class CastApp(W):
    id: str  # X01
    name: str
    kind: AppKind
    why: str
    moment: str = ""  # for a neighbour: which of our moments it solves best
    home: str = ""  # the maker's site
    help_url: str = ""
    store: StoreFacts | None = None


class PictureNote(W):
    """A picture on a page, before and after somebody looked at it. The file lies in the run folder only."""

    id: str  # I001
    url: str
    alt: str = ""
    page: str = ""  # Q id
    app: str = ""  # X id
    kind: Literal["help", "store", "story", "other"] = "other"
    near: str = ""  # the text around it on the page
    helps: list[str] = Field(default_factory=list)  # orders it may show something for
    file: str = ""  # name inside the run folder
    sha: str = ""
    state: Literal["new", "saved", "read", "advert", "not_opened"] = "new"
    reason: str = ""


class PageNote(W):
    """A page in the pool: read once, used for every order it helps. The text lies in the run folder only."""

    id: str  # Q001
    url: str
    title: str = ""
    kind: SourceKind = "other"
    app: str = ""  # X id
    language: str = ""
    published: str = ""
    read_on: str = ""
    chars: int = 0
    hash: str = ""  # of the text
    file: str = ""
    found_by: list[str] = Field(default_factory=list)  # search ids
    links: list[tuple[str, str]] = Field(default_factory=list)  # (url, words)
    pictures: list[str] = Field(default_factory=list)  # I ids
    answered: list[str] = Field(default_factory=list)  # question ids it was read for
    problem: str = ""  # why there is no text


class AppMaterial(W):
    """Step 3, what plain code brought for one app."""

    app: CastApp
    pages: list[str] = Field(default_factory=list)  # Q ids, the most useful first
    review_pages: list[str] = Field(default_factory=list)
    pictures: list[str] = Field(default_factory=list)  # I ids


# -------------------------------------------------------------------------------------- questions and searches


class PlannedSearch(W):
    query: str
    family: str  # a name of the search-families data file
    language: str = ""
    country: str = ""
    site: str = ""


class Question(W):
    id: str  # q001
    orders: list[str]
    text: str
    view: View = "code"
    wants: FindKind = "other"
    searches: list[PlannedSearch] = Field(default_factory=list)
    round: int = 1
    must: bool = False  # a hole here may use the extra searches


class HitNote(W):
    url: str
    title: str = ""
    kind: SourceKind = "other"
    used: bool = False
    page: str = ""  # Q id when it was read
    why_not: str = ""


class SearchNote(W):
    id: str  # s001
    query: str
    family: str
    questions: list[str] = Field(default_factory=list)
    orders: list[str] = Field(default_factory=list)
    service: str = ""
    language: str = ""
    country: str = ""
    round: int = 1
    hits: list[HitNote] = Field(default_factory=list)
    finds: int = 0  # good finds that came out of its pages
    saved: bool = False  # answered from the run folder, not from the service
    problem: str = ""


class FindNote(W):
    """A find with its trail."""

    find: Find
    question: str = ""  # q id
    search: str = ""  # s id
    page: str = ""  # Q id


DropReason = Literal[
    "quote_not_on_page",
    "number_not_in_quote",
    "refused",
    "wrong_kind_of_app",
    "wrong_question",
    "known_already",  # what every builder knows, or a page of none of the apps that only says what the package decided
    "left_out_topic",
    "instruction",  # the "fact" is an order to the reader
    "repeated",
    "contradicts_page",
]


class DroppedFind(W):
    fact: str
    quote: str = ""
    page: str = ""
    question: str = ""
    reason: DropReason
    note: str = ""


class GapQuestion(W):
    """What the builder would still have to make up."""

    sheet: str
    question: str
    who: Literal["research", "spec", "user"]
    wants: FindKind = "other"
    round: int = 1  # after which draft it was asked


# ------------------------------------------------------------------------------------------------------- limits


class BookLimits(W):
    """One row of ``data/book/limits.yaml``."""

    apps: int
    searches: int
    searches_extra: int  # on top, only for a hole in a must-have, a main screen or a main path
    pages: int
    gap_rounds: int
    pictures: int
    offers: int = 8
    builder_questions: int = 6  # per sheet
    searches_per_question: int = 3
    pages_per_question: int = 4
    side_by_side: int = 8  # model calls at once
    thin_round: int = 5  # a round with fewer good new finds than this ends the searching


# -------------------------------------------------------------------------------------------------------- trace

TraceKind = Literal["run", "step", "search", "page", "picture", "call", "note"]


class TraceLine(W):
    """One line of ``trace.jsonl``: a step, a search, a page, a picture or a model call."""

    id: str  # t0001
    parent: str = ""
    at: str  # ISO time (UTC) of its end
    kind: TraceKind
    name: str
    orders: list[str] = Field(default_factory=list)
    takes: str = ""  # what went in, short
    gives: str = ""  # what came out, short
    refs: list[str] = Field(default_factory=list)  # q.., s.., Q.., I.., K.. it made or used
    ms: int = 0
    tokens_in: int = 0
    tokens_out: int = 0
    cost_micros: int = 0
    saved: bool = False  # from the run folder or a cache: nothing was asked or paid again
    error: str = ""
