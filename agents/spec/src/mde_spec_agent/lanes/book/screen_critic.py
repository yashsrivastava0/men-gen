"""Step 7: somebody who has to build the screens asks what is missing; the answers go into the sheets by a second writing.

The critic reads only the fixed half and never wrote it. What code can see (a source, an error without words, a question of
the kind) is asked by code, so that the critic's few questions go to what only a reader notices."""

from __future__ import annotations

import re
from collections.abc import Sequence

from mde_spec_agent.lanes.book import blocks, screen_given, screen_write
from mde_spec_agent.lanes.book.builder_check.schema import (
    BuilderCheckIn,
    BuilderCheckOut,
    QuestionRow,
)
from mde_spec_agent.lanes.book.builder_check.spec import CALL as CRITIC
from mde_spec_agent.lanes.book.screen_write import AGAIN, FIRST, Questions, Writer
from mde_spec_agent.lanes.book.sorting import chunks

# so many contradictions between finished sheets the second look may name for each screen (its prompt says the same)
AGAINST_EACH_OTHER = 4


def _given(w: Writer, screens: list[str], found: Questions, asked: Questions) -> BuilderCheckIn:
    run, book, g = w.run, w.book, screen_given
    sheets = g.sheets_text(book, screens)
    rules = dict.fromkeys([*(r for s in screens for r in book.brief(s).rules), *re.findall(r"RUL-\d+", sheets)])  # fmt: skip
    rows = screen_write.numbered(screens, asked)
    return BuilderCheckIn(
        screens=screens,
        order=g.order_text(book, screens),
        sheets=sheets,
        names=g.names_text(book, screens, links=False, sheets=sheets),
        everywhere=w.everywhere,
        rules=blocks.rules_text(book, rules),
        decisions=w.decisions(screens),
        already_found="\n".join(q for s in screens for q in found.get(s, ())),
        before=screen_write.asked_text(rows),
        asked=[q for q, _, _ in rows],
        most=run.limits.deepen.questions_per_screen,
    )


def _said(r: QuestionRow) -> str:
    tied = "This ties hands for no reason. " if r.kind == "ties_hands" else ""
    return f"{r.about}: {tied}{r.question} (If it stays open: {r.breaks})"


async def first_look(w: Writer, screens: Sequence[str], found: Questions) -> dict[str, list[str]]:
    """``{screen: questions}``, at most six for each, the ones that break most first."""
    orders = chunks(list(screens), w.run.limits.portions.critic_screens)
    orders = [o for o in orders if not all(w.keep.settled(s) for s in o)]
    out: dict[str, list[str]] = {}
    for batch, got in await w.ask(CRITIC, orders, lambda b: _given(w, b, found, {}), FIRST):
        answer: BuilderCheckOut = got.output
        for r in answer.questions:
            mine = out.setdefault(r.screen, [])
            if r.screen not in batch or w.keep.settled(r.screen) or not r.question.strip():
                continue
            if len(mine) < w.run.limits.deepen.questions_per_screen:
                mine.append(_said(r))
    return {s: rows for s, rows in out.items() if rows}


async def second_look(w: Writer, asked: Questions) -> tuple[dict[str, list[str]], dict[str, list[str]]]:  # fmt: skip
    """Which of its questions the second writing did not close, and where two sheets now say different things. When the
    critic cannot be asked, all of its questions."""
    orders = chunks([s for s in w.written() if asked.get(s)], w.run.limits.portions.critic_screens)
    out: dict[str, list[str]] = {}
    against: dict[str, list[str]] = {}
    for batch, got in await w.ask(CRITIC, orders, lambda b: _given(w, b, {}, asked), AGAIN):
        still = {r.question.strip(): r for r in got.output.still if not r.answered}
        for q, s, text in screen_write.numbered(batch, asked):
            if q in still:
                left = still[q].left.strip()
                told = left and left not in text and text not in left
                out.setdefault(s, []).append(f"{text.partition(': ')[0]}: {left}" if told else text)
        for r in got.output.questions:
            mine = against.setdefault(r.screen, [])
            if r.screen in batch and r.question.strip() and len(mine) < AGAINST_EACH_OTHER:
                mine.append(_said(r))
    return out, against
