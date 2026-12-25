"""What every step of a book run shares, and what the steps hand to each other."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date

from mde_research_agent.book.ask import Asker
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace
from mde_research_agent.domain.book import (
    Answer,
    AppProfile,
    BuildHint,
    ContentSheet,
    FeatureSheet,
    FigureCheck,
    Find,
    JourneySheet,
    LayoutReference,
    LookSheet,
    MustHaveRow,
    RunLabel,
    ScreenSheet,
    Source,
)
from mde_research_agent.domain.book_work import (
    AppMaterial,
    BookLimits,
    CastApp,
    FindNote,
    GapQuestion,
    Order,
    PageNote,
    PictureNote,
    WorkList,
)
from mde_research_agent.ports.fetch import FetchPort
from mde_research_agent.ports.search import SearchPort


class Numbers:
    """New record numbers: ``K001``, ``Y01``. One counter per letter, so a number is given once in a run."""

    WIDTH = {"K": 3, "Q": 3, "I": 3, "q": 3, "s": 3}

    def __init__(self) -> None:
        self._last: dict[str, int] = {}

    def new(self, letter: str) -> str:
        n = self._last.get(letter, 0) + 1
        self._last[letter] = n
        return f"{letter}{n:0{self.WIDTH.get(letter, 2)}d}"

    def seen(self, ids: Iterable[str]) -> None:
        """Go on after numbers that exist already (a run that goes on, a book that gets one more feature)."""
        for i in ids:
            head = i.rstrip("0123456789")
            digits = i[len(head) :]
            if head and digits:
                self._last[head] = max(self._last.get(head, 0), int(digits))


@dataclass(frozen=True)
class BookPorts:
    """The outside world. ``store`` searches an app store (its hits carry ``SearchHit.store``); ``reserve`` answers when
    ``search`` cannot; ``fetch`` reads pages, review lists and pictures; ``trouble`` says in plain sentences what is wrong
    with a service by now (its key was refused, its credits are used up)."""

    search: SearchPort | None
    store: SearchPort | None
    fetch: FetchPort
    reserve: SearchPort | None = None
    trouble: Callable[[], Sequence[str]] = tuple


@dataclass
class BookContext:
    work: WorkList
    limits: BookLimits
    ports: BookPorts
    ask: Asker
    folder: RunFolder
    trace: Trace
    today: date  # frozen when the run starts: a run that goes on tomorrow keeps its day
    label: RunLabel
    numbers: Numbers = field(default_factory=Numbers)
    private: Callable[[str], bool] = lambda _query: False  # does a query hold something private?
    notes: list[str] = field(default_factory=list)  # for the reader of the book


@dataclass
class Evidence:
    """All that was found, on its way into the sheets."""

    cast: list[CastApp] = field(default_factory=list)
    material: list[AppMaterial] = field(default_factory=list)
    apps: list[AppProfile] = field(default_factory=list)
    must_have: list[MustHaveRow] = field(default_factory=list)
    finds: list[FindNote] = field(default_factory=list)
    layouts: list[LayoutReference] = field(default_factory=list)
    pages: list[PageNote] = field(default_factory=list)
    pictures: list[PictureNote] = field(default_factory=list)
    gaps: list[GapQuestion] = field(default_factory=list)

    def finds_for(self, order_id: str, kinds: Sequence[str] = ()) -> list[Find]:
        """The good finds that help an order, the newest round last."""
        return [
            n.find
            for n in self.finds
            if order_id in n.find.about and (not kinds or n.find.kind in kinds)
        ]

    def layouts_for(self, order_id: str) -> list[LayoutReference]:
        """Seen before described before basic."""
        rank = {"seen": 0, "described": 1, "basic": 2}
        return sorted((y for y in self.layouts if order_id in y.helps), key=lambda y: rank[y.mark])

    def page(self, page_id: str) -> PageNote | None:
        return next((p for p in self.pages if p.id == page_id), None)

    def app_name(self, app_id: str) -> str:
        return next((a.name for a in self.cast if a.id == app_id), "")

    def sources(self) -> list[Source]:
        """Every page that was read, as the book lists it."""
        return [
            Source(
                id=p.id,
                url=p.url,
                title=p.title,
                kind=p.kind,
                app=p.app,
                language=p.language,
                read_on=p.read_on,
                published=p.published,
            )
            for p in self.pages
            if not p.problem
        ]


@dataclass
class Sheets:
    """Every sheet of the book, as a draft or final."""

    features: list[FeatureSheet] = field(default_factory=list)
    paths: list[JourneySheet] = field(default_factory=list)
    screens: list[ScreenSheet] = field(default_factory=list)
    content: list[ContentSheet] = field(default_factory=list)
    build_hints: list[BuildHint] = field(default_factory=list)
    answers: list[Answer] = field(default_factory=list)
    figure_checks: list[FigureCheck] = field(default_factory=list)
    look: LookSheet = field(default_factory=LookSheet)

    def ids(self) -> list[str]:
        parts = (
            self.features,
            self.paths,
            self.screens,
            self.content,
            self.build_hints,
            self.answers,
            self.figure_checks,
        )
        return [s.id for part in parts for s in part]


def in_parts(text: str, chars: int, *, without: str = "") -> str:
    """A long text cut to a size so that every line of it keeps its beginning: the "what if" at the end of a path says
    more than the tenth thing on its list. ``without``: lines that begin so are left out."""
    lines = [x.strip() for x in text.splitlines() if x.strip()]
    lines = [x for x in lines if not (without and x.startswith(without))]
    most = max(map(len, lines), default=0)
    while lines and sum(min(len(x), most) for x in lines) > chars and most > 60:
        most -= 20
    return "\n".join(x if len(x) <= most else _cut(x, most) for x in lines)


def _cut(line: str, most: int) -> str:
    """At the end of a sentence or of an entry of a list when there is one in the second half, else after a word."""
    part = line[:most]
    ends = max(part.rfind("; "), part.rfind(". "))
    return (part[:ends] if ends > most // 2 else part.rsplit(" ", 1)[0]) + " ..."


def with_gist(order: Order, chars: int = 110) -> str:
    """The name and, in a few words, what it is for: a name alone ("House") tells an outsider nothing."""
    first = next((x.strip() for x in order.text.splitlines() if x.strip()), "")
    head, colon, rest = first.partition(": ")
    gist = rest if colon and len(head) < 40 else first
    gist = gist if len(gist) <= chars else gist[:chars].rsplit(" ", 1)[0] + " ..."
    return f"{order.name} ({gist})" if gist and gist != order.name else order.name


def short_line(order: Order) -> str:
    """One line about an order, for the sheets next to it."""
    first = " ".join(order.text.split())
    return f"{order.id} {order.name}: {first[:160]}"
