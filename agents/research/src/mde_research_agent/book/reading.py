"""Step 6: for every open question look into the pool, search, open the best pages, read them, check what was found.

What to do is always planned first, in a fixed order, and then done side by side. So the same state makes the same searches
and the same requests, also when a run was stopped in the middle and goes on: searches and pages come out of the pool then,
finished calls out of the run folder.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import in_one_line, order_lines, ranked
from mde_research_agent.book.finds import Raw, check, take
from mde_research_agent.book.numbers import last_number, number
from mde_research_agent.book.page_kinds import (
    RankedHit,
    Rarity,
    app_of,
    choose,
    cut,
    in_current_version,
    kind_of,
    rank_hits,
    readable,
)
from mde_research_agent.book.pool import passes
from mde_research_agent.book.questions import searches_before
from mde_research_agent.book.steering import load
from mde_research_agent.book.wording import content_words, language_of
from mde_research_agent.calls.book.read_page import SPEC, PageIn, QuestionIn, ReadIn
from mde_research_agent.core.text import stem, stem_set
from mde_research_agent.core.urls import canonical_url, host_of
from mde_research_agent.domain.book import NotFound
from mde_research_agent.domain.book_run import (
    BookState,
    CastApp,
    PageRecord,
    PlannedSearch,
    Question,
    SearchRecord,
)
from mde_research_agent.ports.search import SearchRequest

DOWN = (
    "quota", "auth", "network", "timeout", "rate_limited", "http_error", "bad_response", "no_service",
)  # fmt: skip


# --- reading ------------------------------------------------------------------------------------------------------------
@dataclass
class ToRead:
    """A page and the open questions it is read for; none for the first reading of an app."""

    page: PageRecord
    questions: list[Question] = field(default_factory=list)


def page_language(ctx: BookContext, page: PageRecord) -> PageRecord:
    """The page with its language filled in, a best effort from its script and its small words."""
    if page.language:
        return page
    code = language_of(ctx.pool.text(page.id))
    return (ctx.pool.change_page(page.id, language=code) if code else None) or page


@dataclass
class _Batch:
    pages: list[tuple[ToRead, str]] = field(default_factory=list)
    size: int = 0
    asked: set[str] = field(default_factory=set)


def batches_of(
    ctx: BookContext, items: Sequence[ToRead], terms: Sequence[str] = ()
) -> list[list[tuple[ToRead, str]]]:
    """Up to four pages for one call, together at most ``read_chars``; pages with the same questions stand together."""
    rule = load("steering")["reading"]
    room = ctx.limits.read_chars
    alone = min(rule["block_chars"], room)
    out: list[_Batch] = []
    for item in items:
        words = [*terms, *(q.text for q in item.questions), *_queries(item.questions)]
        body = cut(ctx.pool.text(item.page.id), words, alone)
        if not body:
            continue
        ids = {q.id for q in item.questions}
        fits = [
            b
            for b in out
            if len(b.pages) < rule["pages_per_call"]
            and b.size + len(body) <= room
            and len(b.asked | ids) <= rule["questions_per_call"]
        ]
        home = max(fits, key=lambda b: len(b.asked & ids), default=None)
        if home is None:
            home = _Batch()
            out.append(home)
        home.pages.append((item, body))
        home.size += len(body)
        home.asked |= ids
    return [b.pages for b in out]


def _queries(questions: Sequence[Question]) -> list[str]:
    return [s.query for q in questions for s in q.searches]


async def read(
    ctx: BookContext,
    state: BookState,
    items: Sequence[ToRead],
    *,
    app: CastApp | None = None,
    order_ids: Sequence[str] = (),
) -> list[Raw]:
    """The finds of these pages, unchecked. With ``app`` the pages are read as its pages, for all the orders named."""
    terms = [] if app is None else [o.name for o in state.orders if o.id in order_ids]
    batches = batches_of(ctx, items, terms)
    inputs: list[ReadIn] = []
    for batch in batches:
        asked = {q.id: q for item, _ in batch for q in item.questions}
        wanted = set(order_ids) if app else {o for q in asked.values() for o in q.orders}
        pages = [
            PageIn(
                n=n,
                title=item.page.title,
                site=item.page.site,
                kind=item.page.kind,
                published=item.page.published.isoformat() if item.page.published else "",
                app=next((a.name for a in state.cast if a.id == item.page.app), ""),
                body=body,
            )
            for n, (item, body) in enumerate(batch, 1)
        ]
        inputs.append(
            ReadIn(
                mode="app" if app else "questions",
                app=app.name if app else "",
                ours=in_one_line(ctx),
                orders=order_lines(o for o in state.orders if o.id in wanted),
                questions=[
                    QuestionIn(id=q.id, text=q.text, orders=q.orders)
                    for q in sorted(asked.values(), key=lambda q: q.id)
                ],
                refused=list(ctx.pack.refused()),
                pages=pages,
                most=ctx.limits.finds_per_page,
            )
        )
    results = await ctx.together(
        ctx.call(
            SPEC,
            inp,
            orders=sorted({o for q in inp.questions for o in q.orders})[:12],
            parent=batch[0][0].page.id,
            note=", ".join(item.page.id for item, _ in batch),
        )
        for inp, batch in zip(inputs, batches, strict=True)
    )
    known = {o.id for o in state.orders}
    out: list[Raw] = []
    for batch, inp, res in zip(batches, inputs, results, strict=True):
        asked = {q.id: q for q in inp.questions}
        counts: dict[int, int] = {}
        for f in res.output.finds:
            if not 1 <= f.page <= len(batch) or counts.get(f.page, 0) >= inp.most:
                continue
            counts[f.page] = counts.get(f.page, 0) + 1
            q = asked.get(f.question)
            orders = [o for o in dict.fromkeys(f.orders) if o in known]
            orders = orders or (list(q.orders) if q else [])
            if not orders:
                continue
            out.append(Raw(f, batch[f.page - 1][0].page, orders, q.id if q else ""))
    return out


# --- which pages for which question --------------------------------------------------------------------------------------
@dataclass
class Work:
    """One question on its way: what was searched, what may still be opened."""

    q: Question
    words: frozenset[str]
    tried: list[str] = field(default_factory=list)  # searches that really went out
    next: int = 0  # the search to make next
    again: bool = False  # that one failed in the wave before and is tried once more
    ranked: list[RankedHit] = field(default_factory=list)
    found: dict[str, SearchRecord] = field(default_factory=dict)  # address -> the search
    pages: list[str] = field(default_factory=list)  # addresses it was read on
    from_pool: int = 0
    unsearched: str = ""  # why a search could not go out


@dataclass
class Outcome:
    asked: int = 0
    answered: int = 0
    new_finds: int = 0
    down: str = ""  # the search service stopped answering, and why
    unsearched: list[Question] = field(default_factory=list)


class Reader:
    """The questions of one round. ``hole``: the extra searches may be used for must-haves and main screens."""

    def __init__(
        self,
        ctx: BookContext,
        state: BookState,
        questions: Sequence[Question],
        *,
        hole: bool = False,
        share: float = 1.0,  # of the searches and pages that are left
    ) -> None:
        self.ctx, self.state, self.hole = ctx, state, hole
        self.rule = load("steering")["reading"]
        order = {q.id: i for i, q in enumerate(questions)}
        self.questions = sorted(
            questions, key=lambda q: (ranked(state, q.orders), not q.must, order[q.id])
        )
        self.work = {
            q.id: Work(q, stem_set(" ".join([q.text, *_queries([q])]))) for q in self.questions
        }
        mine = set(self.work)
        # What was there before this round began. Counted by what a search was for, so it is the same after a stop.
        known = {q.id for q in state.questions}
        by_id = {r.id: r.question for r in ctx.pool.search_records()}

        def before(page: PageRecord) -> bool:
            question = by_id.get(page.search, "")
            return not question or (question in known and question not in mine)

        self.old_pages = [p for p in ctx.pool.pages() if before(p)]
        self.old_urls = {canonical_url(p.url) for p in self.old_pages}
        self.rarity = Rarity(self._text(p) for p in self.old_pages if p.words >= 30)
        used = searches_before(ctx, known, mine)
        self.searches = int(max(0, ctx.limits.searches - used) * share)
        self.extra = self.searches + (ctx.limits.extra_searches if hole else 0)
        self.pages = int(max(0, ctx.limits.pages - len(self.old_pages)) * share)
        self.opened: set[str] = set()  # new pages this round asked for
        self.asked: set[tuple[str, str]] = set()  # (address, question)
        self.dead: set[str] = set()
        self.outcome = Outcome(asked=len(self.questions))
        self.lost: list[int] = []  # the last waves failed as a whole: how many searches in each
        self.touched: set[str] = set()

    def _text(self, page: PageRecord) -> str:
        return f"{page.title} {readable(self.ctx.pool.text(page.id))}"

    def _fit(self, q: Question, text: str) -> float:
        """How well a page fits a question: the best of its own content words and those of each of its searches. The names of
        the apps do not count, they stand on every page of the app."""
        names = stem_set(" ".join(a.name for a in self.state.cast))
        near = self.rule["passage_chars"]
        ways = [
            {stem(x) for x in content_words(t, self.ctx.pack.language or "en")} - names
            for t in (q.text, *_queries([q]))
        ]
        return max((self.rarity.share(x, text, near) for x in ways if len(x) >= 3), default=0.0)

    # --- the pool first ---------------------------------------------------------------------------------------------
    def from_pool(self) -> dict[str, ToRead]:
        """Pages that were read before and hold most words of a question nobody asked them yet."""
        texts = {
            p.url: self._text(p)
            for p in self.old_pages
            if p.kind not in ("reviews", "agency") and p.words >= 30
        }
        by_url = {p.url: p for p in self.old_pages}
        plan: dict[str, ToRead] = {}
        for w in self.work.values():
            fits = sorted(
                ((self._fit(w.q, text), url) for url, text in texts.items()),
                key=lambda r: (-r[0], r[1]),
            )
            for fit, url in fits[: self.rule["pool_pages"]]:
                if fit >= self.rule["pool_fit"]:
                    self._attach(plan, by_url[url], w)
                    w.from_pool += 1
        return plan

    def _attach(self, plan: dict[str, ToRead], page: PageRecord, w: Work) -> None:
        key = (canonical_url(page.url), w.q.id)
        if key in self.asked:
            return
        self.asked.add(key)
        w.pages.append(page.url)
        plan.setdefault(page.url, ToRead(page)).questions.append(w.q)

    # --- searching ----------------------------------------------------------------------------------------------------
    def _request(self, s: PlannedSearch, orders: Sequence[str]) -> SearchRequest:
        fam = load("families")["families"].get(s.family, {})
        sites = [s.site] if s.site else list(fam.get("sites", ()))
        placed = s.place and any((o := self.state.order(n)) and o.place_matters for n in orders)
        restrict = bool(sites) and self._can_restrict()
        return SearchRequest(
            query=s.query,
            country=self.ctx.country or None if placed else None,
            domain_mode="restrict" if restrict else "none",
            domains=tuple(sites) if restrict else (),
            max_results=self.ctx.limits.hits_per_search,
            snippet_chars=self.rule["snippet_chars"],
        )

    def _can_restrict(self) -> bool:
        port = self.ctx.pool.ports.search
        return bool(port and port.capabilities.domain_restrict)

    def _budget(self, w: Work) -> int:
        return self.extra if self.hole and w.q.must else self.searches

    async def _wave(self, rows: Sequence[Work], keep: int) -> int:
        """The next search of each of these questions, side by side. ``keep`` searches stay for others. What failed for a reason
        that passes by itself goes into the next wave once. Returns how many went out."""
        plan: list[tuple[Work, PlannedSearch, bool]] = []
        for w in sorted(rows, key=lambda w: bool(w.tried)):
            if w.next >= len(w.q.searches) or self.outcome.down:
                continue
            made = sum(len(x.tried) for x in self.work.values()) + len(plan)
            if made >= self._budget(w) - (0 if w.again else keep):
                w.unsearched = "limit"
                continue
            plan.append((w, w.q.searches[w.next], w.again))
            w.next, w.again = w.next + 1, False
        got = await self.ctx.together(
            self.ctx.pool.search(
                self._request(s, w.q.orders),
                family=s.family,
                question=w.q.id,
                orders=w.q.orders,
                hole=self.hole and w.q.must,
                again=again,
            )
            for w, s, again in plan
        )
        failed: list[str] = []
        refused = self.ctx.pack.refused()
        for (w, s, again), (rec, hits) in zip(plan, got, strict=True):
            if rec.error:
                failed.append(rec.error)
                w.unsearched = rec.error
                if passes(rec.error) and not again:
                    w.next, w.again = w.next - 1, True
                continue
            w.unsearched = ""
            w.tried.append(s.query)
            hits = in_current_version(hits)
            for h in hits:
                w.found.setdefault(h.url, rec)
            old = {r.hit.url for r in w.ranked}
            fresh = [h for h in hits if h.url not in old]
            if s.site and not self._can_restrict():
                fresh = [h for h in fresh if host_of(h.url).endswith(s.site)]
            words = w.words | stem_set(s.query)
            w.ranked = sorted(
                [*w.ranked, *rank_hits(fresh, words, family=s.family, query=s.query, cast=self.state.cast, refused=refused)],
                key=lambda r: (r.last, -r.score, r.hit.url),
            )  # fmt: skip
        if plan:
            self._judge(len(plan), [e for e in failed if e in DOWN])
        return len(plan)

    def _judge(self, asked: int, failed: Sequence[str]) -> None:
        """Is the service down? One search that fails says nothing, also when it fails twice; most of a wave does, and so do
        whole waves in a row."""
        rule = self.rule["down"]
        self.lost = [*self.lost, len(failed)] if len(failed) == asked else []
        most = len(failed) >= rule["failed"] and len(failed) > rule["share"] * asked
        if most or (len(self.lost) >= rule["waves"] and sum(self.lost) >= rule["failed"]):
            self.outcome.down = max(sorted(set(failed)), key=failed.count)

    def _enough(self, w: Work) -> bool:
        good = [
            r
            for r in w.ranked
            if not r.last
            and r.fit >= self.rule["good_hit"]
            and (canonical_url(r.hit.url), w.q.id) not in self.asked
        ]
        return len(good) >= self.rule["enough_pages"]

    async def search(self, rows: Sequence[Work], keep: int = 0) -> None:
        """Searches until each question has enough good pages to open, at most all of its searches. Nobody gets a second
        search from the ``keep`` first ones that belong to questions the pool is asked about first."""
        waiting = [w for w in rows if w.next < len(w.q.searches)]
        first = True
        while waiting:
            if not await self._wave(waiting, 0 if first else keep):
                return
            first = False
            waiting = [w for w in waiting if w.next < len(w.q.searches) and not self._enough(w)]

    # --- opening pages --------------------------------------------------------------------------------------------------
    async def open_pages(self, rows: Sequence[Work], budget: int) -> dict[str, ToRead]:
        """The best pages of each question. Everybody gets a first page before anybody gets a second; a page that cannot be
        read is replaced by the next hit."""
        plan: dict[str, ToRead] = {}
        need = {w.q.id: self.ctx.limits.pages_per_search for w in rows}
        for _ in range(1 + self.rule["tries"]):
            wanted = [
                (w, choose(w.ranked, need[w.q.id], self.rule["per_site"], self._gone(w)))
                for w in rows
                if need[w.q.id]
            ]
            picks: dict[str, tuple[RankedHit, list[Work]]] = {}
            for place in range(self.ctx.limits.pages_per_search):
                for w, hits in wanted:
                    if place >= len(hits):
                        continue
                    r = hits[place]
                    key = canonical_url(r.hit.url)
                    if key not in self.opened and not self._was_there(key):
                        if len(self.opened) >= budget:
                            w.unsearched = w.unsearched or "pages"
                            continue
                        self.opened.add(key)
                    picks.setdefault(key, (r, []))[1].append(w)
            if not picks:
                break
            await self._open(picks, plan, need)
        return plan

    def _gone(self, w: Work) -> set[str]:
        """Hits this question is through with: they could not be read, or it was read on them."""
        return {
            r.hit.url
            for r in w.ranked
            if (key := canonical_url(r.hit.url)) in self.dead or (key, w.q.id) in self.asked
        }

    def _was_there(self, key: str) -> bool:
        return key in self.old_urls

    async def _open(
        self,
        picks: dict[str, tuple[RankedHit, list[Work]]],
        plan: dict[str, ToRead],
        need: dict[str, int],
    ) -> None:
        async def one(r: RankedHit, rows: list[Work]) -> PageRecord | None:
            owner = app_of(r.hit.url, self.state.cast)
            return await self.ctx.pool.page(
                r.hit.url,
                search=rows[0].found.get(r.hit.url),
                kind=kind_of(r.hit.url, r.hit.title, owner.name if owner else ""),
                app=owner.id if owner else "",
                orders=list(dict.fromkeys(o for w in rows for o in w.q.orders)),
            )

        pages = await self.ctx.together(one(r, rows) for r, rows in picks.values())
        for (key, (_, rows)), page in zip(picks.items(), pages, strict=True):
            if page is None:
                self.dead.add(key)
                self.opened.discard(key)
                continue
            page = page_language(self.ctx, page)
            for w in rows:
                self._attach(plan, page, w)
                self.asked.add((key, w.q.id))
                need[w.q.id] = max(0, need[w.q.id] - 1)

    def spread(self, plan: dict[str, ToRead], rows: Sequence[Work]) -> None:
        """A page that was opened for one question is also asked the others it holds most words of."""
        most = self.rule["questions_per_call"]
        for item in plan.values():
            text = self._text(item.page)
            have = {q.id for q in item.questions}
            fits = []
            for w in rows:
                if w.q.id in have or (canonical_url(item.page.url), w.q.id) in self.asked:
                    continue
                share = self._fit(w.q, text)
                if share >= self.rule["pool_fit"]:
                    fits.append((-share, w.q.id))
            for _, qid in sorted(fits)[: max(0, most - len(have))]:
                self._attach(plan, item.page, self.work[qid])
            item.questions = item.questions[:most]

    # --- the round ------------------------------------------------------------------------------------------------------
    async def run(self) -> Outcome:
        open_ = list(self.work.values())
        before = len(self.state.finds)
        for turn in range(self.rule["passes"]):
            plan = self.from_pool() if turn == 0 else {}
            # Without a model nobody reads the pages of the pool for a question: then every question gets its search.
            enough = self.rule["pool_pages"] if not self.ctx.search_only else math.inf
            served = {w.q.id for w in open_ if turn == 0 and w.from_pool >= enough}
            await self.search([w for w in open_ if w.q.id not in served], keep=len(served))
            budget = int(self.pages * (self.rule["first_pass"] if turn == 0 else 1))
            opened = await self.open_pages(open_, budget)
            self.spread(opened, open_)
            for url, item in opened.items():
                if url in plan:
                    plan[url].questions += item.questions
                else:
                    plan[url] = item
            if self.ctx.search_only or not plan:
                break
            answered = await self._read_and_check(list(plan.values()))
            open_ = [
                w
                for w in open_
                if w.q.id not in answered and (w.q.must or w.q.id not in self.touched)
            ]
            if not open_:
                break
        self._close(open_)
        self.outcome.new_finds = len(self.state.finds) - before
        self.outcome.answered = len(self.touched)
        return self.outcome

    async def _read_and_check(self, items: list[ToRead]) -> set[str]:
        raws = await read(self.ctx, self.state, items)
        got = await check(self.ctx, self.state, raws, self.questions)
        take(self.state, got)
        self.touched |= got.touched
        return got.answered

    def _close(self, open_: Sequence[Work]) -> None:
        """A question without a kept find is written down with the searches that were tried."""
        if self.ctx.search_only:
            return
        n = last_number("Z", [z.id for z in self.state.not_found])
        out: list[NotFound] = []
        for w in open_:
            if w.q.id in self.touched:
                continue
            if w.unsearched and not w.tried:
                self.outcome.unsearched.append(w.q)
            n += 1
            out.append(
                NotFound(id=number("Z", n), about=w.q.orders, question=w.q.text, searches=w.tried)
            )
        self.state.not_found = [*self.state.not_found, *out]


async def answer(
    ctx: BookContext,
    state: BookState,
    questions: Sequence[Question],
    *,
    hole: bool = False,
    share: float = 1.0,
) -> Outcome:
    """One round of searching, reading and checking for these questions. Finds, dropped finds and what was not found go into
    the state."""
    return await Reader(ctx, state, questions, hole=hole, share=share).run()
