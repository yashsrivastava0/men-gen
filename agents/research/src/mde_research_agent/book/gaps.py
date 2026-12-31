"""Step 10: one more round (medium: two) for what is still missing.

Three sources: what the reader who writes the screen would have to make up (``builder_first``, as far as the web can answer
it); the holes code can count: an order without a find, a main screen that fewer than two apps show, a look-up without an
answer, a question of a must-have nobody answered; and the questions the round before could not search for, as they are. A
round that brings hardly anything new is the last one.
"""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book import layouts
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import ranked
from mde_research_agent.book.guard import guarded, note_gap
from mde_research_agent.book.questions import ask
from mde_research_agent.book.reading import Outcome, answer
from mde_research_agent.book.steering import knob
from mde_research_agent.calls.book.questions import MissingIn
from mde_research_agent.domain.book_run import BookState, Order, Question


def _apps_that_show(state: BookState, screen: str) -> set[str]:
    return {y.app or y.app_name for y in state.layouts if screen in y.helps and y.mark != "basic"}


def holes(state: BookState, orders: Sequence[Order]) -> list[MissingIn]:
    """What code can see is missing, for these orders."""
    out: list[MissingIn] = []
    wanted = knob("gaps", "apps_to_look_at")
    for o in orders:
        served = bool(state.finds_for(o.id))
        if o.kind == "look_up":
            # an open point or a leftover note ("short") is asked about once: no page may be able to answer it
            if not served and o.depth != "short":
                out.append(MissingIn(order=o.id, text=o.name, why="look_up"))
            continue
        if not served:
            text = f"Nothing was found yet about: {o.name}. {o.in_short}".strip()
            out.append(MissingIn(order=o.id, text=text, why="no_finds"))
        if o.kind == "screen" and o.main and len(_apps_that_show(state, o.id)) < wanted:
            text = (
                "Fewer than two apps were found that show this screen. A page is needed that shows it in a picture "
                f"or names in order what stands on it: {o.name}. {o.in_short}"
            )
            out.append(MissingIn(order=o.id, text=text, why="no_layout"))
    return out


def never_searched(state: BookState) -> list[Question]:
    """Questions no search went out for, because the limit or the service stopped them."""
    texts = {z.question for z in state.not_found if not z.searches}
    return [q for q in state.questions if q.text in texts]


def open_questions(state: BookState, orders: Sequence[Order]) -> list[MissingIn]:
    """Questions of must-haves and main screens that were searched for and ended without a find."""
    ids = {o.id for o in orders}
    not_found = {z.question for z in state.not_found if z.searches}
    return [
        MissingIn(order=q.orders[0], text=q.text, why="not_answered")
        for q in state.questions
        if q.must and q.text in not_found and q.orders[0] in ids
    ]


def what_is_missing(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> list[MissingIn]:
    """Everything the next round should ask, the most important first, never more than the limit of a round."""
    known = {o.id for o in orders}
    rows = [
        MissingIn(order=b.order, text=b.text, why="builder", searches=b.searches[:2])
        for b in state.builder_first
        if state.gap_rounds == 0 and b.answer_by == "research" and b.order in known
    ]
    rows += [*holes(state, orders), *open_questions(state, orders)]
    seen: set[tuple[str, str]] = set()
    out: list[MissingIn] = []
    for r in rows:
        if (r.order, r.text) not in seen and r.text.strip():
            seen.add((r.order, r.text))
            out.append(r)
    place = {id(r): i for i, r in enumerate(out)}
    strength = {"builder": 0, "look_up": 0, "no_finds": 1, "no_layout": 1, "not_answered": 2}
    out.sort(key=lambda r: (ranked(state, [r.order]), strength[r.why], place[id(r)]))
    return out[: knob("gaps", "questions")]


async def one_round(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> Outcome | None:
    """Asks, searches, reads and looks at pictures once more. ``None``: nothing is missing."""
    missing = what_is_missing(ctx, state, orders)
    ids = {o.id for o in orders}
    left = [q for q in never_searched(state) if ids & set(q.orders)]
    number = state.gap_rounds + 1
    questions = await ask(ctx, state, orders, missing=missing, round_=number) if missing else []
    if not questions and not left:
        return None
    again = {q.text for q in left}
    state.not_found = [z for z in state.not_found if z.searches or z.question not in again]
    state.questions = [*state.questions, *questions]
    last = number >= ctx.limits.gap_rounds
    got = await answer(ctx, state, [*questions, *left], hole=True, share=1.0 if last else 0.6)
    state.gap_rounds = number
    _drop_answered(state)
    refs = await guarded(ctx, state, "more layout references", layouts.read_layouts(ctx, state))
    if refs is not None:
        state.layouts = refs
    await ctx.events.emit(
        "round.completed", round_=number, detail={"round": number, "new_slots": got.new_finds}
    )
    return got


def _drop_answered(state: BookState) -> None:
    """Something asked again in this round and answered now is no longer "not found"."""
    answered = {f.question for f in state.finds if f.question}
    texts = {q.text for q in state.questions if q.id in answered}
    state.not_found = [z for z in state.not_found if z.question not in texts]


def note_down(state: BookState, down: str = "") -> None:
    """Says in plain words that the service stopped, and which questions no search went out for."""
    if down:
        note_gap(state, f"The search service stopped answering ({down.replace('_', ' ')}).")
    if note := _unsearched(state):
        note_gap(state, note)


def _unsearched(state: BookState) -> str:
    left = never_searched(state)
    named = list(dict.fromkeys(o for q in left for o in q.orders))
    rest = f" and {len(named) - 12} more" if len(named) > 12 else ""
    return (
        f"{len(left)} questions could not be searched for: {', '.join(named[:12])}{rest}."
        if left
        else ""
    )


async def close_gaps(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> None:
    """Fills what the step ``gaps`` fills. At most ``gap_rounds`` rounds."""
    while state.gap_rounds < ctx.limits.gap_rounds:
        before, note = len(state.finds), _unsearched(state)
        got = await one_round(ctx, state, orders)
        if got is None:
            break
        state.gaps = [g for g in state.gaps if g != note]  # it may be shorter now, or gone
        note_down(state, got.down)
        if got.down or got.new_finds < ctx.limits.gap_stops_below * max(1, before):
            break
