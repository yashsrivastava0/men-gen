"""Which finds a sheet gets when there are more than fit. A sheet needs different exact things, from more than one app: the
same figure told by five pages is one thing, and "one can book" is none."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Callable, Sequence
from typing import Any

from mde_research_agent.book.steering import load
from mde_research_agent.core.numbers import figures
from mde_research_agent.core.text import jaccard, stem_set
from mde_research_agent.domain.book import Find
from mde_research_agent.domain.book_run import BookState, Order

_QUOTED = re.compile(r"[\"“„«][^\"“”„«»]{2,60}[\"”“»]")


class _Row:
    """A find with what the choice looks at."""

    def __init__(self, find: Find, names: frozenset[str], place: int) -> None:
        self.find, self.place = find, place
        self.words = stem_set(find.fact) - names
        self.figures = frozenset(x.key for x in figures(find.fact, claim_side=True))
        self.exact = bool(self.figures or _QUOTED.search(find.fact))
        self.source = find.app or find.app_name or find.page


def in_order_of_use(
    state: BookState, order: Order, finds: Sequence[Find], key: Callable[[Find], tuple[Any, ...]]
) -> list[Find]:
    """All of these finds, the most useful first. ``key`` sorts by what the sheet is made of and who says it; here comes on
    top how exact a find is and how much it adds to those before it."""
    rule = load("sheets")["choice"]
    names = stem_set(" ".join(a.name for a in state.cast))
    asked = {q.id for q in state.questions if order.id in q.orders}
    rows = [_Row(f, names, i) for i, f in enumerate(sorted(finds, key=key))]

    def worth(r: _Row) -> float:
        f = r.find
        return (
            -r.place / max(1, len(rows)) * rule["place"]
            + rule["exact"] * r.exact
            + rule["asked"] * (f.question in asked)
            + rule["first"] * (f.orders[:1] == [order.id])
            - rule["thin"] * f.thin
        )

    base = {r.find.id: worth(r) for r in rows}
    near: dict[str, float] = dict.fromkeys(
        base, 0.0
    )  # how much of a find was said by the chosen ones
    sources: Counter[str] = Counter()
    said: dict[str, set[str]] = {}  # question -> figures that stand there already
    out: list[Find] = []
    while rows:

        def now(r: _Row) -> float:
            f = r.find
            again = (
                bool(r.figures) and bool(f.question) and r.figures <= said.get(f.question, set())
            )
            return (
                base[f.id]
                - rule["same_source"] * sources[r.source]
                - rule["same_words"] * near[f.id]
                - rule["same_figure"] * again
            )

        best = max(rows, key=lambda r: (now(r), -r.place))
        rows.remove(best)
        out.append(best.find)
        sources[best.source] += 1
        if best.find.question:
            said.setdefault(best.find.question, set()).update(best.figures)
        for r in rows:
            alike = jaccard(r.words, best.words)
            if alike >= rule["alike_from"]:
                near[r.find.id] = max(near[r.find.id], alike)
    return out
