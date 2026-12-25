"""Check 7: one thing has one name, and everybody uses it. Where a value on a screen comes from is check 3; which server call
a button uses and which errors it handles is check 2. Here stands everything else that mentions a name."""

from __future__ import annotations

import json
import re
from collections.abc import Iterable, Iterator

from .book import Book
from .calculator import CannotCalculate, names_in
from .checking import CheckInput, Finding
from .checks_base import order_of
from .names import collect, doubles
from .screens import Action, ScreenWorks
from .spelling import alike, shape_of, values_of
from .works import DataField, Decision, Route, Thing

PLACEHOLDER = re.compile(r"\bNEW-\d+\b")
_CALL_OF = {
    "thing": "things",
    "field": "things",
    "state": "things",
    "route": "ways",
    "param": "ways",
    "shared": "ways",
    "shared_field": "ways",
    "operation": "operations",
    "error": "operations",
    "component": "patterns",
    "action": "screen_works",
}


def _hole(where: str, what: str, fix: str, order: str) -> Finding:
    return Finding(check=7, where=where, what=what, fix=fix, order=order)


def only_known_names(ci: CheckInput) -> list[Finding]:
    book = ci.book
    return [
        *_two_names(book),
        *_things(book),
        *_calls(book),
        *_ways(book),
        *(f for w in book.works for f in _sheet(book, w)),
        *_messages(book),
        *_components(book),
        *_left_over(book),
        *_leads_nowhere(book),
    ]


# ------------------------------------------------------------------------------------------------- one name, one thing
def _two_names(book: Book) -> Iterator[Finding]:
    names = collect(book)
    owners = {(n.kind, n.name): n.owner for n in names}
    for twice in doubles(names):
        kind, _, name = twice.partition(" ")
        owner = owners[(kind, name)]  # type: ignore[index]
        at = name if kind == "operation" else owner
        yield _hole(owner or name, f"The {kind} {name} stands for two things.", "Give one of them another name.", f"{_CALL_OF[kind]}:{at}")  # fmt: skip
    seen: dict[tuple[str, str, str], str] = {}
    for n in names:
        if n.kind not in ("thing", "field", "shared", "operation", "component"):
            continue
        first = seen.setdefault((n.kind, n.owner if n.kind == "field" else "", alike(n.name)), n.name)  # fmt: skip
        if first != n.name:
            at = n.name if n.kind == "operation" else n.owner
            yield _hole(n.owner or n.name, f"{first} and {n.name} are two spellings of one name.", "Keep one of them.", f"{_CALL_OF[n.kind]}:{at}")  # fmt: skip
    labels: dict[str, Thing] = {}
    for t in book.things:
        first = labels.setdefault(t.label.strip().casefold(), t)
        if t.label.strip() and first is not t:
            yield _hole(t.id, f"{first.name} and {t.name} are both “{t.label}”.", "One thing has one name: join them, or say what tells them apart.", f"things:{t.id}")  # fmt: skip
    addresses: dict[tuple[str, str], str] = {}
    for o in book.operations:
        first = addresses.setdefault((o.method, shape_of(o.path)), o.name)
        if first != o.name:
            yield _hole(o.name, f"{first} and {o.name} are one server call: {o.method} {o.path}.", "Keep one name for it.", f"operations:{o.name}")  # fmt: skip


# ----------------------------------------------------------------------------------------------------- things and calls
def _field(book: Book, ref: str) -> bool:
    head, _, last = ref.partition(".")
    thing = next((t for t in book.things if t.name == head), None)
    if thing is None:
        return False
    return not last or last in {f.name for f in thing.fields}


def _things(book: Book) -> Iterator[Finding]:
    known = {t.name for t in book.things}
    # Appendix-like partial books hold only the things they need: a name nobody wrote a record for is no fault there
    whole = not book.meta.only
    for t in book.things:
        order = f"things:{t.id}"
        for f in t.fields:
            if f.refers_to and f.refers_to not in known and whole:
                yield _hole(f.id, f"{t.name}.{f.name} refers to {f.refers_to}, which is no thing of this app.", f"The things: {', '.join(sorted(known))}.", order)  # fmt: skip
            if f.type == "reference" and not f.refers_to:
                yield _hole(f.id, f"{t.name}.{f.name} is a reference, but nobody says to what.", "Name the thing in refers_to.", order)  # fmt: skip
            for name in _unknown_in(book, t, f):
                yield _hole(f.id, f"{t.name}.{f.name} is worked out with {name}, which is no field.", "Use fields of this thing, or fields of a thing it refers to.", order)  # fmt: skip


def _unknown_in(book: Book, t: Thing, f: DataField) -> list[str]:
    """Names of a formula nobody can look up. A formula in words is no arithmetic and is left alone."""
    try:
        names = names_in(f.formula) if f.formula else []
    except CannotCalculate:
        return []
    fields = {x.name: x for x in t.fields}
    out: list[str] = []
    for name in names:
        head, _, rest = name.partition(".")
        if _field(book, name) and rest:
            continue
        own = fields.get(head)
        inner = book.thing(own.refers_to) if own and own.refers_to else None
        if own is None or (rest and inner and rest.partition(".")[0] not in {x.name for x in inner.fields}):  # fmt: skip
            out.append(name)
    return out


def _calls(book: Book) -> Iterator[Finding]:
    calls = {o.name for o in book.operations}
    for o in book.operations:
        order = f"operations:{o.name}"
        for r in o.reloads:
            if r not in calls:
                yield _hole(o.name, f"{o.name} makes {r} old, which is no server call.", "Name a server call of the name book.", order)  # fmt: skip
        for v in (*o.ins, *o.outs):
            if v.ref and not _field(book, v.ref):
                yield _hole(o.name, f"The value {v.name} of {o.name} is said to be {v.ref}, which is no field.", "Name a field of a thing, or leave ref empty and say what it means.", order)  # fmt: skip


# --------------------------------------------------------------------------------------------------------------- ways
def _ways(book: Book) -> Iterator[Finding]:
    shared = {s.name for s in book.shared}
    for r in book.routes:
        if not book.in_scope(r.id):
            continue
        for s in r.works_on:
            if s not in shared:
                yield _hole(r.id, f"{r.id} starts from {s}, which is no shared state.", f"The shared state: {', '.join(sorted(shared)) or 'none'}.", f"ways:{r.id}")  # fmt: skip
        for v in values_of(r.path):
            if v not in {p.name for p in r.needs}:
                yield _hole(r.id, f"The address {r.path} holds {v}, but {r.id} does not say what it is.", "Describe the value.", f"ways:{r.id}")  # fmt: skip


def _handed(rows: Iterable[str]) -> dict[str, str]:
    return {x.partition("=")[0].strip(): x.partition("=")[2].strip() for x in rows if x.strip()}


def _takes(r: Route) -> set[str]:
    return {p.name for p in r.needs} | set(values_of(r.path))


def _hand_over(book: Book, w: ScreenWorks, a: Action, order: str) -> Iterator[Finding]:
    """What one screen hands over and the next one waits for are the same words. What goes into shared state is found there
    by the next screen: no value of its address."""
    fields = {f"{s.name}.{f.name}" for s in book.shared for f in s.fields}
    fields |= {s.name for s in book.shared}
    for to, rows in (
        (a.leads_to, a.hands_over),
        *((x.leads_to, x.hands_over) for x in a.other_ways),
    ):
        target = next((r for r in book.routes if r.id == to), None)
        if target is not None and to != w.id:
            given = {k: v for k, v in _handed(rows).items() if k not in fields}
            yield from _fits(a, target, given, order)


def _fits(a: Action, target: Route, given: dict[str, str], order: str) -> Iterator[Finding]:
    for name in given:
        if name not in _takes(target):
            has = ", ".join(sorted(_takes(target))) or "none"
            yield _hole(a.id, f"“{a.label}” hands {name} over to {target.id}, which takes no such value.", f"Its values: {has}.", order)  # fmt: skip
    for p in target.needs:
        if p.required and p.name not in given:
            yield _hole(a.id, f"“{a.label}” opens {target.id}, which needs {p.name}, but does not hand it over.", f"Write {p.name}= and where the value comes from.", order)  # fmt: skip


def _sheet(book: Book, w: ScreenWorks) -> Iterator[Finding]:
    order = f"screen_works:{w.id}"
    calls = {o.name for o in book.operations}
    shared = {s.name: {f.name for f in s.fields} for s in book.shared}
    rules = {r.id for r in book.rules}

    def on_phone(name: str) -> bool:
        head, _, last = name.strip().partition(".")
        return head in shared and (not last or last.partition(".")[0] in shared[head])

    for a in w.actions:
        for name in a.reloads:
            if name.partition(".")[0] not in calls and not on_phone(name):
                yield _hole(a.id, f"“{a.label}” loads {name} again, which is no server call.", "Name a server call of the name book.", order)  # fmt: skip
        for name in a.empties:
            if not on_phone(name):
                yield _hole(a.id, f"“{a.label}” empties {name}, which is no shared state.", f"The shared state: {', '.join(sorted(shared)) or 'none'}.", order)  # fmt: skip
        yield from _hand_over(book, w, a, order)
    for i in w.inputs:
        if i.writes and not on_phone(i.writes) and not _field(book, i.writes):
            yield _hole(i.id, f"What is typed in {i.id} goes to {i.writes}, which does not exist.", "Name a field of shared state, or leave it empty when it is only sent.", order)  # fmt: skip
    for r in w.rules:
        if r not in rules:
            yield _hole(w.id, f"{w.id} holds {r}, which is no rule of this app.", "Name a rule that exists.", order)  # fmt: skip


# --------------------------------------------------------------------------------------- messages, paths, components
def _messages(book: Book) -> Iterator[Finding]:
    routes = {r.id: r for r in book.routes}
    screens = {b.id for b in book.briefs}
    for m in book.messages:
        order = f"messages:{m.id}"
        if m.opens and m.opens not in screens:
            yield _hole(m.id, f"{m.id} opens {m.opens}, which is no screen.", "Name a screen of the app.", order)  # fmt: skip
        target = routes.get(m.opens)
        if target is None or not book.in_scope(m.opens):
            continue
        given = _handed(m.with_values)
        for name, source in given.items():
            if name not in _takes(target):
                yield _hole(m.id, f"{m.id} hands {name} over to {target.id}, which takes no such value.", f"Its values: {', '.join(sorted(_takes(target))) or 'none'}.", order)  # fmt: skip
            if source and "." in source and not _field(book, source):
                yield _hole(m.id, f"{m.id} takes {name} from {source}, which is no field.", "Name a field of a thing.", order)  # fmt: skip
        for p in target.needs:
            if p.required and p.name not in given:
                yield _hole(m.id, f"{m.id} opens {target.id}, which needs {p.name}, but does not hand it over.", f"Write {p.name}= and the field it comes from.", order)  # fmt: skip
    for path in book.paths:
        for b in path.branches:
            if b.leads_to and b.leads_to not in screens:
                yield _hole(b.id, f"{b.id} leads to {b.leads_to}, which is no screen.", "Name a screen of the app.", f"paths:{path.id}")  # fmt: skip


def _components(book: Book) -> Iterator[Finding]:
    known = {c.name for c in book.components}
    for s in book.screen_looks:
        used = {p.component: x.id for x in s.layouts for z in x.zones for p in z.parts}
        for name, layout in sorted(used.items()):
            if name and name not in known:
                yield _hole(layout, f"{layout} uses {name}, which is no component of the name book.", "Use a component that exists, or ask for a new one.", f"screen_layouts:{s.id}")  # fmt: skip


def _left_over(book: Book) -> Iterator[Finding]:
    """A placeholder nobody replaced."""
    for part in ("things", "routes", "shared", "operations", "messages", "paths", "works", "screen_looks"):  # fmt: skip
        for x in getattr(book, part):
            text = json.dumps(x.model_dump(mode="json"), ensure_ascii=False)
            for name in sorted(set(PLACEHOLDER.findall(text))):
                yield _hole(x.id, f"{name} stands in {x.id}: a name that was asked for and never came.", "Put the name of the name book in its place.", order_of(part, x.id))  # fmt: skip


# a number of a record inside a sentence; the engine looks it up
_NUMBER = re.compile(r"\b(?:DEC|SCR|RUL|MSG|FLW|ENT|FTR)-\d{3}\b")


def _leads_nowhere(book: Book) -> Iterator[Finding]:
    """“As in DEC-502”, and the book has no DEC-502. A cut-out of a book leaves other records out on purpose, no decision."""
    known = {x.record for x in book.lines} | {f for b in book.briefs for f in b.features}
    for part in ("decisions", "briefs", "routes", "rules", "messages", "paths", "things"):
        known |= {x.id for x in getattr(book, part)}
    for part in ("things", "routes", "shared", "operations", "rules", "decisions", "everywhere", "messages", "paths", "works"):  # fmt: skip
        for x in getattr(book, part):
            text = json.dumps(x.model_dump(mode="json", exclude={"was"}), ensure_ascii=False)
            order = order_of(part, x.id)
            if isinstance(x, Decision) and x.decided_in == "screens":
                order = f"screen_works:{next((s for s in x.about if s.startswith('SCR-')), x.id)}"
            for number in sorted(set(_NUMBER.findall(text)) - known):
                if number.startswith("DEC-") or not book.meta.only:
                    yield _hole(x.id, f"{x.id} points to {number}, which is not in the book.", "Say here what it says, or name the record that holds it.", order)  # fmt: skip
