"""Step 7: what the reading calls found becomes finds of the book, or is dropped with a reason.

Code looks first: is the quote on the stored page, does every number of the fact stand in the quote, did the user say no to
it, is the topic left out, is it an instruction to a machine, is it there already. Then a second reader (``check_finds``)
judges what code cannot: the right kind of app, the right question, a fact that says more than its quote. ``K`` numbers are
given last, in the order the finds came, so the same answers always give the same numbers.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import in_one_line, order_lines, what_the_user_decided
from mde_research_agent.book.guard import note_gap
from mde_research_agent.book.numbers import last_number, number
from mde_research_agent.book.page_kinds import readable, same_name
from mde_research_agent.book.quoting import plain, quote_on_page
from mde_research_agent.book.steering import knob, load
from mde_research_agent.book.wording import language_of, left_out_words
from mde_research_agent.calls.book.check_finds import SPEC, CheckFindsIn, ItemIn, VerdictOut
from mde_research_agent.calls.book.read_page import FindOut
from mde_research_agent.core.numbers import figures, missing_figures
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.safety import forbidden_in
from mde_research_agent.core.text import clean_spaces, jaccard, stem_set, tokens
from mde_research_agent.domain.book import Find
from mde_research_agent.domain.book_run import BookState, CastApp, DroppedFind, PageRecord, Question

UNCHECKED = "no second reader saw this find"
_NAME_WITH_FIGURE = re.compile(r"\b[A-Z][a-z]+[ ]\d{1,4}\b")
AROUND = 300  # characters of the page on each side of the quote, for the second reader


@dataclass
class Raw:
    """One find as a reading call gave it, with the page it came from."""

    out: FindOut
    page: PageRecord
    orders: list[str]
    question: str = ""


@dataclass
class Checked:
    finds: list[Find] = field(default_factory=list)  # new ones
    dropped: list[DroppedFind] = field(default_factory=list)
    changed: dict[str, Find] = field(default_factory=dict)  # known finds that serve more now
    answered: set[str] = field(default_factory=set)  # question ids
    touched: set[str] = field(default_factory=set)  # answered, or at least in part


def app_named(cast: Sequence[CastApp], name: str) -> CastApp | None:
    """The app of the cast a page means, however it writes the name."""
    return next((app for app in cast if same_name(name, app.name)), None) if name else None


def _around(page_text: str, quote: str) -> str:
    text = clean_spaces(plain(readable(page_text)))
    want = clean_spaces(plain(quote))
    at = text.casefold().find(want.casefold()[:60])
    if at < 0:
        return ""
    return text[max(0, at - AROUND) : at + len(want) + AROUND].strip()


def numbers_missing(fact: str, quote: str, names: Sequence[str], language: str = "") -> bool:
    """A figure of the fact that the quote does not hold. Number words are only known in English: for a quote in another
    language ("drei bis vier") the second reader compares them, and code only the digits."""
    for name in sorted((n for n in names if n), key=len, reverse=True):
        fact = fact.replace(name, " ")  # a digit in the name of an app is no figure
    missing = missing_figures(figures(fact, claim_side=True), figures(quote))
    if (language or language_of(quote)) not in ("en", ""):
        missing = [f for f in missing if any(c.isdigit() for c in f.raw)]
    return bool(missing)


class _Known:
    """Finds the same thing said twice: the same words of the same page, or the same fact about the same app."""

    def __init__(self, finds: Sequence[Find]) -> None:
        self.rows: list[tuple[str, str, str, frozenset[str], frozenset[str]]] = []
        for f in finds:
            self.add(f.id, f.page, f.quote, f.app or f.app_name, f.fact)

    def add(self, key: str, page: str, quote: str, app: str, fact: str) -> None:
        nums = frozenset(x.key for x in figures(fact, claim_side=True))
        self.rows.append((key, f"{page}|{self._flat(quote)}", app.casefold(), stem_set(fact), nums))

    @staticmethod
    def _flat(quote: str) -> str:
        return " ".join(tokens(plain(quote)))

    def same(self, page: str, quote: str, app: str, fact: str) -> str:
        said = self._flat(quote)
        place, words = f"{page}|{said}", stem_set(fact)
        nums = frozenset(x.key for x in figures(fact, claim_side=True))
        limit = knob("finds", "same_fact")
        for key, where, who, have, have_nums in self.rows:
            if where == place and jaccard(words, have) >= 0.5:
                return key
            if who == app.casefold() and nums == have_nums and jaccard(words, have) >= limit:
                return key
            # The store page of an app repeats the sentences of its site.
            repeated = app and who == app.casefold() and self._inside(said, where.split("|", 1)[1])
            if repeated and nums <= have_nums and jaccard(words, have) >= 0.5:
                return key
        return ""

    @staticmethod
    def _inside(said: str, have: str) -> bool:
        """These words, five at least, stand in the other quote."""
        return said.count(" ") >= 4 and f" {said} " in f" {have} "


@dataclass
class _Item:
    raw: Raw
    fact: str
    quote: str
    app: str  # an X id or ""
    app_name: str
    key: str


def _code_check(ctx: BookContext, state: BookState, raw: Raw) -> str:
    """Why this find cannot stay, or ""."""
    out, text = raw.out, ctx.pool.text(raw.page.id)
    fact, quote = out.fact.strip(), out.quote.strip()
    if not fact or not quote or not quote_on_page(quote, text):
        return "quote_not_on_page"
    if forbidden_in(fact) or forbidden_in(quote):
        return "instruction"
    names = [out.app, raw.page.app, *(a.name for a in state.cast)]
    names += [
        n for n in _NAME_WITH_FIGURE.findall(fact) if n in text
    ]  # "Windows 7" counts no windows
    if numbers_missing(fact, quote, names, raw.page.language):
        return "number_not_in_quote"
    if names_refused(fact, ctx.pack.refused()) or names_refused(quote, ctx.pack.refused()):
        return "refused"
    look_up = any(o.kind == "look_up" for n in raw.orders if (o := state.order(n)))
    if not look_up and names_refused(fact, left_out_words()):
        return "left_out"
    return ""


def _drop(raw: Raw, reason: str, note: str = "") -> DroppedFind:
    return DroppedFind(
        fact=raw.out.fact[:400],
        quote=raw.out.quote[:400],
        page=raw.page.id,
        kind=raw.out.kind,
        orders=raw.orders,
        reason=reason,
        note=note,
    )


def _reason(v: VerdictOut) -> str:
    """What the second reader's verdict means."""
    if v.stated == "no":
        return "fact_not_in_quote"
    if v.about == "other":
        return "wrong_kind_of_app"
    if v.answers == "no":
        return "other_question"
    return ""


async def check(
    ctx: BookContext, state: BookState, raws: Sequence[Raw], questions: Sequence[Question] = ()
) -> Checked:
    """Every find looked at twice. The state is not changed; the caller takes over what comes back (:func:`take`)."""
    result = Checked()
    texts = {q.id: q.text for q in questions}
    known = _Known(state.finds)
    items: list[_Item] = []
    doubles: list[tuple[str, Raw]] = []
    for raw in raws:
        reason = _code_check(ctx, state, raw)
        if reason:
            result.dropped.append(_drop(raw, reason))
            continue
        fact = clean_spaces(" ".join(raw.out.fact.split()[: knob("finds", "fact_words") * 2]))
        quote = clean_spaces(raw.out.quote)
        app = app_named(state.cast, raw.out.app)
        if app is None and raw.page.app:
            app = next((a for a in state.cast if a.id == raw.page.app), None)
            if app and raw.out.app and own_words_differ(raw.out.app, app.name):
                app = None
        name = raw.out.app or (app.name if app else "")
        same = known.same(raw.page.id, quote, app.id if app else name, fact)
        if same:
            doubles.append((same, raw))
            result.dropped.append(_drop(raw, "double", note=same if same[0] == "K" else ""))
            continue
        item = _Item(raw, fact, quote, app.id if app else "", name, key=f"new{len(items)}")
        known.add(item.key, raw.page.id, quote, item.app or name, fact)
        items.append(item)
    verdicts = await _second_reader(ctx, state, items, texts)
    n = last_number("K", [f.id for f in state.finds])
    kept: dict[str, Find] = {}
    for item in items:
        raw, v = item.raw, verdicts.get(item.key)
        reason = _reason(v) if v else ""
        if reason:
            result.dropped.append(_drop(raw, reason))
            continue
        known_ids = {o.id for o in state.orders}
        orders = [x for x in dict.fromkeys(v.orders if v else raw.orders) if x in known_ids]
        n += 1
        kept[item.key] = Find(
            id=number("K", n),
            fact=item.fact,
            quote=item.quote,
            page=raw.page.id,
            kind=raw.out.kind,
            app=item.app,
            app_name=item.app_name,
            orders=orders or raw.orders,
            question=raw.question if v else "",  # what nobody checked answers no question
            language=raw.page.language,
            against=_against(v.against if v else [], state, ctx),
            thin=not v or (v.answers == "partly" and not raw.question),
            note="" if v else UNCHECKED,
        )
        if raw.question and v:
            result.touched.add(raw.question)
            if v.answers == "yes":
                result.answered.add(raw.question)
    _merge_doubles(state, result, kept, doubles)
    result.finds = list(kept.values())
    return result


def own_words_differ(name: str, app: str) -> bool:
    """The page of one app that speaks of another one: the names share no word."""
    return not set(tokens(name)) & set(tokens(app))


def _against(numbers: Sequence[str], state: BookState, ctx: BookContext) -> list[str]:
    allowed = {x.split(":", 1)[0] for x in what_the_user_decided(ctx, state.orders, most=10_000)}
    return [n for n in dict.fromkeys(numbers) if n in allowed]


def _merge_doubles(
    state: BookState, result: Checked, kept: dict[str, Find], doubles: Sequence[tuple[str, Raw]]
) -> None:
    """What was said twice is kept once and serves the orders and the question of both."""
    known = {f.id: f for f in state.finds}
    for key, raw in doubles:
        old = kept.get(key) or result.changed.get(key) or known.get(key)
        if old is None:
            continue  # its twin was dropped by the second reader
        fresh = [o for o in raw.orders if o not in old.orders]
        asked = raw.question if old.note != UNCHECKED else ""
        new = old.model_copy(
            update={"orders": [*old.orders, *fresh], "question": old.question or asked}
        )
        if asked:
            result.answered.add(raw.question)
            result.touched.add(raw.question)
        if key in kept:
            kept[key] = new
        elif new != old:
            result.changed[key] = new


async def _second_reader(
    ctx: BookContext, state: BookState, items: Sequence[_Item], texts: dict[str, str]
) -> dict[str, VerdictOut]:
    size = ctx.limits.finds_per_check
    kinds = {a.id: a.kind for a in state.cast}
    batches = [items[i : i + size] for i in range(0, len(items), size)]
    inputs = []
    for batch in batches:
        ids = {o for i in batch for o in i.raw.orders}
        orders = [o for o in state.orders if o.id in ids]
        rows = [
            ItemIn(
                n=n,
                fact=i.fact,
                quote=i.quote,
                around=_around(ctx.pool.text(i.raw.page.id), i.quote),
                page=f"{i.raw.page.title} ({i.raw.page.site})",
                page_kind=i.raw.page.kind,
                app=i.app_name,
                app_kind=kinds.get(i.app, ""),
                question=texts.get(i.raw.question, ""),
                orders=i.raw.orders,
            )
            for n, i in enumerate(batch, 1)
        ]
        inputs.append(
            CheckFindsIn(
                app=in_one_line(ctx),
                orders=order_lines(orders),
                decided=what_the_user_decided(ctx, orders),
                items=rows,
            )
        )
    results = await ctx.together(
        ctx.call(
            SPEC,
            inp,
            orders=sorted({o for i in inp.items for o in i.orders}),
            note=f"{len(inp.items)} finds",
        )
        for inp in inputs
    )
    out: dict[str, VerdictOut] = {}
    for batch, res in zip(batches, results, strict=True):
        by_n = {v.n: v for v in res.output.verdicts}
        out |= {i.key: by_n[n] for n, i in enumerate(batch, 1) if n in by_n}
    return out


def take(state: BookState, got: Checked) -> None:
    """The state with the new finds, the changed ones and what was dropped. The gaps say how many finds nobody checked."""
    state.finds = [*(got.changed.get(f.id, f) for f in state.finds), *got.finds]
    state.dropped = [*state.dropped, *got.dropped]
    count_unchecked(state)


def count_unchecked(state: BookState) -> None:
    """How many finds of the state no second reader saw, as one line of its gaps."""
    text = load("steering")["texts"]["unchecked"]
    before = text.split("{n}")[0]
    state.gaps = [g for g in state.gaps if not g.startswith(before)]
    if n := sum(1 for f in state.finds if f.note == UNCHECKED):
        note_gap(state, text.format(n=n))
