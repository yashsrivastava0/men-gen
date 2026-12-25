"""What ``trace`` and ``why`` can read of a run folder: the book, the saved steps, the trace and the pool of searches and
pages. Any of them may be missing or torn; what is there is used and what is not is named."""

from __future__ import annotations

import gzip
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from mde_research_agent.book.steps import StepStore
from mde_research_agent.book.trace import TRACE_FILE, read_trace
from mde_research_agent.core.urls import canonical_url, host_of
from mde_research_agent.domain import book as b
from mde_research_agent.domain import book_run as r


@dataclass
class Sources:
    book: b.Book | None = None
    state: r.BookState = field(default_factory=r.BookState)
    trace: list[r.TraceLine] = field(default_factory=list)
    searches: dict[str, r.SearchRecord] = field(default_factory=dict)  # by s0001
    pages: dict[str, r.PageRecord] = field(default_factory=dict)  # by Q01, readable ones
    missing: list[str] = field(default_factory=list)

    def finds(self) -> dict[str, b.Find]:
        found = {f.id: f for f in self.state.finds}
        if self.book:
            found.update({f.id: f for f in self.book.finds})
        return found

    def page(self, page_id: str) -> b.SourcePage | r.PageRecord | None:
        if self.book:
            for q in self.book.sources:
                if q.id == page_id:
                    return q
        return self.pages.get(page_id)

    def order(self, order_id: str) -> r.Order | None:
        return self.state.order(order_id)

    def questions(self) -> dict[str, r.Question]:
        return {q.id: q for q in self.state.questions}

    def not_found(self) -> dict[str, b.NotFound]:
        out = {z.id: z for z in self.state.not_found}
        if self.book:
            out.update({z.id: z for z in self.book.not_found})
        return out


def _gz(path: Path) -> dict[str, Any] | None:
    try:
        return json.loads(gzip.decompress(path.read_bytes()).decode())  # type: ignore[no-any-return]
    except (OSError, ValueError, EOFError):
        return None


def _searches(folder: Path, trace: list[r.TraceLine]) -> dict[str, r.SearchRecord]:
    out: dict[str, r.SearchRecord] = {}
    for line in trace:  # the trace knows the words of a search also when the pool is gone
        if line.kind == "search" and line.id not in out:
            out[line.id] = r.SearchRecord(
                id=line.id,
                query=line.went_in,
                family=line.name,
                orders=line.orders,
                error=line.error,
            )
    for f in sorted((folder / "pool" / "searches").glob("*.gz")):
        d = _gz(f)
        if d:
            rec = r.SearchRecord.model_validate(d["record"])
            out[rec.id] = rec
    return out


def _pages(folder: Path) -> dict[str, r.PageRecord]:
    out: dict[str, r.PageRecord] = {}
    for f in sorted((folder / "pool" / "pages").glob("*.gz")):
        d = _gz(f)
        if d and d.get("text"):
            rec = r.PageRecord.model_validate(d["record"])
            out[rec.id] = rec
    return out


def load(folder: Path) -> Sources:
    folder = Path(folder)
    out = Sources()
    try:
        out.book = b.Book.model_validate_json((folder / b.BOOK_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        out.missing.append(f"no readable {b.BOOK_FILE} (the run may not be finished)")
    try:
        out.state = StepStore(folder).load_all()
    except (OSError, ValueError):
        out.missing.append("the saved steps cannot be read")
    if not out.state.orders:
        out.missing.append("no saved steps: orders and questions are not known")
    out.trace = read_trace(folder)
    if not out.trace:
        out.missing.append(f"no {TRACE_FILE}")
    out.searches = _searches(folder, out.trace)
    out.pages = _pages(folder)
    return out


def url_key(url: str) -> str:
    return canonical_url(url)


def search_with(src: Sources, url: str, *, same_site: bool = False) -> str:
    """The first search that brought this address, or any address of the same site."""
    key = (lambda u: host_of(u)) if same_site else url_key
    want = key(url)
    return next((s.id for s in src.searches.values() if any(key(u) == want for u in s.urls)), "")


def pages_of_search(src: Sources, search: r.SearchRecord) -> list[str]:
    """The page numbers a search led to: hits that were read, and pages the trace hangs under it."""
    urls = {url_key(u) for u in search.urls}
    ids = [p.id for p in src.pages.values() if url_key(p.url) in urls]
    ids += [x.id for x in src.trace if x.kind == "page" and x.parent == search.id]
    ids += [q.id for q in (src.book.sources if src.book else []) if q.search == search.id]
    return list(dict.fromkeys(ids))
