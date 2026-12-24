"""The way back from a line of the book: line, finds with quote, page, search, question, order.

``trail_of`` gives the steps as plain data (the console shows them), ``why`` prints them. Text from pages is cleaned of
control characters before it is printed.
"""

from __future__ import annotations

import difflib
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from mde_research_agent.book.print_md import MARKS, clean
from mde_research_agent.book.trail_notes import Notes, load_notes
from mde_research_agent.domain.book import Find, LayoutReference, Line, ResearchBook, Source
from mde_research_agent.domain.book_lines import all_lines, at, lines_of, records

BOOK_JSON = "research_book.json"


class Unknown(KeyError):
    """The address leads nowhere; the message says what is near."""


def read_book(run: Path) -> ResearchBook:
    path = run / BOOK_JSON
    if not path.is_file():
        raise Unknown(f"there is no {BOOK_JSON} in {run}")
    return ResearchBook.model_validate_json(path.read_text(encoding="utf-8"))


class _Trail:
    def __init__(self, book: ResearchBook, notes: Notes) -> None:
        self.book, self.notes = book, notes
        self.records = records(book)
        self.sources: dict[str, Source] = {s.id: s for s in book.sources}
        self.finds: dict[str, Find] = {f.id: f for f in book.finds}

    def name(self, order_id: str) -> str:
        record = self.records.get(order_id)
        order = self.notes.orders.get(order_id)
        return order.name if order else str(getattr(record, "name", ""))

    def orders(self, numbers: Iterable[str]) -> list[dict[str, str]]:
        return [{"id": n, "name": self.name(n)} for n in dict.fromkeys(numbers)]

    def page(self, page_id: str) -> dict[str, str]:
        src, note = self.sources.get(page_id), self.notes.pages.get(page_id)
        url = src.url if src else note.url if note else ""
        title = src.title if src else note.title if note else ""
        day = (
            (src.published or src.read_on)
            if src
            else (note.published or note.read_on)
            if note
            else ""
        )
        return {"id": page_id, "url": url, "title": title, "date": day}

    def search(self, search_id: str) -> dict[str, str] | None:
        s = self.notes.searches.get(search_id)
        return (
            {"id": s.id, "query": s.query, "service": s.service, "family": s.family} if s else None
        )

    def find(self, find_id: str) -> dict[str, Any] | None:
        find, note = self.finds.get(find_id), self.notes.finds.get(find_id)
        if find is None:
            find = note.find if note else None
        if find is None:
            return None
        page = self.page(find.source)
        search_id = note.search if note else ""
        if not search_id:
            found = self.notes.pages.get(find.source)
            search_id = found.found_by[0] if found and found.found_by else ""
        question = self.notes.questions.get(note.question) if note else None
        order_ids = [*find.about, *(question.orders if question else [])]
        return {
            "id": find.id,
            "fact": find.fact,
            "quote": find.quote,
            "page": page,
            "search": self.search(search_id),
            "question": {"id": question.id, "text": question.text} if question else None,
            "orders": self.orders(order_ids),
        }

    def evidence(self, numbers: Iterable[str]) -> list[dict[str, Any]]:
        """What each number a line rests on stands for."""
        out: list[dict[str, Any]] = []
        for n in dict.fromkeys(numbers):
            if found := self.find(n):
                out.append({"find": found})
                continue
            record = self.records.get(n)
            if isinstance(record, LayoutReference):
                out.append(
                    {
                        "layout": {
                            "id": n,
                            "screen": record.screen,
                            "mark": record.mark,
                            "page": self.page(record.source) if record.source else None,
                        }
                    }
                )
                out += self.evidence(record.finds)
            elif n in self.sources:
                out.append({"page": self.page(n)})
            elif record is not None or n in self.notes.orders:
                out.append({"order": {"id": n, "name": self.name(n)}})
            else:
                out.append({"order": {"id": n, "name": "a number of the app's package"}})
        return out

    def near(self, address: str) -> list[str]:
        known = [*self.records, *(a for a, _ in all_lines(self.book))]
        head = address.split(".")[0]
        return difflib.get_close_matches(
            address, known, n=3, cutoff=0.5
        ) or difflib.get_close_matches(head, list(self.records), n=3, cutoff=0.3)


def _line_data(address: str, line: Line) -> dict[str, Any]:
    return {
        "address": address,
        "text": line.text,
        "mark": line.mark,
        "rests_on": list(line.rests_on),
    }


def trail_of(book: ResearchBook, notes: Notes, address: str) -> dict[str, Any]:
    """The whole way back of an address. Raises ``Unknown`` with near matches."""
    trail = _Trail(book, notes)
    head = address.strip()
    data: dict[str, Any] = {
        "address": head,
        "title": "",
        "lines": [],
        "evidence": [],
        "searches": [],
    }
    if head in notes.questions:
        q = notes.questions[head]
        data["title"] = f"question {head}: {q.text}"
        data["evidence"] = [{"order": o} for o in trail.orders(q.orders)]
        data["searches"] = [
            trail.search(s.id) for s in notes.searches.values() if head in s.questions
        ]
        return data
    if head in notes.searches:
        s = notes.searches[head]
        data["title"] = f"search {head}: {s.query} ({s.service}, {s.family})"
        data["evidence"] = [{"order": o} for o in trail.orders(s.orders)]
        data["evidence"] += [
            {"find": trail.find(f.find.id)} for f in notes.finds.values() if f.search == head
        ]
        return data
    try:
        node = at(book, head)
    except KeyError as exc:
        near = trail.near(head)
        hint = f" Near: {', '.join(near)}." if near else ""
        raise Unknown(f"{exc.args[0]}.{hint}") from None
    record = trail.records.get(head.split(".")[0])
    if head in trail.finds:
        data["title"] = f"find {head}"
        data["evidence"] = trail.evidence([head])
        return data
    if head in trail.sources:
        data["title"] = f"page {head}"
        data["evidence"] = [{"page": trail.page(head)}]
        data["evidence"] += [{"find": trail.find(f.id)} for f in book.finds if f.source == head]
        page = notes.pages.get(head)
        found_by = page.found_by if page else []
        data["searches"] = [x for s in found_by if (x := trail.search(s))]
        return data
    lines = list(lines_of(node, head)) if isinstance(node, BaseModel) else []
    if isinstance(node, list):
        lines = [
            x
            for n, item in enumerate(node, 1)
            if isinstance(item, BaseModel)
            for x in lines_of(item, f"{head}.{n}")
        ]
    name = str(getattr(record, "name", "") or getattr(record, "title", "")) if record else ""
    data["title"] = f"{head} {name}".strip()
    data["lines"] = [_line_data(a, x) for a, x in lines]
    rests = [n for _, x in lines for n in x.rests_on]
    if isinstance(node, LayoutReference):
        rests = [head]
    data["evidence"] = trail.evidence(rests)
    if record is not None:
        data["searches"] = [
            trail.search(s.id) for s in notes.searches.values() if head.split(".")[0] in s.orders
        ]
    return data


def _show(entry: dict[str, Any]) -> list[str]:
    if f := entry.get("find"):
        page = f["page"]
        out = [f"  {f['id']}: {clean(f['fact'])}", f'    quote: "{clean(f["quote"])}"']
        out.append(
            f"    page {page['id']}: {clean(page['url'])} ({clean(page['date']) or 'no date'})"
        )
        if s := f["search"]:
            out.append(f"    search {s['id']}: {clean(s['query'])} [{clean(s['service'])}]")
        if q := f["question"]:
            out.append(f"    question {q['id']}: {clean(q['text'])}")
        if f["orders"]:
            out.append(
                "    order " + "; ".join(f"{o['id']} {clean(o['name'])}" for o in f["orders"])
            )
        return out
    if y := entry.get("layout"):
        page = y["page"]
        where = f" from page {page['id']}: {clean(page['url'])}" if page else ""
        return [f"  {y['id']}: layout of {clean(y['screen'])} ({y['mark']}){where}"]
    if p := entry.get("page"):
        return [
            f"  page {p['id']}: {clean(p['url'])} ({clean(p['date']) or 'no date'}) {clean(p['title'])}"
        ]
    o = entry["order"]
    return [f"  {o['id']}: {clean(o['name'])}"]


def why_text(data: dict[str, Any]) -> str:
    out = [clean(data["title"])]
    for x in data["lines"]:
        rests = f" rests on {', '.join(x['rests_on'])}" if x["rests_on"] else ""
        out.append(f"{x['address']}: {clean(x['text'])} [{MARKS[x['mark']]}]{rests}")
    if data["lines"] and not any(x["rests_on"] for x in data["lines"]):
        out.append("No page stands behind this: it is what is usual for this kind of app.")
    if data["evidence"]:
        out += ["", "Behind it:"]
        for entry in data["evidence"]:
            out += _show(entry)
    searches = [s for s in data["searches"] if s]
    if searches:
        out += ["", "Searches for it:"]
        out += [f"  {s['id']}: {clean(s['query'])} [{clean(s['service'])}]" for s in searches]
    return "\n".join(out)


def why(run: Path, address: str) -> str:
    """From an address or a number of the book to its finds, pages, searches, questions and orders."""
    try:
        return why_text(trail_of(read_book(run), load_notes(run), address))
    except Unknown as exc:
        return str(exc.args[0])
