"""The pool of pages: a page is read from the web once in a run and used for every order it helps.

A page that was read is saved under a key of its address, with its text beside it, so a run that goes on after a stop does
not read it again. A page that could not be read is kept with its problem; only a passing problem (a timeout) is tried
again by a later run.
"""

from __future__ import annotations

import asyncio
from collections import defaultdict
from collections.abc import Sequence
from datetime import date

from pydantic import Field

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import known_languages, step_number
from mde_research_agent.book.page_kind import app_of, kind_of, page_key, site_of
from mde_research_agent.book.pages import page_text, save_page_text
from mde_research_agent.book.run_folder import RunFolder, key_of
from mde_research_agent.core.language import guess_language
from mde_research_agent.core.markdown import links_in
from mde_research_agent.core.urls import host_of, is_public_url
from mde_research_agent.domain.book import SourceKind
from mde_research_agent.domain.book_work import PageNote, W
from mde_research_agent.ports.fetch import FetchedPage, PageImage

FOLDER = "pages"
MOST_LINKS = 120
_PASSING = ("timeout", "error", "blocked")


class Shot(W):
    """A picture a page shows: its address and its words."""

    url: str
    alt: str = ""


class SavedPage(W):
    note: PageNote
    shots: list[Shot] = Field(default_factory=list)


class Pool:
    """Reads pages into ``ev.pages``."""

    def __init__(self, ctx: BookContext, ev: Evidence, *, round: int | None = None) -> None:
        """``round``: the round of questions these pages are for. A part of the limit is kept for the rounds after it."""
        self._ctx = ctx
        self._ev = ev
        self._keep = _kept(ctx, round) if round is not None else 0
        self._locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
        self._gate = asyncio.Semaphore(max(1, ctx.limits.side_by_side))
        self._running = 0
        self.shots: dict[str, list[Shot]] = {}
        ctx.numbers.seen(saved_ids(ctx.folder, FOLDER))  # before the first new number is given

    # ---------------------------------------------------------------------------------------------------- the pool
    def find(self, url: str) -> PageNote | None:
        want = page_key(url)
        return next((p for p in self._ev.pages if page_key(p.url) == want), None)

    def text(self, page: PageNote) -> str:
        return page_text(self._ctx.folder, page)

    @property
    def read_so_far(self) -> int:
        """Pages of an older book that nobody needed again have neither a text here nor a problem."""
        return sum(bool(p.file or p.problem) for p in self._ev.pages)

    def left(self) -> int:
        return max(0, self._ctx.limits.pages - self._keep - self.read_so_far - self._running)

    # ------------------------------------------------------------------------------------------------------ reading
    async def read(
        self,
        url: str,
        *,
        title: str = "",
        kind: SourceKind | None = None,
        app: str = "",
        found_by: Sequence[str] = (),
        published: str = "",
    ) -> PageNote | None:
        """The page, from the pool, the folder or the web; ``None`` when the limit is reached or the address is not
        public. A page without text comes back with its ``problem``."""
        if not is_public_url(url):
            return None
        key = key_of("page", page_key(url))
        async with self._locks[key]:
            known = self.find(url)
            if known is not None and (known.file or known.problem):
                return _more(known, found_by)
            saved = self._from_folder(key)
            if saved is not None:
                self._trace(saved.note, saved=True)
                return _more(self._add(saved, known), found_by)
            if self._ctx.ask.stopped:  # nobody could read it
                return None
            if self.left() <= 0:
                self._ctx.trace.note("page not read", "the limit is reached")
                return None
            note = known or PageNote(id=self._ctx.numbers.new("Q"), url=url)
            note.title, note.found_by = note.title or title, list(found_by)
            note.published = note.published or published
            self._running += 1
            try:
                async with self._gate:
                    saved = await self._fetch(note, kind, app)
            finally:
                self._running -= 1
            twin = next(
                (p for p in self._ev.pages if p is not note and p.hash and p.hash == note.hash),
                None,
            )
            if twin is not None:  # another address of a page we have (a redirect, a copy)
                saved.note = twin
            self._ctx.folder.write_json(saved, FOLDER, f"{key}.json")
            return _more(self._add(saved, known), found_by)

    def _from_folder(self, key: str) -> SavedPage | None:
        raw = self._ctx.folder.read_json(FOLDER, f"{key}.json")
        try:
            saved = SavedPage.model_validate(raw) if raw else None
        except ValueError:
            return None
        if saved is None or saved.note.problem in _PASSING:
            return None
        # what it was read for stands in the steps of the run; here it would hide that the step was not finished
        saved.note.answered, saved.note.found_by = [], []
        return saved if saved.note.problem or self.text(saved.note) else None

    def _add(self, saved: SavedPage, known: PageNote | None) -> PageNote:
        """Into the pool, once: the note that is there already wins."""
        self.shots[saved.note.id] = saved.shots
        note = known or next((p for p in self._ev.pages if p.id == saved.note.id), None)
        if note is None:
            note = saved.note
            self._ev.pages.append(note)
        return note

    async def _fetch(self, note: PageNote, kind: SourceKind | None, app: str) -> SavedPage:
        with self._ctx.trace.span("page", host_of(note.url), takes=note.url) as line:
            page = await self._ctx.ports.fetch.fetch(note.url)
            self._fill(note, page, kind, app)
            line.note(
                refs=[note.id, *note.found_by],
                gives=f"{note.chars} characters, {note.kind}",
                error=note.problem,
            )
        shots = [Shot(url=i.url, alt=i.alt) for i in _once(page.images)]
        return SavedPage(note=note, shots=shots)

    def _fill(self, note: PageNote, page: FetchedPage, kind: SourceKind | None, app: str) -> None:
        note.title = " ".join((page.title or note.title).split())[:200]
        note.read_on = self._ctx.today.isoformat()
        note.published = _day(page.published) or note.published
        owner = app_of(self._ev.cast, note.url, note.title)
        note.app = app or (owner.id if owner else "") or note.app
        note.kind = kind or kind_of(note.url, note.title, own_site=bool(note.app))
        text = page.text.strip()
        if not page.ok or len(text) < int(step_number("read", "shortest_page")):
            note.problem = page.reason or "no_content"
            return
        site = site_of(page.final_url or note.url)
        # a reader lists only the first links; the others stand in the text itself
        links = {x.url: " ".join(x.text.split()) for x in page.links if x.text.strip()}
        links |= {u: words for u, words in links_in(text) if u not in links}
        note.links = [(u, w) for u, w in links.items() if site_of(u) == site][:MOST_LINKS]
        note.language = guess_language(text, self._ctx.work.app.languages, known_languages())
        save_page_text(self._ctx.folder, note, page.text)

    def _trace(self, note: PageNote, *, saved: bool) -> None:
        with self._ctx.trace.span("page", host_of(note.url), takes=note.url) as line:
            line.note(saved=saved, refs=[note.id], gives=f"{note.chars} characters, {note.kind}")

    # ------------------------------------------------------------------------------------------------ texts we have
    def add_text(
        self,
        url: str,
        title: str,
        text: str,
        *,
        kind: SourceKind,
        app: str,
        found_by: Sequence[str],
    ) -> PageNote | None:
        """Put a text into the pool that came with a search (the description in a store): nothing is fetched."""
        known = self.find(url)
        if known is not None:
            return _more(known, found_by)
        if len(text.strip()) < int(step_number("read", "shortest_page")):
            return None
        key = key_of("page", page_key(url))
        saved = self._from_folder(key)
        if saved is None:
            note = PageNote(
                id=self._ctx.numbers.new("Q"),
                url=url,
                title=title,
                kind=kind,
                app=app,
                read_on=self._ctx.today.isoformat(),
                found_by=list(found_by),
                language=guess_language(text, self._ctx.work.app.languages, known_languages()),
            )
            save_page_text(self._ctx.folder, note, text)
            saved = SavedPage(note=note)
            self._ctx.folder.write_json(saved, FOLDER, f"{key}.json")
        return _more(self._add(saved, None), found_by)


def _kept(ctx: BookContext, round: int) -> int:
    """Pages that wait for the gap rounds after this one: without them a gap would be searched and nothing read."""
    limits = ctx.limits
    coming = max(0, limits.gap_rounds + 1 - max(1, round)) if ctx.ask.may_answer else 0
    share = int(step_number("read", "gap_share"))
    return limits.pages * share * coming // (100 * max(1, limits.gap_rounds))


def _more(note: PageNote, found_by: Sequence[str]) -> PageNote:
    note.found_by = list(dict.fromkeys([*note.found_by, *found_by]))
    return note


def saved_ids(folder: RunFolder, part: str) -> list[str]:
    """The numbers of everything an earlier start of this run saved in a part of the folder."""
    out = []
    for path in sorted((folder.root / part).glob("*.json")):
        raw = folder.read_json(part, path.name)
        note = raw.get("note", raw) if isinstance(raw, dict) else {}
        if isinstance(note, dict) and isinstance(note.get("id"), str):
            out.append(note["id"])
    return out


def _day(value: date | str | None) -> str:
    return value.isoformat() if isinstance(value, date) else str(value or "")


def _once(images: Sequence[PageImage]) -> list[PageImage]:
    seen: dict[str, PageImage] = {}
    for i in images:
        seen.setdefault(i.url, i)
    return list(seen.values())
