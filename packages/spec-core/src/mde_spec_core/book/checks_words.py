"""Checks 14, 15, 16 and 18 (texts, invented facts, pretend data, empty sentences)."""

from __future__ import annotations

import re
from collections.abc import Iterator
from difflib import get_close_matches
from functools import cache
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel

from .book import Book, walk
from .checking import Check, CheckInput, Finding
from .checks_base import name_of, order_for, order_of
from .pretend import row_problems
from .texts import figures, placeholders, speaks, spoken, texts_of, told
from .works import Word

DATA = Path(__file__).parents[1] / "data"
# parts of the book that are no writing of ours
_NOT_WRITTEN = {"lines", "not_needed", "refused", "names", "name_requests", "research", "meta", "flags", "words", "pretend", "recipes", "schema_"}  # fmt: skip


@cache
def _yaml(name: str) -> dict[str, Any]:
    return yaml.safe_load((DATA / name).read_text(encoding="utf-8"))


# where a record says where it comes from, not what it says
_SOURCE_FIELDS = ("from_lines", "mark", "origin", "reason", "stand_in")


def _strings(value: Any) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, BaseModel):
        for name in type(value).model_fields:
            if name not in _SOURCE_FIELDS:
                yield from _strings(getattr(value, name))
    elif isinstance(value, dict):
        for x in value.values():
            yield from _strings(x)
    elif isinstance(value, list):
        for x in value:
            yield from _strings(x)


def _top(where: str) -> str:
    return where.partition(".")[0]


def _corpus(book: Book) -> str:
    """Everything a figure may come from: the package, the research sheets, the rules with their numbers examples, what is
    still open with its stand-in."""
    texts = [f"{x.case} {x.text} {x.reason}" for x in book.lines]
    texts += [r.text for r in book.research]
    for r in book.rules:
        texts += [r.text, r.exceptions, *r.figures, r.example.text, r.example.formula]
        texts += [r.example.expected, *r.example.inputs]
    for p in book.open_points:
        texts += [p.question, p.stand_in, p.answer, *[o.text for o in p.options]]
    texts += [
        x for d in book.decisions for x in (d.question, d.decision)
    ]  # settled with a reason: no invented figure
    return "\n".join(texts)


def _words(book: Book) -> list[Word]:
    return book.words or texts_of(book)


# --------------------------------------------------------------------------------------- 14 every text in every language
def every_text(ci: CheckInput) -> list[Finding]:
    book = ci.book
    first = book.meta.language
    others = [x for x in book.meta.languages if x != first]
    by_lang: dict[str, dict[str, Word]] = {}
    for w in _words(book):
        by_lang.setdefault(w.language, {})[w.key] = w
    drafts = texts_of(book)
    base = by_lang.get(first, {})
    keys = list(dict.fromkeys([*(w.key for w in drafts), *base]))
    where = {w.key: w.where for w in [*drafts, *base.values()]}
    now = {w.key: w.text for w in drafts}
    out: list[Finding] = []

    def add(key: str, what: str, fix: str) -> None:
        out.append(Finding(check=14, where=where.get(key) or key, what=what, fix=fix, order=f"words:{key}"))  # fmt: skip

    out += _said_by_paths(book)
    if not book.words:  # not written yet: the drafts are the first language
        for lang in others:
            if keys:
                add(keys[0], f"No text stands in the language {lang}.", "Write every text in it.")
        return out
    corpus = set(figures(_corpus(book)))
    for key in keys:
        mine = base.get(key)
        if mine is None:
            add(key, f"The text {key} has no words in {first}.", "Write it.")
            continue
        if mine.draft and mine.draft != now.get(key, mine.draft):
            add(key, f"The text {key} was worded from another sentence than the one that stands there now.", "Word it anew.")  # fmt: skip
        unknown = sorted(set(figures(mine.text)) - corpus) if book.lines else []
        if unknown:
            add(key, f"The text {key} holds the number {', '.join(unknown)}, which no rule or line of the package has.", "Use the figure of the rule, or a placeholder.")  # fmt: skip
        for lang in others:
            other = by_lang.get(lang, {}).get(key)
            if other is None or not other.text.strip():
                add(key, f"The text {key} is missing in {lang}.", f"Translate it into {lang}.")
                continue
            if placeholders(other.text) != placeholders(mine.text):
                add(key, f"The text {key} has other placeholders in {lang}: {placeholders(other.text)} instead of {placeholders(mine.text)}.", "Keep the same {placeholders}.")  # fmt: skip
            if figures(other.text) != figures(mine.text):
                add(key, f"The text {key} has other figures in {lang} than in {first}.", "Keep the figures.")  # fmt: skip
    return out


def _in_paths(book: Book) -> Iterator[tuple[str, str, str, str]]:
    """``(path, record, screen, text)``: what a path tells of a screen."""
    for p in book.paths:
        for n, s in enumerate(p.steps, 1):
            for text in (s.does, s.hands_over, s.worries):
                yield p.id, f"{p.id}, step {n}", s.screen, text
        for b in p.branches:
            left = p.steps[b.at - 1].screen if 0 < b.at <= len(p.steps) else ""
            for text in (b.case, b.way_out):
                yield p.id, b.id, b.leads_to or left, text


def _said_by_paths(book: Book) -> list[Finding]:
    """A path is written beside the screens. A sentence it quotes and no screen says would be built a second time."""
    texts: dict[str, list[str]] = {}
    for w in [*texts_of(book), *(w for w in book.words if w.language == book.meta.language)]:
        texts.setdefault(w.where[:7], []).append(w.text)
    known = [spoken(x) for rows in texts.values() for x in rows if speaks(x)]
    written = {w.id for w in book.works}
    out: list[Finding] = []
    for path, where, screen, text in _in_paths(book):
        for said in told(text) if screen in written else ():
            if any(k.fullmatch(said) for k in known):
                continue
            near = get_close_matches(said, texts.get(screen, []), 1, 0.3)
            fix = f"{screen} says “{near[0]}”: say that, if it is the same case." if near else "Say what happens, without a sentence of your own."  # fmt: skip
            out.append(Finding(check=14, where=where, what=f"{where} says “{said}”, and no screen says that.", fix=fix, order=f"paths:{path}"))  # fmt: skip
    return out


# ------------------------------------------------------------------------------------------------ 15 nothing invented
def _digits(text: str) -> str:
    return re.sub(r"\D", "", text)


def _shown(book: Book) -> Iterator[tuple[str, str, str]]:
    """``(part, number of the record, text)`` of every text a user could read."""
    for w in _words(book):
        yield "words", w.where or w.key, w.text
    ready = {(w.key, w.draft) for w in book.words}
    for w in (
        texts_of(book) if book.words else ()
    ):  # a sentence that has no words yet is shown as it is drafted
        if (w.key, w.text) not in ready:
            yield "words", w.where or w.key, w.text
    for o in book.offers:
        yield "offers", o.id, f"{o.what} {o.why}"
    page = book.page
    for text in (page.in_short, *page.will_be_built, *page.differs, *page.looks):
        yield "page", "PAGE", text
    for row in book.pretend:
        for text in _strings(row.values):
            yield "pretend", row.thing, text


def _marked(book: Book) -> set[str]:
    """Records that say themselves where a figure comes from: open (with a stand-in) or found."""
    return {n for n, rec in walk(book) if getattr(rec, "origin", "") in ("open", "found")}


def nothing_invented(ci: CheckInput) -> list[Finding]:
    book, data = ci.book, _yaml("book-example-values.yaml")
    signs = "|".join(re.escape(x) for x in data["money"])
    amount = re.compile(rf"(?<!\w)(?:(?:{signs})\s?\d[\d.,]*|\d[\d.,]*\s?(?:{signs}))(?!\w)")
    phone = re.compile(r"(?<![\w{])\+?\d[\d ()/-]{5,}\d(?![\w}])")
    # a record id is no phone number, though its end can be twelve digits long
    record_id = re.compile(r"\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b", re.IGNORECASE)
    mail = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+|https?://[^\s\"'<>)]+|\bwww\.[\w.-]+")
    streets = [re.compile(x, re.IGNORECASE) for x in data["address_patterns"]]
    corpus = _corpus(book)
    known, spoken, digits = set(figures(corpus)), corpus.casefold(), _digits(corpus)
    marked = _marked(book)
    out: dict[tuple[str, str], Finding] = {}

    def add(part: str, where: str, kind: str, value: str) -> None:
        out.setdefault(
            (where, value),
            Finding(
                check=15,
                where=where,
                what=f"The {kind} “{value}” stands in no line of the package and no research find.",
                fix="Leave it out, take the package's, or mark it open or as an example (example.com, a number kept for fiction).",  # fmt: skip
                order=order_of(part, where),
            ),
        )

    for part, where, text in _shown(book):
        if where in marked or _top(where) in marked:
            continue
        for m in mail.findall(text):
            host = m.split("@")[-1].split("//")[-1].split("/")[0].casefold().rstrip(".")
            if m.casefold() not in spoken and not any(host == d or host.endswith(d) for d in data["reserved_domains"]):  # fmt: skip
                add(part, where, "address", m)
        for m in phone.findall(record_id.sub(" ", text)):
            number = _digits(m)
            if len(number) < 7 or re.match(r"^\s*\d{4}-\d{2}-\d{2}", m) or number in digits:
                continue
            if not any(re.search(p, number) for p in data["reserved_phones"]):
                add(part, where, "phone number", m.strip())
        for rx in streets:
            for m in rx.finditer(text):
                if m[0].casefold() not in spoken and "example" not in text.casefold():
                    add(part, where, "street address", m[0])
        if part == "pretend":  # prices of pretend records are examples by what they are
            continue
        for m in amount.findall(text):
            if not set(figures(m)) <= known:
                add(part, where, "amount", m.strip())
    return [out[k] for k in sorted(out)]


# ------------------------------------------------------------------------------------------------------ 16 pretend data
def pretend_fits(ci: CheckInput) -> list[Finding]:
    book = ci.book
    if not book.pretend:
        return []
    things = {t.name: t for t in book.things}
    known: dict[str, set[str]] = {}
    for row in book.pretend:
        known.setdefault(row.thing, set()).add(str(row.values.get("id", "")))
    out: list[Finding] = []

    def add(thing: str, what: str) -> None:
        number = things[thing].id if thing in things else thing
        out.append(Finding(check=16, where=number, what=what, fix="Write records that fit the fields exactly.", order=f"pretend_data:{number}"))  # fmt: skip

    seen: set[tuple[str, str, str]] = set()
    for row in book.pretend:
        thing = things.get(row.thing)
        number = str(row.values.get("id", ""))
        if thing is None:
            add(row.thing, f"Pretend records of {row.thing}, which is no thing of the app.")
            continue
        if not number:
            add(row.thing, f"A {row.set} record of {row.thing} has no id.")
        elif (row.thing, row.set, number) in seen:
            add(row.thing, f"Two {row.set} records of {row.thing} are called {number}.")
        seen.add((row.thing, row.set, number))
        for problem in row_problems(thing, row.values, known, broken=row.set == "broken"):
            add(row.thing, f"{number or row.thing} ({row.set}): {problem}.")
    for t in book.things:
        if t.name not in known and any(book.in_scope(s) for s in t.screens):
            add(t.name, f"{t.name} has no pretend records.")
    return out


# ------------------------------------------------------------------------------------------- 18 repeated and empty text
def _written(book: Book) -> Iterator[tuple[str, str, str]]:
    """``(order, record, text)`` for everything the writers wrote."""
    for part in type(book).model_fields:
        if part in _NOT_WRITTEN:
            continue
        value = getattr(book, part)
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, BaseModel):
                top = name_of(part, item)
                for text in _strings(item):
                    yield order_for(part, item), top, text


def _norm(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.casefold()))


@cache
def _empty_words() -> re.Pattern[str]:
    words = sorted({w for rows in _yaml("book-empty-words.yaml")["phrases"].values() for w in rows})
    parts = [re.escape(w.rstrip("*")) + (r"\w*" if w.endswith("*") else "") for w in words]
    return re.compile(rf"(?<!\w)(?:{'|'.join(parts)})(?!\w)", re.IGNORECASE)


def no_empty_text(ci: CheckInput) -> list[Finding]:
    book = ci.book
    out: dict[tuple[str, str], Finding] = {}
    sentences: list[str] = []
    said = " ".join(x.text for x in book.lines).casefold()
    copied = " ".join(_norm(x.text) for x in book.lines)
    for order, where, text in _written(book):
        for m in _empty_words().finditer(text):
            if m[0].casefold() in said:
                continue  # the user's own word
            out.setdefault(
                (where, m[0].casefold()),
                Finding(
                    check=18,
                    where=where,
                    what=f"“{m[0]}” says nothing about this app: “{text[:160]}”.",
                    fix="Say what one sees or does instead.",
                    order=order,
                ),
            )
        for piece in re.split(r"(?<=[.!?])\s+|\n", text):
            norm = _norm(piece)
            if len(norm.split()) >= 7 and norm not in copied:  # the package's own words
                sentences.append(norm)
    found = [out[k] for k in sorted(out)]
    if len(sentences) >= 40:
        share = 1 - len(set(sentences)) / len(sentences)
        if share > ci.limits.repeated_sentences_max:
            found.append(Finding(check=18, where="records.json", severity="note", what=f"{share:.0%} of the longer sentences are repeated (allowed: {ci.limits.repeated_sentences_max:.0%})."))  # fmt: skip
    return found


CHECKS: dict[int, Check] = {
    14: every_text,
    15: nothing_invented,
    16: pretend_fits,
    18: no_empty_text,
}
