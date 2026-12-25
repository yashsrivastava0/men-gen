"""Which hits of the searches are opened: the makers' own help first, adverts and lists of apps last."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import book_data, step_number
from mde_research_agent.book.page_kind import (
    app_of,
    is_last,
    kind_of,
    of_another_version,
    page_key,
    rank_of,
    site_of,
)
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.searching import Hit, SavedSearch, SearchDesk
from mde_research_agent.core.urls import is_public_url
from mde_research_agent.domain.book import SourceKind
from mde_research_agent.domain.book_work import Question


@dataclass
class ToOpen:
    """One address that will be opened, with every search that brought it."""

    hit: Hit
    kind: SourceKind
    app: str
    searches: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class _Ranked:
    key: str
    hit: Hit
    kind: SourceKind
    app: str
    search: str
    rank: tuple[int, int]


def choose_hits(
    ctx: BookContext,
    ev: Evidence,
    desk: SearchDesk,
    answers: Mapping[str, Sequence[SavedSearch]],
    questions: Sequence[Question],
) -> list[ToOpen]:
    """The pages to open for these questions, the best of every question first, then the second best, and so on.

    Every hit that is not opened gets its reason, so the trail shows why a page was left out."""
    chosen: dict[str, ToOpen] = {}
    rows = []
    for q in questions:
        most = ctx.limits.pages_per_question
        if not q.must:
            most = min(most, int(step_number("search", "pages_ordinary")))
        rows.append(_for_question(ctx, ev, desk, answers.get(q.id, ()), most))
    longest = max(map(len, rows), default=0)
    for i in range(longest):
        for row in rows:
            if i < len(row):
                r = row[i]
                entry = chosen.setdefault(r.key, ToOpen(r.hit, r.kind, r.app))
                if r.search not in entry.searches:
                    entry.searches.append(r.search)
    return list(chosen.values())


def _for_question(
    ctx: BookContext, ev: Evidence, desk: SearchDesk, answers: Sequence[SavedSearch], most: int
) -> list[_Ranked]:
    ranked = sorted(_ranked(ctx, ev, desk, answers), key=lambda r: r.rank)
    good = [r for r in ranked if not _is_last(r)]
    for r in ranked:
        if good and _is_last(r):
            why = r.kind if is_last(r.kind) else "of another version"
            desk.mark(r.hit.url, [r.search], why_not=f"{why}: better pages came")
    out: dict[str, _Ranked] = {}
    sites: Counter[str] = Counter()
    for r in good or ranked:
        if r.key in out:
            continue
        site = site_of(r.hit.url)
        if len(out) >= most:
            desk.mark(r.hit.url, [r.search], why_not="enough pages for this question")
        elif sites[site] >= int(step_number("search", "same_site")):
            desk.mark(r.hit.url, [r.search], why_not="enough pages of this site")
        else:
            sites[site] += 1
            out[r.key] = r
    return list(out.values())


def _is_last(r: _Ranked) -> bool:
    return is_last(r.kind) or of_another_version(r.kind, r.hit.url)


def _ranked(
    ctx: BookContext, ev: Evidence, desk: SearchDesk, answers: Sequence[SavedSearch]
) -> list[_Ranked]:
    families = book_data("search_families")["families"]
    out = []
    for answer in answers:
        wanted = families.get(answer.note.family, {}).get("page", ())
        for n, hit in enumerate(answer.hits):
            app = app_of(ev.cast, hit.url, hit.title)
            kind = kind_of(hit.url, hit.title, own_site=app is not None)
            if why := _never(desk.guard, hit):
                desk.mark(hit.url, [answer.note.id], why_not=why)
                continue
            rank = rank_of(kind, wanted) - (1 if app else 0)
            out.append(
                _Ranked(
                    page_key(hit.url),
                    hit,
                    kind,
                    app.id if app else "",
                    answer.note.id,
                    (rank, n),
                )
            )
    return out


def _never(guard: Guard, hit: Hit) -> str:
    if not is_public_url(hit.url):
        return "no public address"
    if refused := guard.refused_in(hit.title):
        return f"refused: {refused}"
    return ""
