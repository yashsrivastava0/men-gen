"""The builder refuses a book in which a name leads nowhere (``harness/src/intake``: B6, B7, B8, B10, B12, B13, B15, B18 and
the check of its app model). Here stand the same questions, asked of the records before the book is printed: a book without
one of these findings is not refused for its names. ``tests/contract/test_book_reaches_harness.py`` holds the two sides together."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterable, Iterator

from .book import Book
from .checking import CheckInput, Finding
from .checks_screens import buttons_of, sources_of
from .checks_works import every_way
from .checks_works_names import only_known_names
from .screens import Action, ScreenWorks
from .spelling import RESERVED, shape_of

CHECK = 21
_SAFE = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")


def safe_name(name: str) -> bool:
    return _SAFE.fullmatch(name) is not None and name not in RESERVED


def _hole(where: str, what: str, fix: str, order: str) -> Finding:
    return Finding(check=CHECK, where=where, what=what, fix=fix, order=order)


def _head(text: str) -> str:
    return text.partition(".")[0].strip()


def intake_problems(book: Book) -> list[Finding]:
    """Everything the builder would stop at, each with the call that can mend it."""
    return [
        *_names(book),
        *(f for w in book.works for f in _sheet(book, w)),
        *_ids(book),
        *_words(book),
        *_rest(book),
    ]


def not_said_yet(ci: CheckInput) -> list[Finding]:
    """The same without what the checks 2, 3, 4 and 7 say already: nobody is asked twice."""
    said = {f.where for f in (*every_way(ci), *only_known_names(ci))}
    for w in ci.book.works:
        said |= {f.where for f in (*buttons_of(ci.book, w), *sources_of(ci.book, w))}
    return [f for f in intake_problems(ci.book) if f.where not in said]


# ------------------------------------------------------------------------------------------------ names and addresses
def _names(book: Book) -> Iterator[Finding]:
    groups: list[tuple[str, list[tuple[str, str]]]] = [
        ("screen", [(r.name, f"ways:{r.id}") for r in book.routes]),
        ("server call", [(o.name, f"operations:{o.name}") for o in book.operations]),
        ("thing", [(t.name, f"things:{t.id}") for t in book.things]),
        ("shared state", [(s.name, f"ways:{s.id}") for s in book.shared]),
        ("component", [(c.name, "patterns:") for c in book.components]),
        *((f"field of {t.name}", [(f.name, f"things:{t.id}") for f in t.fields]) for t in book.things),
        *((f"field of {s.name}", [(f.name, f"ways:{s.id}") for f in s.fields]) for s in book.shared),
    ]  # fmt: skip
    for kind, rows in groups:
        seen: set[str] = set()
        for name, order in rows:
            if not safe_name(name):
                yield _hole(name or kind, f"The {kind} “{name}” cannot be a name in code.", "Use letters, digits and _, and no word of the programming language.", order)  # fmt: skip
            if name.lower() in seen:
                yield _hole(name, f"Two of them are called {name}: {kind}.", "Give one of them another name.", order)  # fmt: skip
            seen.add(name.lower())
    for what, addresses in (
        ("screens", [(shape_of(r.path).lower(), r.id, f"ways:{r.id}") for r in book.routes]),
        ("server calls", [(f"{o.method} {shape_of(o.path).lower()}", o.name, f"operations:{o.name}") for o in book.operations]),
    ):  # fmt: skip
        first: dict[str, str] = {}
        for shape, name, order in addresses:
            if first.setdefault(shape, name) != name:
                yield _hole(name, f"The {what} {first[shape]} and {name} have one address.", "Give one of them another address.", order)  # fmt: skip


# --------------------------------------------------------------------------------------------------------- one sheet
def source_known(book: Book, works: ScreenWorks, source: str) -> bool:
    """Is this exactly a name the builder can follow? It reads the name alone and nothing beside it."""
    head, *rest = source.split(".")
    if head in ("fixed", "phone"):
        return True
    if head == "typed":
        return not rest or f"{works.id}.{rest[0]}" in {i.id for i in works.inputs}
    if head == "route":
        needs = [p.name for r in book.routes if r.id == works.id for p in r.needs]
        return not rest or rest[0] in needs
    shared = next((s for s in book.shared if s.name == head), None)
    if shared is not None:
        return not rest or rest[0] in {f.name for f in shared.fields}
    op = book.operation(head)
    if op is None or not rest:
        return op is not None
    # the builder finds ``listChildren.next_task.title`` by itself, but not ``listChildren.title``
    return any(v.name == rest[0] and (not v.of or len(rest) > 1) for v in op.outs)


def _sheet(book: Book, w: ScreenWorks) -> Iterator[Finding]:
    order = f"screen_works:{w.id}"
    screens = {r.id for r in book.routes}
    shared = {s.name: {f.name for f in s.fields} for s in book.shared}

    def sources(where: str, rows: Iterable[str]) -> Iterator[Finding]:
        for s in rows:
            if not source_known(book, w, s):
                yield _hole(where, f"“{s}” is no source the builder can follow.", "Write only the name: <server call>.<value>, <shared state>.<field>, route., typed., phone. or fixed. When no call gives the value, ask for one in needs_names.", order)  # fmt: skip

    def on_phone(name: str) -> bool:
        head, _, field = name.partition(".")
        return head in shared and (not field or _head(field) in shared[head])

    for p in w.parts:
        yield from sources(p.id, p.sources)
    for i in w.inputs:
        if "." in i.writes and not on_phone(i.writes):
            yield _hole(i.id, f"{i.id} writes {i.writes}, which is no shared state.", "Name a field of shared state, or nothing.", order)  # fmt: skip
    leads = [(m.id, m.leads_to) for m in w.moments]
    for a in w.actions:
        leads += [(a.id, a.leads_to), *((a.id, o.leads_to) for o in a.other_ways), *((f.id, f.leads_to) for f in a.failures)]  # fmt: skip
        yield from sources(a.id, [x.comes_from for x in a.sends])
        handed = [x.partition("=") for x in (*a.hands_over, *(h for o in a.other_ways for h in o.hands_over))]  # fmt: skip
        # a word without a dot is a value that stands as it is
        yield from sources(a.id, [s.strip() for _, eq, s in handed if eq and re.match(r"[A-Za-z_]\w*\.", s.strip())])  # fmt: skip
        for name in [n.strip() for n, _, _ in handed if "." in n]:
            if not on_phone(name):
                yield _hole(a.id, f"“{a.label}” hands over {name}, which is no shared state.", "Name a value of the next screen or a field of shared state.", order)  # fmt: skip
        yield from _call(book, a, order)
        yield from _opens(book, w, a, order)
        for name in a.empties:
            if not on_phone(name):
                yield _hole(a.id, f"“{a.label}” empties {name}, which is no shared state.", "Name shared state.", order)  # fmt: skip
    for where, to in leads:
        if to and to not in screens:
            yield _hole(where, f"{where} leads to {to}, which is no screen.", "Name a screen that exists, or stay.", order)  # fmt: skip


def _call(book: Book, a: Action, order: str) -> Iterator[Finding]:
    for name in a.reloads:
        if book.operation(name) is None:
            yield _hole(a.id, f"“{a.label}” loads {name} again, which is no server call.", "Name a server call.", order)  # fmt: skip
    if not a.operation:
        return
    op = book.operation(a.operation)
    if op is None:
        yield _hole(a.id, f"“{a.label}” calls {a.operation}, which is no server call.", "A button calls one server call.", order)  # fmt: skip
        return
    known = {f"{v.of}.{v.name}" if v.of else v.name for v in op.ins}
    sent = [x.name for x in a.sends]
    for v in op.ins:
        if v.required and not v.of and v.name not in {_head(x) for x in sent}:
            yield _hole(a.id, f"{op.name} needs {v.name}, but “{a.label}” does not send it.", "Say where the value comes from.", order)  # fmt: skip
    for x in sent:
        if x not in known:
            yield _hole(a.id, f"“{a.label}” sends {x}, which {op.name} does not take.", f"It takes: {', '.join(sorted(known)) or 'nothing'}. Leave it out, or ask in needs_names for the value.", order)  # fmt: skip


def _opens(book: Book, w: ScreenWorks, a: Action, order: str) -> Iterator[Finding]:
    for to, rows in ((a.leads_to, a.hands_over), *((o.leads_to, [*o.hands_over, *a.hands_over]) for o in a.other_ways)):  # fmt: skip
        route = next((r for r in book.routes if r.id == to), None)
        given = {x.partition("=")[0].strip().rpartition(".")[2] for x in rows}
        for p in route.needs if route else []:
            if p.required and p.name not in given:
                yield _hole(a.id, f"“{a.label}” opens {to}, which needs {p.name}, but does not hand it over.", f"Write {p.name}= and where the value comes from.", order)  # fmt: skip


# ------------------------------------------------------------------------------------------- numbers, texts, the rest
def _ids(book: Book) -> Iterator[Finding]:
    rows: list[tuple[str, str]] = []
    for w in book.works:
        inner = (*w.parts, *w.inputs, *w.actions, *w.moments, *w.tests, *(f for a in w.actions for f in a.failures))  # fmt: skip
        rows += [(x.id, f"screen_works:{w.id}") for x in inner]
    for part in ("routes", "operations", "things", "rules", "messages", "paths", "people"):
        rows += [(x.id, "") for x in getattr(book, part)]
    count = Counter(n.lower() for n, _ in rows)
    for number, order in dict(rows).items():
        if not number or count[number.lower()] > 1:
            yield _hole(number or "an empty number", f"{number or 'An empty number'} stands for two records.", "Give one of them another key.", order)  # fmt: skip


def _words(book: Book) -> Iterator[Finding]:
    """Only once the texts are worded."""
    if not book.words:
        return
    named = {w.where for w in book.words}
    for w in book.works:
        rows = [*((p.id, p.says) for p in w.parts), *((a.id, a.label) for a in w.actions)]
        for number, text in rows:
            if text and number not in named:
                yield _hole(number, f"The text of {number} is in no list of texts.", "Word it.", f"words:{number}")  # fmt: skip
    first, *others = book.meta.languages or [book.meta.language]
    texts = {(x.language, x.key): x for x in book.words}
    for x in book.words:
        if x.language != first:
            continue
        for lang in others:
            other = texts.get((lang, x.key))
            if other is None or _values(other.text) != _values(x.text):
                yield _hole(x.where or x.key, f"The text {x.key} is missing in {lang} or has other values there.", "Write it with the same {placeholders}.", f"words:{x.key}")  # fmt: skip


def _values(text: str) -> set[str]:
    return set(re.findall(r"\{([^{}]+)\}", text))


def _rest(book: Book) -> Iterator[Finding]:
    screens, components = {r.id for r in book.routes}, {c.name for c in book.components}
    things, messages = {t.name for t in book.things}, {m.id for m in book.messages}
    for looks in book.screen_looks:
        works = next((w for w in book.works if w.id == looks.id), None)
        here = (
            {x.id for x in (*works.parts, *works.inputs, *works.actions)} if works else set[str]()
        )
        for x in looks.layouts:
            for p in (p for z in x.zones for p in z.parts):
                if (p.part and p.part not in here) or (
                    p.component and p.component not in components
                ):
                    yield _hole(x.id, f"{x.id} places {p.part or p.component}, which does not exist.", "Use the numbers of the sheet and the components of the name book.", f"screen_layouts:{looks.id}")  # fmt: skip
    for m in book.messages:
        if m.opens and m.opens not in screens:
            yield _hole(m.id, f"{m.id} opens {m.opens}, which is no screen.", "Name a screen.", f"messages:{m.id}")  # fmt: skip
    for path in book.paths:
        for to in (*(s.screen for s in path.steps), *(b.leads_to for b in path.branches)):
            if to and to not in screens:
                yield _hole(path.id, f"{path.id} goes to {to}, which is no screen.", "Name a screen.", f"paths:{path.id}")  # fmt: skip
    for t in book.things:
        states = {s.name for s in t.states}
        for f in t.fields:
            if f.refers_to and f.refers_to not in things:
                yield _hole(f.id, f"{f.id} refers to {f.refers_to}, which is no thing.", "Name a thing.", f"things:{t.id}")  # fmt: skip
        for move in t.moves:
            ends = [x for x in (move.frm, move.to) if states and re.fullmatch(r"\w+", x) and x not in states]  # fmt: skip
            if ends or (move.message.startswith("MSG-") and move.message not in messages):
                yield _hole(move.id, f"{move.id} names {', '.join(ends) or move.message}, which does not exist.", "Use the states and messages of the book.", f"things:{t.id}")  # fmt: skip
    for s in book.shared:
        for field in s.fields:
            if field.refers_to and field.refers_to not in things:
                yield _hole(s.id, f"{s.name}.{field.name} refers to {field.refers_to}, which is no thing.", "Name a thing.", f"ways:{s.id}")  # fmt: skip
    for row in book.pretend:
        if row.thing not in things:
            yield _hole(row.thing, f"Pretend data for {row.thing}, which is no thing.", "Use a thing of the book.", f"pretend_data:{row.thing}")  # fmt: skip
