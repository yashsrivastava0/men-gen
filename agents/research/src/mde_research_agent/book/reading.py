"""Read pages of the pool with all questions they may help: one model call for each page.

Which questions a page is asked is decided by plain code: those whose search found it, and those that share enough words
with it. Of a long page the model sees the passages that fit the questions best.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import book_data, meaning, shared, step_number
from mde_research_agent.book.page_kind import squeeze
from mde_research_agent.book.pages import page_text
from mde_research_agent.book.searching import desk_of
from mde_research_agent.calls.book.read_page import SPEC, AskedOfPage, PageFind, ReadPageIn
from mde_research_agent.core.markdown import readable
from mde_research_agent.domain.book import Find
from mde_research_agent.domain.book_work import FindNote, PageNote, Question

_BREAK = re.compile(r"\n\s*\n|\n(?=#)")
CUT = "\n\n[...]\n\n"


@dataclass(frozen=True)
class Reading:
    """One page and the questions it is asked."""

    page: PageNote
    questions: tuple[Question, ...]


def question_words(ctx: BookContext, question: Question) -> frozenset[str]:
    """The words that say what a question is about: its own, those of its orders and those it was searched with. A question
    in the language of the package shares no word with an English help page; its searches do. Not those of the kind of app."""
    names = [o.name for i in question.orders if (o := ctx.work.order(i))]
    words = [w for i in question.orders if (o := ctx.work.order(i)) for w in o.search_words]
    asked = [s.query for s in question.searches]
    return frozenset(meaning(" ".join([question.text, *names, *words, *asked])))


def fitting(
    ctx: BookContext,
    ev: Evidence,
    page: PageNote,
    questions: Sequence[Question],
    *,
    most: int,
    score: int,
) -> list[Question]:
    """The open questions a page may help, the best fit first. A question whose search found the page always counts;
    one that the page has answered already, for the same order and with the same kind of fact, never does. The exact
    question of a gap round is new to every page, also to one that said something about its order."""
    said = {(i, n.find.kind) for n in ev.finds if n.page == page.id for i in n.find.about}
    page_words = frozenset(meaning(f"{page.title} {page_text(ctx.folder, page)}"))
    desk = desk_of(ctx)
    found_for = {q for s in page.found_by if (n := desk.by_id(s)) for q in n.questions}
    ranked = []
    for n, q in enumerate(questions):
        if q.id in page.answered:
            continue
        if q.round <= 1 and all((i, q.wants) in said for i in q.orders):
            continue
        fit = shared(question_words(ctx, q), page_words)
        if q.id in found_for or fit >= score:
            # the first reading asks for every order: the main ones never fall behind a figure
            ranked.append((q.id not in found_for, q.round == 0 and not q.must, -fit, n, q))
    return [r[4] for r in sorted(ranked, key=lambda r: r[:4])[:most]]


def passages(text: str, words: Iterable[str], *, chars: int, window: int) -> str:
    """The page, or of a long page its beginning and the passages that share most words with the questions."""
    if len(text) <= chars:
        return text
    parts = _windows(text, window)
    want = frozenset(words)
    ranked = sorted(range(1, len(parts)), key=lambda i: (-shared(meaning(parts[i]), want), i))
    chosen, room = {0}, chars - len(parts[0])
    for i in ranked:
        if len(parts[i]) + len(CUT) <= room:
            chosen.add(i)
            room -= len(parts[i]) + len(CUT)
    out = ""
    for i in sorted(chosen):
        out += ("" if not out else "\n\n" if i - 1 in chosen else CUT) + parts[i]
    return out


def best_passage(ctx: BookContext, page: PageNote, question: Question) -> int:
    """How many words of the question stand together in one passage, 0 when they are too few: a long page holds most
    words somewhere. The words for this kind of app stand on nearly every page we have, so they do not count."""
    want = question_words(ctx, question) - set(meaning(" ".join(ctx.work.app.kind_words)))
    size, enough = (int(step_number("read", x)) for x in ("window_chars", "passage_score"))
    parts = _windows(page_text(ctx.folder, page), size)
    best = max((shared(meaning(x), want) for x in parts), default=0)
    return best if best >= max(1, min(enough, len(want))) else 0


def _windows(text: str, size: int) -> list[str]:
    """Whole paragraphs put together to pieces of about ``size``; a single huge paragraph is cut."""
    out: list[str] = []
    for part in _BREAK.split(text):
        pieces = [part[i : i + 2 * size] for i in range(0, len(part), 2 * size)] or [part]
        for piece in pieces:
            if out and len(out[-1]) + len(piece) < size:
                out[-1] += "\n\n" + piece
            else:
                out.append(piece)
    return out


async def read_pages(ctx: BookContext, ev: Evidence, readings: Sequence[Reading]) -> list[FindNote]:
    """Ask every page once. The finds are drafts: nobody has checked them (``finds.check_finds``)."""
    readings = [r for r in readings if r.questions and r.page.file]
    if not ctx.ask.may_answer or not readings:
        return []
    jobs = [
        ctx.ask.ask(
            SPEC,
            _input(ctx, ev, r),
            orders=list(dict.fromkeys(i for q in r.questions for i in q.orders)),
            takes=f"{r.page.id} {r.page.title}: {', '.join(q.id for q in r.questions)}",
        )
        for r in readings
    ]
    results = await ctx.ask.all(jobs)
    out: list[FindNote] = []
    for r, result in zip(readings, results, strict=True):
        if not result.used_fallback:
            r.page.answered.extend(q.id for q in r.questions)
        out += [n for f in result.output.finds if (n := _draft(ctx, ev, r, f))]
    return out


def _input(ctx: BookContext, ev: Evidence, r: Reading) -> ReadPageIn:
    page, wants = r.page, book_data("views")["wants"]
    words = {w for q in r.questions for w in question_words(ctx, q)}
    text = passages(
        readable(page_text(ctx.folder, page)),
        words,
        chars=int(step_number("read", "page_chars")),
        window=int(step_number("read", "window_chars")),
    )
    head = f"{page.title}" + (f" ({page.published})" if page.published else "")
    return ReadPageIn(
        app=ctx.work.app.sentence,
        page_kind=page.kind,
        page_app=ev.app_name(page.app),
        apps=[a.name for a in ev.cast],
        questions=[AskedOfPage(id=q.id, text=q.text, wants=wants[q.wants]) for q in r.questions],
        refused=ctx.work.stop,
        left_out=ctx.work.left_out,
        most=int(step_number("read", "finds")),
        text=f"{head}\n\n{text}",
    )


def _draft(ctx: BookContext, ev: Evidence, r: Reading, found: PageFind) -> FindNote | None:
    """A find with its trail: which question, which search, which page. One without a question we asked is no answer."""
    asked = [q for q in r.questions if q.id in found.questions]
    fact = " ".join(found.fact.split())
    if not asked or not fact:
        return None
    page = r.page
    named = next((a.id for a in ev.cast if squeeze(a.name) == squeeze(found.app)), "")
    search = _search_of(ctx, page, asked)
    find = Find(
        id="",
        fact=fact,
        quote=found.quote,
        source=page.id,
        app=named or page.app,
        kind=found.kind,
        about=list(dict.fromkeys(i for q in asked for i in q.orders)),
        read_on=page.read_on,
        published=page.published,
        language=page.language,
        round=asked[0].round,
    )
    return FindNote(find=find, question=asked[0].id, search=search, page=page.id)


def _search_of(ctx: BookContext, page: PageNote, asked: Sequence[Question]) -> str:
    """The search that brought the page, one for this question first."""
    desk, ids = desk_of(ctx), {q.id for q in asked}
    for s in page.found_by:
        note = desk.by_id(s)
        if note and ids & set(note.questions):
            return s
    return page.found_by[0] if page.found_by else ""
