"""Takes out of a book what is still wrong after the one repair. Nothing disappears silently: every change is counted and
stands in the gaps of the book, in plain words."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel

from mde_research_agent.book import colour
from mde_research_agent.book.checks import Problem
from mde_research_agent.book.loose import checks, sentences
from mde_research_agent.book.writing import text_of
from mde_research_agent.domain import book as b

_STEP = re.compile(r"(\w+)|\[(\d+)\]")


@dataclass
class Notes:
    """What was changed, by the record it was changed in."""

    taken: dict[str, list[str]] = field(default_factory=dict)
    lines: list[str] = field(default_factory=list)

    def add(self, root: str, code: str) -> None:
        self.taken.setdefault(root, []).append(code)

    def as_gaps(self, names: dict[str, str]) -> list[str]:
        out = []
        for root, codes in self.taken.items():
            why = "; ".join(str(checks()["codes"][c]["taken"]) for c in dict.fromkeys(codes))
            name = f"{root} {names.get(root, '')}".strip()
            out.append(
                f"{name}: taken out or changed by the final check, {len(codes)} in all ({why})."
            )
        return [*self.lines, *out]


# ------------------------------------------------------------------------------------------------- finds that must go
def drop_finds(book: b.Book, gone: Iterable[str]) -> int:
    """Takes these finds out of the book, with every line that stood only on them. Returns how many lines went."""
    bad = set(gone)
    book.finds = [f for f in book.finds if f.id not in bad]
    count = 0

    def clean(node: Any) -> bool:
        """Cleans a record in place; False when it cannot stay."""
        nonlocal count
        if isinstance(node, b.Side) and node.find in bad:
            return False
        for name in ("finds", "borrows"):
            before = getattr(node, name, None)
            if before and bad & set(before):
                rest = [k for k in before if k not in bad]
                setattr(node, name, rest)
                counted = isinstance(node, b.ReviewPoint) and node.reviews > 0
                if not rest and isinstance(node, (b.Line, b.AppFeature)) and not counted:
                    count += 1
                    return False
        for name in type(node).model_fields:
            value = getattr(node, name)
            if isinstance(value, list):
                kept = [x for x in value if not isinstance(x, BaseModel) or clean(x)]
                if len(kept) != len(value):
                    setattr(node, name, kept)
            elif isinstance(value, BaseModel) and not clean(value):
                _empty(node, name)
        if isinstance(node, b.AppWay):
            return bool(node.steps)
        if isinstance(node, b.Contradiction):
            return len(node.sides) >= 2
        return not (isinstance(node, b.Offer) and not node.why.text)

    for name in type(book).model_fields:
        value = getattr(book, name)
        if name in ("finds", "sources", "not_found"):
            continue
        if isinstance(value, list):
            kept = [x for x in value if not isinstance(x, BaseModel) or clean(x)]
            setattr(book, name, kept)
        elif isinstance(value, BaseModel):
            clean(value)
    return count


def _empty(node: BaseModel, name: str) -> None:
    """A field that must hold a line says that nothing is known; every other one becomes empty."""
    if type(node).model_fields[name].is_required():
        text = "" if isinstance(node, b.Offer) else text_of("not_known")
        setattr(node, name, b.Line(text=text, mark="usual"))
    else:
        setattr(node, name, None)


# ------------------------------------------------------------------------------------------------------ single lines
def _find(node: Any, path: str) -> list[tuple[Any, str | int]]:
    """Every step of an address as (holder, key): ``ways[0].steps[1]`` ends with (the list of steps, 1)."""
    out: list[tuple[Any, str | int]] = []
    for word, at in _STEP.findall(path):
        key: str | int = word or int(at)
        out.append((node, key))
        node = getattr(node, key) if isinstance(key, str) else node[key]
    return out


class _Cutter:
    """Collects what must go and takes it out at the end, so that no address moves while others are still looked up."""

    def __init__(self) -> None:
        self.lists: dict[int, tuple[list[Any], set[int]]] = {}
        self.fields: list[tuple[BaseModel, str]] = []

    def cut(self, root: BaseModel, path: str) -> bool:
        """The smallest thing that can go: an extra field of a line, or the whole line. False when the root itself must go."""
        steps = _find(root, path)
        while steps:
            holder, key = steps.pop()
            if isinstance(key, int):
                self.lists.setdefault(id(holder), (holder, set()))[1].add(key)
                return True
            info = type(holder).model_fields[key]
            value = getattr(holder, key)
            if isinstance(value, b.Line) and not isinstance(holder, b.Offer):
                self.fields.append((holder, key))
                return True
            if isinstance(value, (str, list)) and not info.is_required():
                self.fields.append((holder, key))
                return True
        return False

    def run(self) -> None:
        for holder, key in self.fields:
            value = getattr(holder, key)
            if isinstance(value, b.Line):
                _empty(holder, key)
            else:
                setattr(holder, key, [] if isinstance(value, list) else "")
        for items, places in self.lists.values():
            items[:] = [x for i, x in enumerate(items) if i not in places]


def take_out(book: b.Book, problems: Sequence[Problem], notes: Notes) -> None:
    """Everything that is still wrong, record by record."""
    cutter, gone = _Cutter(), set[str]()
    records = _records(book)
    for p in problems:
        rec = records.get(p.root)
        if p.code in ("quote", "no_sheet", "missing_step", "few_layouts", "few_directions"):
            continue  # no line to take out: named by the caller
        if rec is None or p.code in ("contrast", "colour_form", "dark", "typeface"):
            continue
        if p.code == "unknown_number":
            _strip_numbers(book, rec, p.path)
        elif p.code == "seen_without_picture" and isinstance(rec, b.LayoutRef):
            rec.mark = "described" if rec.finds or rec.page else "basic"
        elif p.sentence and _shorter(rec, p):
            pass  # the rest of the line stays
        elif _whole(rec, p) or not cutter.cut(rec, p.path):
            gone.add(p.root)
        notes.add(p.root, p.code)
    cutter.run()
    _look(book, problems, notes)
    _forget(book, gone)
    for sheet in (*book.features, *book.journeys):
        sheet.ways = [w for w in sheet.ways if w.steps]


def _shorter(rec: BaseModel, p: Problem) -> bool:
    """Takes one sentence out of a line that has others; False when nothing would be left of it."""
    holder: Any = rec
    key: str | int = ""
    if p.path:
        holder, key = _find(rec, p.path)[-1]
    target = holder if not p.path else holder[key] if isinstance(key, int) else getattr(holder, key)
    if isinstance(target, b.Line):
        holder, key, target = target, "text", target.text
    if not isinstance(target, str) or not isinstance(key, str):
        return False
    parts = sentences(target)
    if p.sentence not in parts or len(parts) == 1:
        return False
    del parts[len(parts) - 1 - parts[::-1].index(p.sentence)]  # a repeated one: the later goes
    setattr(holder, key, " ".join(parts))
    return True


def _whole(rec: BaseModel, p: Problem) -> bool:
    """The record goes as a whole: a layout reference nobody can use, or a problem without an address inside it."""
    return not p.path or (isinstance(rec, b.LayoutRef) and p.code in ("thin_layout", "zones"))


def _records(book: b.Book) -> dict[str, BaseModel]:
    """As ``checks.roots``, but the records themselves: a line of the summary stands under its address in the book."""
    from mde_research_agent.book.checks import roots

    return {**dict(roots(book)), "look": book.look}


def _strip_numbers(book: b.Book, rec: BaseModel, path: str) -> None:
    finds, ys = {f.id for f in book.finds}, {y.id for y in book.layouts}
    steps = _find(rec, path)
    holder, key = steps[-1]
    known = finds if key == "finds" else ys if key == "references" else finds | ys
    setattr(holder, str(key), [k for k in getattr(holder, str(key)) if k in known])


def _look(book: b.Book, problems: Sequence[Problem], notes: Notes) -> None:
    """Directions: a weak text colour is moved until it can be read, a wrong typeface goes, a dark look the user refused goes.
    A direction that has no palette or no typeface left is no complete direction any more."""
    kept = []
    for d in book.look.directions:
        mine = [p for p in problems if p.root == d.id]
        faces = {int(m[1]) for p in mine if p.code == "typeface" and (m := re.search(r"\[(\d+)\]", p.path))}  # fmt: skip
        d.typefaces = [t for i, t in enumerate(d.typefaces) if i not in faces]
        light: b.Palette | None = d.light
        for p in mine:
            if p.code == "dark":
                d.dark = None
            elif p.code in ("contrast", "colour_form") and p.path == "dark" and d.dark:
                d.dark = colour.mended(d.dark)
            elif p.code in ("contrast", "colour_form") and light:
                light = colour.mended(light)
            else:
                continue
            notes.add(d.id, p.code)
        notes.taken.setdefault(d.id, []).extend("typeface" for _ in faces)
        if not notes.taken[d.id]:
            del notes.taken[d.id]
        if light and d.typefaces:
            d.light = light
            kept.append(d)
        else:
            notes.lines.append(f"The direction {d.id} {d.name} was taken out: without a readable palette and a typeface it is not complete.")  # fmt: skip
    book.look.directions = kept


def _forget(book: b.Book, gone: set[str]) -> None:
    """Records that go as a whole, and every place that names them."""
    if not gone:
        return
    book.summary = [x for i, x in enumerate(book.summary) if f"summary[{i}]" not in gone]
    book.contradictions = [
        x for i, x in enumerate(book.contradictions) if f"contradictions[{i}]" not in gone
    ]
    book.layouts = [y for y in book.layouts if y.id not in gone]
    book.offers = [e for e in book.offers if e.id not in gone]
    book.look.directions = [d for d in book.look.directions if d.id not in gone]
    for _, node in b.walk(book):
        for name in ("references", "borrows"):
            value = getattr(node, name, None)
            if value and gone & set(value):
                setattr(node, name, [k for k in value if k not in gone])
