"""Every search of a run goes through one desk: allowed, counted, saved, traced, and answered by the reserve if need be.

A search that was answered is saved under a key of what was asked. A run that goes on after a stop gets it from the folder,
so nothing is searched twice. A service that fails several times in a row, or says that its credits are used up, is not
asked again in this run; when nobody can answer, the search is kept with its problem and the run goes on with what it has.
"""

from __future__ import annotations

import asyncio
from collections import Counter, defaultdict
from collections.abc import Sequence
from datetime import date
from weakref import WeakKeyDictionary

from pydantic import Field

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.data_files import step_number
from mde_research_agent.book.page_kind import kind_of
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.run_folder import RunFolder, key_of
from mde_research_agent.book.tracing import Trace
from mde_research_agent.domain.book_work import HitNote, PlannedSearch, SearchNote, StoreFacts, W
from mde_research_agent.ports.search import (
    SearchError,
    SearchHit,
    SearchPort,
    SearchRequest,
    SearchResult,
)

FOLDER = "searches"
_OUT_AT_ONCE = ("quota", "auth")


class Hit(W):
    url: str
    title: str = ""
    snippet: str = ""
    published: str = ""
    store: StoreFacts | None = None


class SavedSearch(W):
    """One search with its answer, as it lies in the run folder."""

    note: SearchNote
    hits: list[Hit] = Field(default_factory=list)


def _hit(h: SearchHit) -> Hit:
    day = h.published.isoformat() if isinstance(h.published, date) else str(h.published or "")
    return Hit(url=h.url, title=h.title, snippet=h.snippet, published=day, store=h.store)


class SearchDesk:
    def __init__(self, ctx: BookContext) -> None:
        self._ctx = ctx
        self.guard = Guard(ctx.work, ctx.private)
        self.saved: dict[str, SavedSearch] = saved_searches(ctx.folder)
        ctx.numbers.seen(x.note.id for x in self.saved.values())
        self._gate = asyncio.Semaphore(max(1, ctx.limits.side_by_side))
        self._locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
        self._failures: Counter[str] = Counter()
        self._out: set[str] = set()
        self._running = {True: 0, False: 0}  # by "in the store"

    # --------------------------------------------------------------------------------------------------- counting
    @property
    def used(self) -> int:
        """Searches of the web that were answered: these are the ones that count and cost."""
        return self._answered(store=False)

    def _answered(self, *, store: bool) -> int:
        """The search of an app store is free and only gives names and store pages: it is counted apart."""
        port = self._ctx.ports.store
        name = port.name if port else ""
        notes = [x.note for x in self.saved.values() if not x.note.problem]
        return sum((bool(name) and n.service == name) == store for n in notes)

    def left(self, *, extra: bool = False, store: bool = False) -> int:
        limits = self._ctx.limits
        most = limits.searches + (limits.searches_extra if extra else 0)
        if store:
            most = int(step_number("search", "in_store"))
        return max(0, most - self._answered(store=store) - self._running[store])

    def left_for(self, round: int, *, extra: bool = False) -> int:
        """Searches a round of questions may use: a part is kept for every gap round that may still come. ``extra``: the
        ones for holes in main orders come on top."""
        limits = self._ctx.limits
        coming = max(0, limits.gap_rounds + 1 - max(1, round)) if self._ctx.ask.may_answer else 0
        share = int(step_number("questions", "gap_share"))
        keep = limits.searches * share * coming // (100 * max(1, limits.gap_rounds))
        return max(0, self.left(extra=extra) - keep)

    def is_saved(self, planned: PlannedSearch, *, store: bool = False) -> bool:
        found = self.saved.get(self._key(planned, store))
        return found is not None and not found.note.problem

    # -------------------------------------------------------------------------------------------------- searching
    @staticmethod
    def _key(p: PlannedSearch, store: bool) -> str:
        where = "store" if store else "web"
        return key_of(where, " ".join(p.query.casefold().split()), p.language, p.country, p.site)

    async def ask(
        self,
        planned: PlannedSearch,
        *,
        orders: Sequence[str] = (),
        questions: Sequence[str] = (),
        objective: str = "",
        round: int = 1,
        store: bool = False,
        extra: bool = False,
    ) -> SavedSearch | None:
        """The answer to one search, or ``None`` when it must not be sent or the limit is reached. Never raises.

        ``extra``: this one may use the searches kept for holes in main orders."""
        ctx = self._ctx
        wrong = self.guard.problem(planned.query, [ctx.work.order(o) for o in orders])
        if wrong:
            # the query itself is not written down: it may hold the private word it was stopped for
            ctx.trace.note("search not sent", wrong.split(":")[0], orders=orders)
            return None
        key = self._key(planned, store)
        async with self._locks[key]:
            found = self.saved.get(key)
            if found is not None:
                found.note.questions = _more(found.note.questions, questions)
                found.note.orders = _more(found.note.orders, orders)
                if not found.note.problem:
                    self._trace_saved(found)
                    return found
            if ctx.ask.stopped:  # nobody could read what it brings; saved answers are still good
                return None
            if self.left(extra=extra, store=store) <= 0:
                ctx.trace.note("search not sent", "the limit is reached", orders=orders)
                return None
            note = SearchNote(
                id=found.note.id if found else ctx.numbers.new("s"),
                query=planned.query,
                family=planned.family,
                questions=_more([], questions),
                orders=_more([], orders),
                language=planned.language,
                country=planned.country,
                round=round,
            )
            saved = SavedSearch(note=note)
            self._running[store] += 1
            try:
                async with self._gate:
                    await self._send(saved, planned, self.guard.objective(objective), store)
            finally:
                self._running[store] -= 1
            self.saved[key] = saved
            self._write(key, saved)
            return saved

    def _trace_saved(self, found: SavedSearch) -> None:
        with self._ctx.trace.span(
            "search", found.note.family, orders=found.note.orders, takes=found.note.query
        ) as line:
            line.note(saved=True, refs=[found.note.id], gives=f"{len(found.hits)} hits, saved")

    async def _send(
        self, saved: SavedSearch, planned: PlannedSearch, objective: str, store: bool
    ) -> None:
        note, ports = saved.note, self._ctx.ports
        request = SearchRequest(
            query=planned.query,
            country=planned.country or None,
            language=planned.language or None,
            domain_mode="restrict" if planned.site else "none",
            domains=(planned.site,) if planned.site else (),
            max_results=int(step_number("search", "hits")),
            objective=objective,
        )
        services = [ports.store] if store else [ports.search, ports.reserve]
        with self._ctx.trace.span(
            "search", note.family, orders=note.orders, takes=note.query
        ) as line:
            for port in services:
                if port is None or port.name in self._out:
                    continue
                answer = await self._try(port, request)
                if isinstance(answer, SearchError):
                    note.problem = answer.kind
                    continue
                note.service, note.problem = answer.provider, ""
                saved.hits = [_hit(h) for h in answer.hits]
                note.hits = [
                    HitNote(url=h.url, title=h.title, kind=kind_of(h.url, h.title))
                    for h in saved.hits
                ]
                line.note(cost_micros=answer.cost_micros, saved=answer.cached)
                break
            else:
                note.problem = note.problem or "no service"
            line.note(
                refs=[note.id, *note.questions],
                gives=f"{len(saved.hits)} hits from {note.service}" if note.service else "",
                error=note.problem,
            )

    async def _try(self, port: SearchPort, request: SearchRequest) -> SearchResult | SearchError:
        try:
            answer = await port.search(request)
        except SearchError as exc:
            self._failures[port.name] += 1
            if exc.kind in _OUT_AT_ONCE or self._failures[port.name] >= int(
                step_number("search", "give_up_after")
            ):
                self._leave_out(port, exc)
            return exc
        self._failures[port.name] = 0
        return answer

    def _leave_out(self, port: SearchPort, exc: SearchError) -> None:
        if port.name not in self._out:
            self._out.add(port.name)
            self._ctx.trace.note("search service left out", f"{port.name}: {exc.kind}")

    # ----------------------------------------------------------------------------------------------- after reading
    def by_id(self, search_id: str) -> SearchNote | None:
        return next((x.note for x in self.saved.values() if x.note.id == search_id), None)

    def mark(
        self, url: str, search_ids: Sequence[str], *, page: str = "", why_not: str = ""
    ) -> None:
        """Write down what became of a hit."""
        for x in self.saved.values():
            if x.note.id not in search_ids:
                continue
            for hit in x.note.hits:
                if hit.url == url and not hit.used:
                    hit.used, hit.page, hit.why_not = bool(page), page, why_not

    def notes(self) -> list[SearchNote]:
        return sorted((x.note for x in self.saved.values()), key=lambda n: n.id)

    def save(self) -> None:
        """Write the notes again, now that it is known which hits were used."""
        for key, x in self.saved.items():
            self._write(key, x)

    def _write(self, key: str, saved: SavedSearch) -> None:
        self._ctx.folder.write_json(saved, FOLDER, f"{key}.json")


def _more(old: Sequence[str], new: Sequence[str]) -> list[str]:
    return list(dict.fromkeys([*old, *new]))


def saved_searches(folder: RunFolder) -> dict[str, SavedSearch]:
    out: dict[str, SavedSearch] = {}
    for path in sorted((folder.root / FOLDER).glob("*.json")):
        try:
            out[path.stem] = SavedSearch.model_validate(folder.read_json(FOLDER, path.name))
        except ValueError:
            continue  # an older shape or a broken file: it is searched again
    return out


_DESKS: WeakKeyDictionary[Trace, SearchDesk] = WeakKeyDictionary()


def desk_of(ctx: BookContext) -> SearchDesk:
    """The one desk of a run: every step shares its counters and what it knows about the services."""
    if ctx.trace not in _DESKS:
        _DESKS[ctx.trace] = SearchDesk(ctx)
    return _DESKS[ctx.trace]
