"""Questions and searches made by plain code from the patterns of ``search_families.yaml``.

They are the whole of a run without a model, and what a call falls back to. So they must stand alone: neutral words, one
exact thing at a time, and the apps take turns, so that not every search asks the same app.
"""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.data_files import book_data, step_number
from mde_research_agent.book.fill import fill, in_words, slots_for, with_place
from mde_research_agent.book.order_words import key_words
from mde_research_agent.calls.book.questions import WrittenQuestion, WrittenSearch
from mde_research_agent.domain.book_work import AppBrief, CastApp, GapQuestion, Order


def wanted(order: Order) -> int:
    """How many questions an order gets."""
    return int(step_number("questions", "main" if order.main else "other"))


def plain_questions(
    app: AppBrief, order: Order, cast: Sequence[CastApp], turn: int
) -> list[WrittenQuestion]:
    """The questions for one order. ``turn`` lets the apps take turns."""
    rows = book_data("search_families")["plain"].get(order.kind, [])
    out = []
    for n, row in enumerate(rows[: wanted(order)]):
        slots = slots_for(app, order, _name(cast, turn + n))
        text = fill(row["text"], in_words(slots, order))
        searches = _searches(app, order, row["searches"], slots)
        if text and searches:
            out.append(
                WrittenQuestion(
                    orders=[order.id],
                    text=text,
                    view=row["view"],
                    wants=row["wants"],
                    searches=searches,
                )
            )
    return out


def plain_gap(
    app: AppBrief, order: Order, gap: GapQuestion, cast: Sequence[CastApp], turn: int
) -> WrittenQuestion | None:
    """A question the builder asked, with searches made of its strongest words."""
    slots = slots_for(app, order, _name(cast, turn))
    slots["ask"] = " ".join(key_words(gap.question, limit=6)) or slots["ask"]
    rows = book_data("search_families")["gap"]
    searches = _searches(app, order, rows.get(order.kind, rows["other"]), slots)
    if not searches:
        return None
    return WrittenQuestion(
        orders=[order.id],
        text=gap.question,
        view="developer",
        wants=gap.wants,
        searches=searches,
    )


def _name(cast: Sequence[CastApp], turn: int) -> str:
    """Rivals and leaders in turn; an app from another category is asked only about its own moment, not here."""
    names = [a.name for a in cast if a.kind != "neighbour"] or [a.name for a in cast]
    return names[turn % len(names)] if names else ""


def _searches(
    app: AppBrief, order: Order, rows: Sequence[dict[str, str]], slots: dict[str, str]
) -> list[WrittenSearch]:
    out: dict[str, WrittenSearch] = {}
    for row in rows:
        query, _ = with_place(fill(row["query"], slots), app, order)
        if query:
            out.setdefault(
                query.casefold(), WrittenSearch(query=query, family=row["family"], language="")
            )
    return list(out.values())
