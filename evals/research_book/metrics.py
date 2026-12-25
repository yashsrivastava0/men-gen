"""Numbers about one research book, by code, from its run folder. Nothing is judged by a model here (``judge.py``)."""

from __future__ import annotations

import gzip
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.book import checks
from mde_research_agent.book.loose import quoted_as_one_word
from mde_research_agent.book.page_kinds import kind_of
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.quoting import quote_on_page
from mde_research_agent.book.why_sources import Sources, load, pages_of_search
from mde_research_agent.core.text import stem_set
from mde_research_agent.domain import book as b

_DATA = Path(checks.__file__).resolve().parents[1] / "data" / "book"
PAGE_CHARS = 3000
_SENTENCE = re.compile(r"(?<=[.!?])\s+")
SHEET_KINDS = ("feature", "path", "screen", "look_up")


def _yaml(name: str) -> dict[str, Any]:
    try:
        return yaml.safe_load((_DATA / name).read_text(encoding="utf-8")) or {}
    except OSError:
        return {}


def is_agency(url: str, title: str = "") -> bool:
    """App builders, listicles, template shops, by the agent's own rules (``data/book/pages.yaml``)."""
    return kind_of(url, title) == "agency"


def orders_covered(src: Sources, book: b.Book) -> dict[str, Any]:
    """Orders with a sheet, with "not found", or with neither."""
    sheets = {s.number for s in b.sheets_of(book)} | {x.number for x in book.look_ups}
    missing = {n for z in book.not_found for n in z.about}
    other = {
        "look": bool(book.look.directions),
        "content": bool(book.content),
        "hints": bool(book.hints),
    }
    orders = [(o.id, o.kind) for o in src.state.orders if o.kind != "app"]
    if not orders:
        orders = [(o.id, "feature") for o in book.orders]
    with_sheet, not_found, neither = [], [], []
    for order_id, kind in orders:
        if order_id in sheets or other.get(kind):
            with_sheet.append(order_id)
        elif order_id in missing:
            not_found.append(order_id)
        else:
            neither.append(order_id)
    return {
        "orders": len(orders),
        "with_sheet": len(with_sheet),
        "not_found": len(not_found),
        "neither": neither,
    }


def main_screens(book: b.Book) -> dict[str, Any]:
    apps = {y.id: y.app or y.app_name for y in book.layouts}
    main = [s for s in book.screens if s.main]
    two = [s.number for s in main if len({apps[r] for r in s.references if r in apps}) >= 2]
    said = [s.number for s in main if s.number not in two and s.no_reference]
    return {"main_screens": len(main), "with_two_apps": len(two), "say_why_not": len(said),
            "silent": [s.number for s in main if s.number not in two + said]}  # fmt: skip


def layout_marks(book: b.Book) -> dict[str, Any]:
    counts = Counter(y.mark for y in book.layouts)
    total = sum(counts.values())
    return {m: {"count": counts[m], "share": round(counts[m] / total, 3) if total else 0.0}
            for m in ("seen", "described", "basic")}  # fmt: skip


def quotes(src: Sources, folder: Path) -> dict[str, Any]:
    """Every kept quote looked up again on its stored page."""
    texts: dict[str, str] = {}
    for f in sorted((folder / "pool" / "pages").glob("*.gz")):
        try:
            d = json.loads(gzip.decompress(f.read_bytes()).decode())
            texts[d["record"]["id"]] = d["text"]
        except (OSError, ValueError, KeyError, EOFError):
            continue
    finds = src.finds()
    off = [
        k for k, f in finds.items() if f.page in texts and not quote_on_page(f.quote, texts[f.page])
    ]
    no_page = [k for k, f in finds.items() if f.page not in texts]
    return {"checked": len(finds) - len(no_page), "not_on_page": off, "page_not_stored": no_page}


def searches(src: Sources) -> dict[str, Any]:
    """Pages with a kept find per search, in all and per family; hits and pages from agencies."""
    with_find = {f.page for f in src.finds().values()}
    families: dict[str, list[int]] = {}
    for s in src.searches.values():
        if s.error:
            continue
        useful = len(with_find & set(pages_of_search(src, s)))
        families.setdefault(s.family or "?", []).append(useful)
    every = [n for counts in families.values() for n in counts]
    hits = [url for s in src.searches.values() for url in s.urls]
    agency = sum(1 for url in hits if is_agency(url))
    return {
        "searches": len(every),
        "useful_pages_per_search": round(sum(every) / len(every), 2) if every else 0.0,
        "per_family": {k: {"searches": len(v), "useful_pages_per_search": round(sum(v) / len(v), 2)}
                       for k, v in sorted(families.items())},
        "hits": len(hits),
        "agency_hits": agency,
        "agency_pages": sum(1 for p in src.pages.values() if p.kind == "agency" or is_agency(p.url, p.title)),
    }  # fmt: skip


def sheet_sentences(book: b.Book, *, messages: bool = True) -> list[str]:
    """The sentences of the sheets: marked lines, in the order of the book. ``messages=False``: the
    book's own sentences only. What the app itself says has to be the same on every page, so its messages are left out and a
    text of the app in quotation marks is one word, not two or three sentences."""
    out = []
    for sheet in b.sheets_of(book):
        for _, line in b.lines_of(sheet):
            if isinstance(line, b.MessageNote) and not messages:
                continue
            text = line.text if messages else quoted_as_one_word(line.text)
            out += [x.strip() for x in _SENTENCE.split(text) if x.strip()]
    return out


def vocabulary(src: Sources, book: b.Book) -> tuple[set[str], list[str]]:
    """What makes a sentence about this app: words of its records and things, and the names of the apps."""
    stop = _yaml("words.yaml").get("stop", {})
    skip = {s for words in stop.values() for w in words for s in stem_set(str(w))}
    texts = [f"{o.name} {o.in_short}" for o in src.state.orders]
    texts += [s.name for s in b.sheets_of(book)]
    texts += [c.thing for c in book.content] + [x.text for c in book.content for x in c.entries]
    names = [a.name.casefold() for a in book.apps]
    return {w for t in texts for w in stem_set(t)} - skip, names


def _repeated(sentences: list[str]) -> float:
    seen = Counter(" ".join(s.casefold().split()) for s in sentences)
    again = sum(n - 1 for n in seen.values() if n > 1)
    return round(again / len(sentences), 3) if sentences else 0.0


def wording(src: Sources, book: b.Book) -> dict[str, Any]:
    sentences = sheet_sentences(book)
    own = sheet_sentences(book, messages=False)
    words, names = vocabulary(src, book)
    generic = [
        s for s in sentences
        if not re.search(r"\d", s) and not words & stem_set(s) and not any(n in s.casefold() for n in names)
    ]  # fmt: skip
    total = len(sentences)
    return {
        "sentences": total,
        "repeated_share": _repeated(sentences),
        "own_sentences": len(own),
        "own_repeated_share": _repeated(own),
        "generic_share": round(len(generic) / total, 3) if total else 0.0,
        "generic_examples": generic[:10],
    }


def loose(book: b.Book, package_text: str) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key, check in (("figures", checks.loose_figures), ("names", checks.loose_names)):
        try:
            out[key] = [f"{p.where}: {p.text}" for p in check(book, package_text)]
        except NotImplementedError:
            out[key] = None  # the checks are not there
    return out


def builder(src: Sources) -> dict[str, int]:
    def answerable(items: Any) -> int:
        return sum(1 for q in items if q.answer_by == "research")

    return {
        "before": len(src.state.builder_first),
        "after": len(src.state.builder_last),
        "answerable_before": answerable(src.state.builder_first),
        "answerable_after": answerable(src.state.builder_last),
    }


def measure(folder: Path, package_text: str = "") -> dict[str, Any]:
    """``package_text``: the text of the export, so that its figures and names count as known."""
    folder = Path(folder)
    src = load(folder)
    if src.book is None:
        raise SystemExit(f"no readable {b.BOOK_FILE} in {folder}")
    book = src.book
    dropped = Counter(d.reason for d in src.state.dropped)
    chars = len(print_book(book).text)
    return {
        "schema": "research.book.metrics.v1",
        "label": book.label,
        "status": book.status,
        "orders": orders_covered(src, book),
        "main_screens": main_screens(book),
        "layouts": layout_marks(book),
        "finds": {"kept": len(book.finds), "dropped": sum(dropped.values()), "reasons": dict(sorted(dropped.items()))},
        "quotes": quotes(src, folder),
        "searches": searches(src),
        "wording": wording(src, book),
        "loose": loose(book, package_text),
        "builder_questions": builder(src),
        "book_pages": round(chars / PAGE_CHARS, 1),
        "counts": book.counts.model_dump(),
    }  # fmt: skip
