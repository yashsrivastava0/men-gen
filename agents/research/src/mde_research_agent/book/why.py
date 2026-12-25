"""``trace <run>``: what a run did, as a tree. ``why <run> <line or number>``: the way back from a line of the book over its
finds, pages and searches to the question and the order behind it."""

from __future__ import annotations

import re
from collections.abc import Sequence
from pathlib import Path

from pydantic import BaseModel

from mde_research_agent.book.printer import print_book
from mde_research_agent.book.printer_base import unesc, words
from mde_research_agent.book.why_sources import Sources, load, pages_of_search, search_with
from mde_research_agent.domain import book as b
from mde_research_agent.domain import book_run as r

LIST_LIMIT = 40  # of wasted searches and pages shown by name
MATCHES = 10
_PART = re.compile(r"([A-Za-z_]+)(?:\[(\d+)\])?")


def _short(text: str, limit: int = 110) -> str:
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _money(micros: int) -> str:
    return f"USD {micros / 1_000_000:.3f}"


# ---------------------------------------------------------------------------------------------------------------- trace
def _line(x: r.TraceLine) -> str:
    bits = [f"{x.kind} {x.id} {x.name}"]
    if x.kind == "search":
        bits.append(f'"{_short(x.went_in, 90)}"')
    elif x.kind == "page":
        bits.append(_short(x.came_out or x.went_in, 90))
    elif x.went_in:
        bits.append(_short(x.went_in, 80))
    if x.came_out and x.kind != "page":
        bits.append(f"-> {_short(x.came_out, 90)}")
    if x.orders:
        bits.append(f"[{_short(','.join(x.orders), 40)}]")
    extra = [f"{x.ms / 1000:.1f}s" if x.ms else ""]
    extra += [f"{x.tokens_in}/{x.tokens_out} tokens" if x.tokens_in or x.tokens_out else ""]
    extra += [_money(x.cost_micros) if x.cost_micros else "", "cached" if x.cached else ""]
    if any(extra):
        bits.append("(" + ", ".join(e for e in extra if e) + ")")
    if x.error:
        bits.append(f"ERROR {x.error}")
    return "  ".join(bits)


def _tree(group: Sequence[r.TraceLine]) -> list[str]:
    """The lines of one step: a page under its search, a picture under its page."""
    index: dict[str, int] = {}
    for i, x in enumerate(group):
        index.setdefault(x.id, i)
    children: dict[int, list[int]] = {}
    roots: list[int] = []
    for i, x in enumerate(group):
        parent = index.get(x.parent)
        if parent is None or parent >= i:
            roots.append(i)
        else:
            children.setdefault(parent, []).append(i)
    out: list[str] = []

    def show(i: int, depth: int) -> None:
        out.append(f"{'  ' * depth}{_line(group[i])}")
        for child in children.get(i, []):
            show(child, depth + 1)

    for i in roots:
        show(i, 1)
    return out


def _groups(lines: Sequence[r.TraceLine]) -> list[tuple[r.TraceLine | None, list[r.TraceLine]]]:
    """A step line is written when the step ends, so what stands before it belongs to it."""
    out: list[tuple[r.TraceLine | None, list[r.TraceLine]]] = []
    open_: list[r.TraceLine] = []
    for x in lines:
        if x.kind == "step":
            out.append((x, open_))
            open_ = []
        else:
            open_.append(x)
    if open_:
        out.append((None, open_))
    return out


def _counts(group: Sequence[r.TraceLine]) -> dict[str, int]:
    done = [x for x in group if not x.cached and not x.error]
    return {
        "searches": sum(1 for x in done if x.kind == "search"),
        "pages": sum(1 for x in done if x.kind == "page"),
        "pictures": sum(1 for x in done if x.kind == "picture"),
        "calls": sum(1 for x in done if x.kind == "call"),
        "cached": sum(1 for x in group if x.cached),
        "errors": sum(1 for x in group if x.error),
        "tokens_in": sum(x.tokens_in for x in group),
        "tokens_out": sum(x.tokens_out for x in group),
        "cost": sum(x.cost_micros for x in group),
    }


def _sums(c: dict[str, int]) -> str:
    return (
        f"searches {c['searches']}, pages {c['pages']}, pictures {c['pictures']}, calls {c['calls']}, "
        f"from cache {c['cached']}, errors {c['errors']}, tokens {c['tokens_in']}/{c['tokens_out']}, {_money(c['cost'])}"
    )


def _wasted(src: Sources) -> list[str]:
    finds = src.finds()
    if not finds:
        return ["where searches were wasted: no finds were kept, so this cannot be told"]
    with_find = {f.page for f in finds.values()}
    idle = []
    ran = [s for s in sorted(src.searches.values(), key=lambda s: s.id) if s.urls and not s.error]
    for s in ran:
        pages = pages_of_search(src, s)
        if not with_find & set(pages):
            idle.append(
                f'  {s.id} {s.family} "{_short(s.query, 90)}": {len(s.urls)} hits, {len(pages)} pages read'
            )
    unused = [f"  {p.id} {p.url}" for p in src.pages.values() if p.id not in with_find]
    out = [
        "where searches were wasted:",
        f"searches of which no page led to a kept find: {len(idle)} of {len(ran)}",
    ]
    out += _capped(idle)
    out.append(f"pages without a find: {len(unused)} of {len(src.pages)}")
    return out + _capped(sorted(unused))


def _capped(rows: list[str]) -> list[str]:
    more = len(rows) - LIST_LIMIT
    return rows if more <= 0 else [*rows[:LIST_LIMIT], f"  ... and {more} more"]


def show_trace(folder: Path) -> str:
    src = load(folder)
    out = [f"run {Path(folder).name}"]
    out += [f"note: {m}" for m in src.missing]
    if not src.trace:
        return "\n".join(out)
    steps: list[str] = []
    for step, group in _groups(src.trace):
        name = step.name if step else "(a step that did not finish)"
        ms = f" {step.ms / 1000:.1f}s" if step else ""
        tail = f"  -> {_short(step.came_out)}" if step and step.came_out else ""
        error = f"  ERROR {step.error}" if step and step.error else ""
        out.append(f"step {name}{ms}{tail}{error}")
        out += _tree(group)
        steps.append(f"  {name}: {_sums(_counts(group))}")
    out += ["", "per step:", *steps, f"in total: {_sums(_counts(src.trace))}", ""]
    return "\n".join(out + _wasted(src))


# ------------------------------------------------------------------------------------------------------------------ why
def _records(src: Sources) -> dict[str, BaseModel]:
    """Every record that has a number, a sheet first: a package number may look like one of ours."""
    out: dict[str, BaseModel] = {}
    sheets: list[BaseModel] = []
    if src.book:
        sheets = [*b.sheets_of(src.book), *src.book.look_ups]
    for written in (src.state.sheets, src.state.drafts):
        sheets += [*written.features, *written.journeys, *written.screens, *written.look_ups]
    for sheet in sheets:
        out.setdefault(sheet.number, sheet)  # type: ignore[attr-defined]
    layouts = list(src.book.layouts if src.book else src.state.layouts)
    extra: list[BaseModel] = [*src.finds().values(), *layouts, *src.not_found().values()]
    if src.book:
        k = src.book
        extra += [*k.apps, *k.sources, *k.offers, *k.content, *k.hints, *k.look.directions]
    extra += [*src.pages.values(), *src.state.profiles]
    for rec in extra:
        out.setdefault(rec.id, rec)  # type: ignore[attr-defined]
    return out


def resolve(src: Sources, address: str) -> object | None:
    """``S02 states[1]``, ``summary[0]``, ``K12``: the record an address leads to."""
    head, _, rest = address.strip().partition(" ")
    records = _records(src)
    node: object | None = records.get(head)
    if node is None:
        node, rest = src.book, address.strip()
    for part in rest.split(".") if rest else []:
        m = _PART.fullmatch(part)
        node = getattr(node, m[1], None) if m and node is not None else None
        if m and m[2] is not None:
            node = node[int(m[2])] if isinstance(node, list) and int(m[2]) < len(node) else None
        if node is None:
            return None
    return node


def _finds_in(node: object) -> list[str]:
    """Every find number a record and what is in it names."""
    out: list[str] = []
    for _, rec in b.walk(node):
        for name in ("finds", "borrows"):
            out += [x for x in getattr(rec, name, []) if re.fullmatch(r"K\d+", str(x))]
        if isinstance(rec, b.Side):
            out.append(rec.find)
    return list(dict.fromkeys(out))


def _order_line(src: Sources, order_id: str) -> str:
    order = src.order(order_id)
    if order is None:
        return f"order {order_id}: not in the saved steps"
    return f"order {order.id} {order.name} ({order.kind})"


def _search_lines(src: Sources, search_id: str, pad: str) -> list[str]:
    s = src.searches.get(search_id)
    if s is None:
        return [f"{pad}found by {search_id or 'a link or the store'} (no search is saved under it)"]
    family = f", family {s.family}" if s.family else ""
    out = [f'{pad}found by search {s.id} "{s.query}"{family}, {len(s.urls)} hits']
    q = src.questions().get(s.question)
    if q:
        out.append(f"{pad}  question {q.id} ({q.view}): {q.text}")
        out += [f"{pad}    {_order_line(src, o)}" for o in q.orders]
    else:
        out += [f"{pad}  {_order_line(src, o)}" for o in s.orders]
    return out


def _way_lines(src: Sources, page: b.SourcePage | r.PageRecord, pad: str) -> list[str]:
    """From a page back to a search: its own, or over the pages whose links led to it to the search that brought their site."""
    out: list[str] = []
    seen = {page.id}
    while page.search not in src.searches:
        direct = search_with(src, page.url)
        if direct:
            return [*out, *_search_lines(src, direct, pad)]
        before = src.page(page.search)
        if before is None or before.id in seen:
            break
        seen.add(before.id)
        out += [
            f"{pad}reached by a link on page {before.id} {before.title}",
            f"{pad}  {before.url}",
        ]
        page = before
    if page.search in src.searches:
        return [*out, *_search_lines(src, page.search, pad)]
    site = search_with(src, page.url, same_site=True)
    if site:
        return [
            *out,
            f"{pad}the start of a site that came up in this search:",
            *_search_lines(src, site, pad),
        ]
    return [*out, *_search_lines(src, page.search, pad)]


def _page_lines(src: Sources, page_id: str, pad: str) -> list[str]:
    q = src.page(page_id)
    if q is None:
        return [f"{pad}page {page_id or '?'}: not saved"]
    return [
        f"{pad}page {q.id} {q.title} ({q.kind}), read {q.read}",
        f"{pad}  {q.url}",
        *_way_lines(src, q, pad + "  "),
    ]


def _find_lines(src: Sources, find_id: str, pad: str = "") -> list[str]:
    f = src.finds().get(find_id)
    if f is None:
        return [f"{pad}find {find_id}: not saved"]
    out = [f"{pad}find {f.id} ({f.kind}): {f.fact}", f'{pad}  quote: "{f.quote}"']
    out += _page_lines(src, f.page, pad + "  ")
    q = src.questions().get(f.question)
    if q:
        out.append(f"{pad}  answers question {q.id} ({q.view}): {q.text}")
    return out + [f"{pad}  serves {_order_line(src, o)}" for o in f.orders]


def _record_lines(src: Sources, address: str, node: object) -> list[str]:
    head = address.partition(" ")[0]
    out: list[str] = []
    if isinstance(node, b.Line):
        out.append(f"line: {node.text} ({words()['marks'][node.mark]})")
        if node.mark == "usual":
            out.append("no page was found for it: it is well known for this kind of app (Usual)")
    if src.order(head):
        out.append(_order_line(src, head))
    if isinstance(node, b.Find):
        return out + _find_lines(src, node.id)
    if isinstance(node, (b.SourcePage, r.PageRecord)):
        out += _page_lines(src, node.id, "")
        return out + [f"find {f.id}: {f.fact}" for f in src.finds().values() if f.page == node.id]
    if isinstance(node, b.NotFound):
        out.append(f"looked for: {node.question} ({', '.join(node.about)})")
        for query in node.searches:
            ran = [s for s in src.searches.values() if s.query == query]
            out.append(
                f'tried "{query}": '
                + (f"{len(ran[0].urls)} hits, {ran[0].id}" if ran else "no record")
            )
        return out + [_order_line(src, o) for o in node.about]
    if isinstance(node, b.LayoutRef):
        out.append(f"layout {node.id}: {node.app_name} {node.screen} ({node.mark})")
        out += _page_lines(src, node.page, "") if node.page else []
    if isinstance(node, b.AppProfile):
        out.append(f"app {node.id} {node.name}: {node.why}")
        out += [f"page {p.id} {p.url}" for p in src.pages.values() if p.app == node.id]
    if isinstance(node, b.SheetBase) and " " not in address:
        out += [f"question {q.id}: {q.text}" for q in src.state.questions if head in q.orders]
    finds = _finds_in(node)
    if isinstance(node, b.Line):
        finds = node.finds
    for find_id in finds:
        out += _find_lines(src, find_id)
    if not finds and not isinstance(node, (b.LayoutRef, b.Line)):
        out.append("no find stands behind it")
    return out


def _by_words(src: Sources, what: str) -> list[tuple[int, str, str]]:
    if src.book is None:
        return []
    printed = print_book(src.book)
    wanted = what.casefold().split()
    return [
        (n, address, unesc(text))
        for n, (text, address) in enumerate(
            zip(printed.text.split("\n"), printed.addresses, strict=False), 1
        )
        if address and all(w in unesc(text).casefold() for w in wanted)
    ]


def why(folder: Path, what: str) -> str:
    """The way back from a line or number of the book: line, find, page, search, question, order."""
    src = load(folder)
    what = what.strip()
    notes = [f"note: {m}" for m in src.missing]
    if what.isdigit() and src.book:
        printed = print_book(src.book)
        n = int(what)
        lines = printed.text.split("\n")
        if not 0 < n <= len(printed.addresses):
            return f"the book has {len(printed.addresses)} lines, not {n}"
        if not printed.addresses[n - 1]:
            return f"line {n} is a heading or a gap: {unesc(lines[n - 1])}"
        return _explain(src, printed.addresses[n - 1], [f"line {n}: {unesc(lines[n - 1])}", *notes])
    if resolve(src, what) is not None:
        return _explain(src, what, notes)
    matches = _by_words(src, what)
    if len(matches) == 1:
        n, address, text = matches[0]
        return _explain(src, address, [f"line {n}: {text}", *notes])
    if matches:
        shown = [
            f"  line {n} ({address}): {_short(text)}" for n, address, text in matches[:MATCHES]
        ]
        return "\n".join(
            [f"{len(matches)} lines have these words; the first {len(shown)}:", *shown]
        )
    return "\n".join(
        [
            f"nothing found for {what!r}. Give a number (K12, S02), an address, a line number or words.",
            *notes,
        ]
    )


def _explain(src: Sources, address: str, before: Sequence[str]) -> str:
    node = resolve(src, address)
    if node is None:
        return "\n".join([f"why {address}", *before, "this record is not saved in this run"])
    lines = _record_lines(src, address, node)
    return "\n".join([f"why {address}", *before, *lines])


__all__ = ["resolve", "show_trace", "why"]
