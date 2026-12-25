"""Step 6 (and 10): look into the pool of pages first, then search, read, and collect finds.

The order saves money: a page we have costs nothing to ask again, a search costs little, and a page is read once with all
the questions it may help. Everything that was asked, brought and dropped is written down (searches, pages, finds), so the
way from a line of the book back to its question is never lost.
"""

from __future__ import annotations

import asyncio
from collections import Counter, defaultdict
from collections.abc import Sequence

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import book_data, step_number
from mde_research_agent.book.finds import check_finds
from mde_research_agent.book.gather_hits import choose_hits
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.pool_pictures import keep_pictures
from mde_research_agent.book.question_store import remember
from mde_research_agent.book.reading import Reading, best_passage, fitting, read_pages
from mde_research_agent.book.searching import SavedSearch, SearchDesk, desk_of
from mde_research_agent.domain.book_work import (
    DroppedFind,
    FindNote,
    PageNote,
    PlannedSearch,
    Question,
)

DOWN = (
    "No search service answered for a part of the questions. This book rests on what was found before, and what is "
    "missing is named as not found."
)
_NOT_ASKED_AGAIN = ("review", "agency", "list")


async def search_and_read(ctx: BookContext, ev: Evidence, questions: list[Question]) -> int:
    """Adds pages, pictures and good finds (step 7 included) to ``ev``; returns how many NEW good finds came in."""
    if not questions:
        return 0
    # after a stop nothing new is searched or fetched (the desk and the pool see to that), but what an earlier start has
    # searched, read and judged comes back from the folder
    remember(ctx, questions)
    desk, before = desk_of(ctx), len(ev.finds)
    pool = Pool(ctx, ev, round=questions[0].round)
    dropped: list[DroppedFind] = []
    await _keep_good(ctx, ev, await read_pages(ctx, ev, _from_pool(ctx, ev, questions)), dropped)
    await _round(ctx, ev, desk, pool, questions, dropped)
    if ctx.ask.may_answer:
        # only who can read knows that there is a hole; the searches kept for holes are for main orders
        holes = [q for q in questions if q.must and not _finds_of(ev, q)]
        await _round(ctx, ev, desk, pool, holes, dropped, last=True)
    save_dropped(ctx, f"07-dropped-r{questions[0].round}", dropped)
    count_finds(desk, ev)
    desk.save()
    if any(n.problem for n in desk.notes()) and DOWN not in ctx.notes:
        ctx.notes.append(DOWN)
    return len(ev.finds) - before


async def _keep_good(
    ctx: BookContext, ev: Evidence, drafts: list[FindNote], dropped: list[DroppedFind]
) -> None:
    good, bad = await check_finds(ctx, ev, drafts)
    ev.finds.extend(good)
    dropped.extend(bad)


def _finds_of(ev: Evidence, question: Question) -> list[FindNote]:
    """Finds that came as the answer to a question. A question of the first rounds is wide: a find of the kind it wants
    that helps one of its orders answers it too. The question of a gap round is exact: what was known before is the
    reason why it is asked."""
    wide = question.round <= 1
    return [
        n
        for n in ev.finds
        if n.question == question.id
        or (
            wide
            and n.find.kind == question.wants
            and bool(set(n.find.about) & set(question.orders))
        )
    ]


# ------------------------------------------------------------------------------------------------------- the pool
def _from_pool(ctx: BookContext, ev: Evidence, questions: Sequence[Question]) -> list[Reading]:
    """Pages we have already, for the questions they were not asked: only pages of the kind a question is looking for,
    with a passage about it, and only questions that no find answers yet. The rest would be read again for nothing."""
    questions = [q for q in questions if not _finds_of(ev, q)]
    rows: list[tuple[int, Reading]] = []
    for page in ev.pages:
        if not page.file or page.kind in _NOT_ASKED_AGAIN:
            continue
        wanted = [q for q in questions if _looks_for(q, page)]
        most = int(step_number("read", "questions"))
        fits = (
            fitting(ctx, ev, page, wanted, most=most, score=int(step_number("read", "pool_score")))
            if wanted
            else []
        )
        best = {q.id: best_passage(ctx, page, q) for q in fits}
        if fits := [q for q in fits if best[q.id]]:
            rows.append((max(best[q.id] for q in fits), Reading(page, tuple(fits))))
    rows.sort(key=lambda r: (-r[0], r[1].page.id))
    chosen = [reading for _, reading in rows[: int(step_number("read", "pool_pages"))]]
    return sorted(chosen, key=lambda r: r.page.id)


def _looks_for(question: Question, page: PageNote) -> bool:
    """Is this the kind of page the searches of the question want? A question without a search takes any page."""
    families = book_data("search_families")["families"]
    kinds = {k for s in question.searches for k in families[s.family]["page"]}
    return not kinds or page.kind in kinds


# ------------------------------------------------------------------------------------------------- search and read
async def _round(
    ctx: BookContext,
    ev: Evidence,
    desk: SearchDesk,
    pool: Pool,
    questions: Sequence[Question],
    dropped: list[DroppedFind],
    *,
    last: bool = False,
) -> None:
    """Search for the questions, open the best hits, read each new page once with every open question it may help."""
    if not questions:
        return
    answers = await _search(ctx, ev, desk, questions, last=last)
    opened = await _open(ctx, ev, desk, pool, answers, questions)
    still_open = [q for q in questions if not _finds_of(ev, q)]
    readings = [
        Reading(
            p,
            tuple(
                fitting(
                    ctx,
                    ev,
                    p,
                    still_open if p.answered else questions,  # a page that was read before
                    most=int(step_number("read", "questions")),
                    score=int(step_number("read", "pool_score")),
                )
            ),
        )
        for p in opened
    ]
    # the pictures first: their addresses expire, and a stop for money while reading must not lose them
    await keep_pictures(ctx, ev, pool, [p for p in opened if p.app])
    await _keep_good(ctx, ev, await read_pages(ctx, ev, readings), dropped)


async def _search(
    ctx: BookContext,
    ev: Evidence,
    desk: SearchDesk,
    questions: Sequence[Question],
    *,
    last: bool,
) -> dict[str, list[SavedSearch]]:
    """The planned searches of every question, side by side. The last one of a question waits until there is a hole."""
    order = _in_turn(ctx, ev, questions, last=last)
    room = desk.left_for(questions[0].round, extra=last)
    new = [x for x in order if not desk.is_saved(x[1])]
    if len(new) > room:
        ctx.trace.note("searches", f"{len(new)} wanted, {room} left for this round")
        order = [x for x in order if desk.is_saved(x[1]) or x in new[:room]]
    found = await asyncio.gather(
        *(
            desk.ask(
                p,
                orders=q.orders,
                questions=[q.id],
                objective=q.text,
                round=q.round,
                extra=last and q.must,
            )
            for q, p in order
        )
    )
    out: dict[str, list[SavedSearch]] = defaultdict(list)
    for (q, _), answer in zip(order, found, strict=True):
        if answer is not None and not answer.note.problem:
            out[q.id].append(answer)
    return out


def _in_turn(
    ctx: BookContext, ev: Evidence, questions: Sequence[Question], *, last: bool
) -> list[tuple[Question, PlannedSearch]]:
    """The searches in the order in which they are worth most: the first one of every main question, the first one of
    the others, then the second ones. So when the limit is reached, no main question has nothing."""
    enough = int(step_number("search", "enough_finds"))
    rows = []
    for n, q in enumerate(questions):
        planned = q.searches[: ctx.limits.searches_per_question]
        first = planned if len(planned) < 3 else planned[:-1]
        if last:
            wanted = planned[len(first) :]
        elif (
            len(_finds_of(ev, q)) >= enough
        ):  # the pages we had have answered it: at most one more look
            wanted = first[:1] if q.must else []
        else:
            wanted = first
        rows += [((place, not q.must, n), q, p) for place, p in enumerate(wanted)]
    return [(q, p) for _, q, p in sorted(rows, key=lambda r: r[0])]


async def _open(
    ctx: BookContext,
    ev: Evidence,
    desk: SearchDesk,
    pool: Pool,
    answers: dict[str, list[SavedSearch]],
    questions: Sequence[Question],
) -> list[PageNote]:
    """The new pages with a text, each once. A page of the pool that was found again is asked its new questions too."""
    chosen = choose_hits(ctx, ev, desk, answers, questions)
    pages = await asyncio.gather(
        *(
            pool.read(
                x.hit.url,
                title=x.hit.title,
                kind=x.kind,
                app=x.app,
                found_by=x.searches,
                published=x.hit.published,
            )
            for x in chosen
        )
    )
    out: dict[str, PageNote] = {}
    for x, page in zip(chosen, pages, strict=True):
        if page is None:
            desk.mark(x.hit.url, x.searches, why_not="the limit of pages is reached")
        elif page.problem:
            desk.mark(x.hit.url, x.searches, why_not=page.problem)
        else:
            desk.mark(x.hit.url, x.searches, page=page.id)
            out.setdefault(page.id, page)
    return list(out.values())


# ------------------------------------------------------------------------------------------------ writing it down
def save_dropped(ctx: BookContext, name: str, dropped: Sequence[DroppedFind]) -> None:
    ctx.folder.write_json([d.model_dump(mode="json") for d in dropped], "steps", f"{name}.json")


def count_finds(desk: SearchDesk, ev: Evidence) -> None:
    """How many good finds came out of each search."""
    per = Counter(n.search for n in ev.finds if n.search)
    for note in desk.notes():
        note.finds = per[note.id]
