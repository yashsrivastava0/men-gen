"""What the calls of steps 2 to 7 get to know about our package and about the apps, as short lines. The same state always
gives the same lines."""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import Find, MustHave
from mde_research_agent.domain.book_run import BookState, Order
from mde_research_agent.intake.pack import PFeature, PPath, PScreen
from mde_research_agent.intake.pack_cards import app_card

_PLACE = "Place: "


def our_app(ctx: BookContext, *, place: bool = False) -> str:
    """The card of the app. Its place is left out unless it matters: the same request then serves two countries."""
    lines = app_card(ctx.pack).split("\n")
    return "\n".join(x for x in lines if place or not x.startswith(_PLACE))


def in_one_line(ctx: BookContext) -> str:
    """Our app in one sentence and who uses it."""
    pack = ctx.pack
    people = "; ".join(p.name for p in pack.people)
    return pack.app.sentence.text + (f" Kinds of people: {people}." if people else "")


def order_line(o: Order) -> str:
    return f"{o.id} {o.name}" + (f": {o.in_short}" if o.in_short else "")


def order_lines(orders: Iterable[Order]) -> list[str]:
    return [order_line(o) for o in orders]


def find_lines(finds: Sequence[Find], most: int = 40) -> list[str]:
    return [f"{', '.join(f.orders)}: {f.fact}" for f in finds[:most]]


def must_have_lines(rows: Sequence[MustHave], most: int = 40) -> list[str]:
    ranked = sorted(rows, key=lambda m: -len(m.seen_in))[:most]
    return [
        f"{m.feature}: in {len(m.seen_in)} of {m.of} apps; ours: {m.ours}"
        + (f" ({', '.join(m.numbers)})" if m.numbers else "")
        for m in ranked
    ]


def what_the_user_decided(ctx: BookContext, orders: Iterable[Order], most: int = 40) -> list[str]:
    """``R04: text`` for the rules, sentences and choices behind these orders that the user said (not our guesses)."""
    pack = ctx.pack
    out: dict[str, str] = {}

    def add(number: str, text: str, mark: str) -> None:
        if mark == "said" and text:
            out.setdefault(number, f"{number}: {text}")

    for o in orders:
        rec = pack.find(o.id)
        if isinstance(rec, PFeature):
            add(rec.id, rec.sentence.text, rec.sentence.mark)
        elif isinstance(rec, PScreen):
            add(rec.id, rec.purpose.text, rec.purpose.mark)
        rules = rec.rules if isinstance(rec, PFeature | PScreen) else ()
        near = rec.screens if isinstance(rec, PPath) else ()
        for n in (*rules, *(r for s in near for r in _rules_of(ctx, s)), *o.neighbours):
            rule = next((r for r in pack.rules if r.id == n), None)
            if rule is not None:
                add(rule.id, rule.text, rule.mark)
    return list(out.values())[:most]


def decision(ctx: BookContext, number: str, most: int = 160) -> str:
    """``R04 (its words)``: a find that speaks against a record says nothing to a reader who cannot see the record."""
    rec = ctx.pack.find(number)
    said = getattr(rec, "sentence", None) or getattr(rec, "purpose", None)
    text = str(getattr(said, "text", "") or getattr(rec, "text", "") or "")
    short = text if len(text) <= most else text[:most].rsplit(" ", 1)[0] + " ..."
    return f"{number} ({short})" if short else number


def _rules_of(ctx: BookContext, screen: str) -> Sequence[str]:
    rec = ctx.pack.find(screen)
    return rec.rules if isinstance(rec, PScreen) else ()


def ranked(state: BookState, orders: Iterable[str]) -> int:
    """The best rank among these orders: 0 comes first."""
    return min((o.rank for o in map(state.order, orders) if o is not None), default=9)
