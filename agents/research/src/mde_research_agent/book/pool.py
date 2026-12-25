"""Every search, page and picture of a run, once. They lie in the run folder (``pool/``), so a page that helps twenty
orders is read once and a run that was stopped repeats no search.

The pool is also the last gate before anything leaves the machine: a query that holds a private term, a refused name or a
run of the user's own words is not sent (``blocked``), whoever proposed it. The limits of the run are counted here.

What failed for a reason that passes by itself (a timeout) is asked for once more, when a later step needs it or the run goes
on (``steering.yaml``, ``again``). What succeeded, and a page that is gone, is never asked for again.
"""

from __future__ import annotations

import asyncio
import hashlib
import re
import time
from collections.abc import Iterable, Sequence
from dataclasses import asdict, replace
from datetime import date
from pathlib import Path
from typing import Any

from mde_research_agent.adapters.recording import search_key
from mde_research_agent.book.limits import Limits
from mde_research_agent.book.pool_files import hit_of, looked_at, read_file, write_file
from mde_research_agent.book.steering import load
from mde_research_agent.book.trace import Trace
from mde_research_agent.core.privacy import find_private
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import tokens
from mde_research_agent.core.urls import canonical_url, host_of, is_public_url
from mde_research_agent.domain.book import PageKind
from mde_research_agent.domain.book_run import (
    PageRecord,
    PicturePlace,
    PictureRecord,
    SearchRecord,
)
from mde_research_agent.domain.input import PrivateTerms
from mde_research_agent.ports.bundle import BookPorts
from mde_research_agent.ports.search import SearchError, SearchHit, SearchPort, SearchRequest

OWN_WORDS_RUN = 6  # so many words in the same order as the user wrote them are the user's sentence
_EXT = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}


def passes(reason: str) -> bool:
    """Does a failure for this reason pass by itself?"""
    return reason in load("steering")["again"]["passing"]


class OwnWords:
    """Finds a run of the user's own words in a query."""

    def __init__(self, sentences: Iterable[str], run: int = OWN_WORDS_RUN) -> None:
        self.run = run
        self._runs = {
            tuple(ts[i : i + run])
            for s in sentences
            for ts in [tokens(s)]
            for i in range(len(ts) - run + 1)
        }

    def __call__(self, text: str) -> bool:
        ts = tokens(text)
        return any(tuple(ts[i : i + self.run]) in self._runs for i in range(len(ts) - self.run + 1))


class Pool:
    def __init__(
        self,
        folder: Path,
        ports: BookPorts,
        *,
        limits: Limits,
        trace: Trace,
        as_of: date,
        private: PrivateTerms | None = None,
        refused: Sequence[str] = (),
        own_words: Iterable[str] = (),
    ) -> None:
        self.dir = Path(folder) / "pool"
        self.ports, self.limits, self.trace, self.as_of = ports, limits, trace, as_of
        self.private = private or PrivateTerms()
        self.refused = tuple(refused)
        self._own = OwnWords(own_words)
        self._gone = re.compile(str(load("pages")["gone_title"]), re.I)
        self._gate = asyncio.Semaphore(limits.side_by_side)
        self._busy: dict[str, asyncio.Lock] = {}
        self._searches: dict[str, tuple[SearchRecord, tuple[SearchHit, ...]]] = {}
        self._pages: dict[str, tuple[PageRecord, str, str]] = {}  # url key -> record, text, reason
        self._pictures: dict[str, tuple[PictureRecord | None, str]] = {}
        self._picture_ids: dict[str, str] = {}  # its number in the trace
        self._tries: dict[tuple[str, str], int] = {}  # (folder, key) -> how often it was asked for
        self._now: set[tuple[str, str]] = set()  # what was asked for in this step
        self._pages_open = (
            0  # being read right now: counted, so that reading side by side cannot pass the limit
        )
        self._pictures_open = 0
        self._reload()

    # --- what an earlier part of the run left behind ----------------------------------------------------------------
    def _reload(self) -> None:
        for f in sorted((self.dir / "searches").glob("*.gz")):
            d = read_file(f)
            if d:
                self._searches[f.name.removesuffix(".gz")] = (
                    SearchRecord.model_validate(d["record"]),
                    tuple(hit_of(h) for h in d["hits"]),
                )
        for f in sorted((self.dir / "pages").glob("*.gz")):
            d = read_file(f)
            if d:
                self._pages[f.name.removesuffix(".gz")] = (
                    PageRecord.model_validate(d["record"]),
                    d["text"],
                    d["reason"],
                )
                self._tries["pages", f.name.removesuffix(".gz")] = d.get("tries", 1)
        for f in sorted((self.dir / "pictures").glob("*.gz")):
            d = read_file(f)
            if d:
                rec = PictureRecord.model_validate(d["record"]) if d["record"] else None
                key = f.name.removesuffix(".gz")
                self._pictures[key] = (rec, d["reason"])
                self._picture_ids[key] = d.get("id", "")
                self._tries["pictures", key] = d.get("tries", 1)

    def _lock(self, key: str) -> asyncio.Lock:
        return self._busy.setdefault(key, asyncio.Lock())

    # --- asking once more --------------------------------------------------------------------------------------------
    def next_step(self) -> None:
        """A new step of the run begins: what failed in the ones before may be asked for once more."""
        self._now.clear()

    def _once_more(self, what: str, key: str, reason: str, *, now: bool = False) -> bool:
        """May this failure be tried again? Within one step only when the caller says so (``now``)."""
        name = (what, key)
        left = self._tries.get(name, 0) < load("steering")["again"]["tries"]
        return left and passes(reason) and (now or name not in self._now)

    def _asking(self, what: str, key: str) -> None:
        self._tries[what, key] = self._tries.get((what, key), 0) + 1
        self._now.add((what, key))

    # --- counting ----------------------------------------------------------------------------------------------------
    @property
    def searches_used(self) -> int:
        return sum(1 for r, _ in self._searches.values() if r.family != "store" and r.provider)

    @property
    def store_searches_used(self) -> int:
        return sum(1 for r, _ in self._searches.values() if r.family == "store" and r.provider)

    @property
    def pages_read(self) -> int:
        return sum(1 for _, text, _ in self._pages.values() if text)

    @property
    def pictures_read(self) -> int:
        return sum(1 for rec, _ in self._pictures.values() if rec)

    def searches_left(self, *, hole: bool = False) -> int:
        """``hole``: the search is for a hole in a must-have, a main screen or a main path: the extra ones count too."""
        extra = self.limits.extra_searches if hole else 0
        return max(0, self.limits.searches + extra - self.searches_used)

    # --- searching ---------------------------------------------------------------------------------------------------
    def blocked(self, text: str) -> str:
        """Why this text may not leave: ``private_term``, ``own_words``, ``refused``, or "" when it may."""
        if find_private(text, self.private):
            return "private_term"
        if self._own(text):
            return "own_words"
        if self.refused and names_refused(text, self.refused):
            return "refused"
        return ""

    async def search(
        self,
        request: SearchRequest,
        *,
        family: str = "",
        question: str = "",
        orders: Sequence[str] = (),
        parent: str = "",
        hole: bool = False,
        again: bool = False,
    ) -> tuple[SearchRecord, tuple[SearchHit, ...]]:
        """One search. It never raises: ``record.error`` says why there is nothing. ``again``: it failed a moment ago and is
        wanted once more in the same step."""
        store = family == "store"
        port: SearchPort | None = self.ports.store if store else self.ports.search
        if request.objective and self.blocked(request.objective):
            request = replace(request, objective="")
        key = hashlib.sha256(f"{family == 'store'}|{search_key(request)}".encode()).hexdigest()[:24]
        async with self._lock(key):
            before = self._searches.get(key)
            if before and not self._once_more("searches", key, before[0].error, now=again):
                rec, hits = before
                self.trace.line(
                    "search",
                    family,
                    id=rec.id,
                    parent=parent,
                    orders=orders,
                    went_in=request.query,
                    came_out=f"{len(hits)} hits",
                    cached=True,
                )
                return rec, hits
            rec = SearchRecord(
                id="",
                query=request.query,
                objective=request.objective,
                family=family,
                question=question,
                orders=list(orders),
            )
            why = self.blocked(request.query)
            if not why and port is None:
                why = "no_service"
            if before is None and not why:  # one that failed was counted when it was first asked
                full = self.store_searches_used >= self.limits.store_searches
                why = "limit" if (full if store else self.searches_left(hole=hole) <= 0) else ""
            if why or port is None:
                shown = request.query if why not in ("private_term", "own_words") else "(kept back)"
                self.trace.line(
                    "search",
                    family,
                    id=self.trace.next_id("s"),
                    parent=parent,
                    orders=orders,
                    went_in=shown,
                    error=why,
                )
                return rec.model_copy(update={"error": why}), ()
            sid = before[0].id if before else self.trace.next_id("s")
            rec = rec.model_copy(update={"id": sid, "provider": port.name})
            self._asking("searches", key)
            self._searches[key] = (
                rec,
                (),
            )  # counted at once, so that searches side by side cannot pass the limit
            started = time.monotonic()
            hits: tuple[SearchHit, ...] = ()
            cost, error = 0, ""
            async with self._gate:
                try:
                    result = await port.search(request)
                    hits, cost = result.hits, result.cost_micros
                    rec = rec.model_copy(update={"provider": result.provider or port.name})
                except SearchError as exc:
                    error = exc.kind
            rec = rec.model_copy(update={"urls": [h.url for h in hits], "error": error})
            self._searches[key] = (rec, hits)
            if not error:  # a failed search may be tried again when the run goes on
                write_file(
                    self.dir / "searches" / f"{key}.gz",
                    {"record": rec.model_dump(mode="json"), "hits": [asdict(h) for h in hits]},
                )
            self.trace.line(
                "search",
                family,
                id=rec.id,
                parent=parent,
                orders=orders,
                ms=int((time.monotonic() - started) * 1000),
                went_in=request.query,
                came_out=f"{len(hits)} hits",
                cost_micros=cost,
                error=error,
            )
            return rec, hits

    def search_records(self) -> list[SearchRecord]:
        return sorted((r for r, _ in self._searches.values()), key=lambda r: r.id)

    # --- pages -------------------------------------------------------------------------------------------------------
    @staticmethod
    def _url_key(url: str) -> str:
        return hashlib.sha256(canonical_url(url).encode()).hexdigest()[:24]

    def known(self, url: str) -> PageRecord | None:
        """The page when it was read already."""
        got = self._pages.get(self._url_key(url))
        return got[0] if got and got[1] else None

    async def page(
        self,
        url: str,
        *,
        search: SearchRecord | None = None,
        kind: PageKind = "other",
        app: str = "",
        orders: Sequence[str] = (),
        parent: str = "",
        language: str = "",
    ) -> PageRecord | None:
        """Read one page, once. ``None`` when it is empty, blocked or gone, or when the limit of pages is reached. A page that is
        tried once more keeps its number."""
        if not is_public_url(url):
            return None
        key = self._url_key(url)
        async with self._lock(key):
            before = self._pages.get(key)
            if before and not self._once_more("pages", key, before[2]):
                rec, text, reason = before
                fresh = [o for o in orders if o not in rec.orders]
                if fresh:
                    rec = rec.model_copy(update={"orders": [*rec.orders, *fresh]})
                    self._pages[key] = (rec, text, reason)
                    self._save_page(key)
                self.trace.line(
                    "page",
                    rec.site,
                    id=rec.id,
                    parent=parent,
                    orders=orders,
                    went_in=url,
                    came_out=rec.title,
                    cached=True,
                    error=reason,
                )
                return rec if text else None
            if self.pages_read + self._pages_open >= self.limits.pages:
                self.trace.line(
                    "page",
                    host_of(url),
                    id=self.trace.next_id("n"),
                    parent=parent,
                    orders=orders,
                    went_in=url,
                    error="limit",
                )
                return None
            self._asking("pages", key)
            started = time.monotonic()
            self._pages_open += 1
            try:
                async with self._gate:
                    page = await self.ports.fetch.fetch(url)
            finally:
                self._pages_open -= 1
            text = page.text[: self.limits.page_chars] if page.ok else ""
            if self._gone.search(page.title or ""):
                text = ""  # the site answered, but what stood here is gone
            reason = "" if text else (page.reason or "no_content")
            if reason == "blocked" and page.status == 429:
                reason = "rate_limited"
            rec = PageRecord(
                id=before[0].id if before else f"Q{len(self._pages) + 1:02d}",
                url=page.final_url or url,
                title=page.title,
                site=host_of(page.final_url or url),
                kind=kind,
                app=app,
                published=page.published,
                read=self.as_of,
                language=language,
                words=len(text.split()),
                search=search.id if search else parent,
                query=search.query if search else "",
                orders=list(dict.fromkeys([*(before[0].orders if before else ()), *orders])),
                pictures=[PicturePlace(url=i.url, alt=i.alt, near=i.near) for i in page.images],
                links=[(ln.url, ln.text) for ln in page.links],
            )
            self._pages[key] = (rec, text, reason)
            self._save_page(key)
            self.trace.line(
                "page",
                rec.site,
                id=rec.id,
                parent=search.id if search else parent,
                orders=orders,
                ms=int((time.monotonic() - started) * 1000),
                went_in=url,
                came_out=f"{rec.title} ({rec.words} words, {len(rec.pictures)} pictures)"
                if text
                else "",
                error=reason,
            )
            return rec if text else None

    def _save_page(self, key: str) -> None:
        rec, text, reason = self._pages[key]
        data = {"record": rec.model_dump(mode="json"), "text": text, "reason": reason}
        tries = self._tries.get(("pages", key), 1)
        write_file(self.dir / "pages" / f"{key}.gz", {**data, "tries": tries})

    def change_page(self, page_id: str, **fields: Any) -> PageRecord | None:
        """Correct what is known about a page (its app, its kind, its language) after it was looked at."""
        for key, (rec, text, reason) in self._pages.items():
            if rec.id == page_id:
                self._pages[key] = (rec.model_copy(update=fields), text, reason)
                self._save_page(key)
                return self._pages[key][0]
        return None

    def pages(self, *, app: str | None = None) -> list[PageRecord]:
        """The pages that could be read, in the order of their numbers."""
        out = [r for r, text, _ in self._pages.values() if text and (app is None or r.app == app)]
        return sorted(out, key=lambda r: (len(r.id), r.id))

    def text(self, page_id: str) -> str:
        return next((t for r, t, _ in self._pages.values() if r.id == page_id), "")

    # --- pictures ----------------------------------------------------------------------------------------------------
    async def picture(
        self, url: str, *, page: str = "", parent: str = "", orders: Sequence[str] = ()
    ) -> PictureRecord | None:
        """Load one picture into the run folder. ``None``: too small (an icon), too large, gone, no picture reader. When a run
        was stopped, its files were deleted: one that nobody has looked at is loaded again."""
        port = self.ports.pictures
        if port is None or not is_public_url(url):
            return None
        key = hashlib.sha256(
            re.sub(r"[?&](?:expires|signature|token)=[^&]*", "", url, flags=re.I).encode()
        ).hexdigest()[:24]
        async with self._lock(key):
            old, reason = self._pictures.get(key, (None, ""))
            lost = old is not None and self._is_lost(old)
            if key in self._pictures and not (lost or self._once_more("pictures", key, reason)):
                return old
            if not lost and self.pictures_read + self._pictures_open >= self.limits.pictures:
                return None
            self._asking("pictures", key)
            started = time.monotonic()
            self._pictures_open += 1
            try:
                async with self._gate:
                    got = await port.fetch_picture(url)
            finally:
                self._pictures_open -= 1
            reason = got.reason or ""
            if not reason and got.media_type not in _EXT:
                reason = "unsupported"
            if not reason and len(got.data) < self.limits.picture_min_bytes:
                reason = "icon"
            if not reason and len(got.data) > self.limits.picture_bytes:
                reason = "too_large"
            rec: PictureRecord | None = None
            if not reason:
                sha = hashlib.sha256(got.data).hexdigest()
                file = self.dir / "pictures" / f"{sha}.{_EXT[got.media_type]}"
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(got.data)
                rec = PictureRecord(
                    sha256=sha,
                    url=url,
                    media_type=got.media_type,
                    bytes=len(got.data),
                    width=got.width,
                    height=got.height,
                    file=str(file.relative_to(self.dir.parent)),
                )
                self._tries["pictures", key] = 0  # only failures in a row count
            pid = self._picture_ids.get(key) or self.trace.next_id("p")
            self._pictures[key], self._picture_ids[key] = (rec, reason), pid
            data = {"record": rec.model_dump(mode="json") if rec else None, "reason": reason}
            tries = self._tries["pictures", key]
            write_file(self.dir / "pictures" / f"{key}.gz", {**data, "id": pid, "tries": tries})
            self.trace.line(
                "picture",
                host_of(url),
                id=pid,
                parent=page or parent,
                orders=orders,
                ms=int((time.monotonic() - started) * 1000),
                went_in=url,
                came_out=f"{rec.width}x{rec.height}, {rec.bytes} bytes" if rec else "",
                error=reason,
            )
            return rec

    def _is_lost(self, rec: PictureRecord) -> bool:
        """Loaded, deleted at a stop, and never looked at."""
        folder = self.dir.parent
        return not (folder / rec.file).is_file() and rec.sha256 not in looked_at(folder)

    def picture_bytes(self, rec: PictureRecord) -> bytes:
        try:
            return (self.dir.parent / rec.file).read_bytes()
        except OSError:
            return b""

    def forget_pictures(self) -> int:
        """A picture is read, described and forgotten: delete every picture file of the run."""
        n = 0
        for f in (self.dir / "pictures").glob("*"):
            if f.suffix.lstrip(".") in _EXT.values():
                f.unlink()
                n += 1
        return n
