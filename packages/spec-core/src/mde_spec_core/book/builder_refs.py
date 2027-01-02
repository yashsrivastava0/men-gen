"""Check 24: the builder can follow every name. It refuses a book in which a rule, a call, a value, a jump or an element is
named that does not exist (its checks B7, B8, B10, B12, B13, B15, B18 and those of its app model).

:func:`lost_names` finds them all. Most come with a mend, so what the builder refuses and what code can settle stand on one
list: the writer is asked once, then :func:`mend_names` takes out what still leads nowhere and gives back what it did, so
that the book says it. A fault without a mend needs a person: the second yes is refused until it is gone."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass

from .book import Book
from .builder_calls import Mended, source_here
from .checking import Check, CheckInput, Finding
from .screens import Action, Mode, OtherWay, ScreenWorks, Send
from .spelling import values_of
from .texts import snake
from .works import Operation, SharedState, Value, Word

PASSES = 6  # a mend can open the next fault: a value taken out may be one the call needs
_NAME = re.compile(r"[A-Za-z_]\w*")
_ELEMENT = re.compile(r"SCR-[A-Z]?\d+\.\S+")
_FREE = ("fixed", "typed", "route", "phone", "")


@dataclass
class Fault:
    where: str
    what: str
    mend: Callable[[], str] | None = None  # says what it did
    order: str = ""


# ----------------------------------------------------------------------------------------------- what code only tidies up
def plain_names(book: Book) -> None:
    """What is meant is clear and only written in another form than the builder reads."""
    routes = {r.name for r in book.routes}
    for works in book.works:
        for box in works.inputs:
            first, *more = [x.strip() for x in re.split(r"[,;]|\band\b", box.writes) if x.strip()] or [""]  # fmt: skip
            # one input writes one value; the other is said beside it
            if more and _follows(book, first):
                box.writes = first
                box.kept = f"{box.kept.rstrip()} [also written: {', '.join(more)}]".lstrip()
        for a in works.actions:
            for way in (a, *a.other_ways):
                for n, line in enumerate(way.hands_over):
                    head, dot, rest = line.partition("=")[0].strip().partition(".")
                    if dot and head in routes and _shared(book, head) is None:
                        way.hands_over[n] = rest + line[len(line.partition("=")[0].rstrip()) :]


# -------------------------------------------------------------------------------------------------- does a name lead there
def _shared(book: Book, name: str) -> SharedState | None:
    return next((s for s in book.shared if s.name == name), None)


def _gives(book: Book, op: Operation, path: str) -> bool:
    """A call gives ``tasks.title`` when it has that value, or ``tasks``, or a list whose rows have it."""
    first, last = path.partition(".")[0], f".{path}"
    tops = {v.name for v in op.outs}
    if first in tops or any(f"{v.of}.{v.name}".endswith(last) for v in op.outs if v.of):
        return True
    rows = [t for v in op.outs if (t := book.thing(v.type)) is not None]
    return any(f.name == path for t in rows for f in t.fields)


def _follows(book: Book, source: str) -> bool:
    """A name in ``writes`` or ``hands_over``: words that are no name at all are read as words."""
    head, dot, rest = source.partition(".")
    if head in _FREE or not _NAME.fullmatch(head):
        return True
    if (op := book.operation(head)) is not None:
        return not rest or _gives(book, op, rest)
    if (kept := _shared(book, head)) is not None:
        return not rest or rest.partition(".")[0] in {f.name for f in kept.fields}
    return not dot


def _stands(book: Book, works: ScreenWorks, source: str) -> bool:
    """A source of a part or of a value a button sends: it has to be one."""
    head, *more = source.split(".")
    first = more[0] if more else ""
    if head in ("fixed", "phone"):
        return True
    if head == "typed":
        return not first or any(i.id == f"{works.id}.{first}" for i in works.inputs)
    if head == "route":
        route = next((r for r in book.routes if r.id == works.id), None)
        return not first or (route is not None and any(p.name == first for p in route.needs))
    if (kept := _shared(book, head)) is not None:
        return not first or any(f.name == first for f in kept.fields)
    op = book.operation(head)
    return op is not None and (not first or any(v.name == first for v in op.outs))


def _take_out(rows: list[str], name: str, said: str) -> Callable[[], str]:
    def mend() -> str:
        rows[:] = [x for x in rows if x != name]
        return said

    return mend


def _set(record: object, name: str, value: str, said: str) -> Callable[[], str]:
    def mend() -> str:
        setattr(record, name, value)
        return said

    return mend


# --------------------------------------------------------------------------------------------------------- the faults
def _rules(book: Book) -> Iterator[Fault]:
    known = {r.id for r in book.rules}
    holders = [(b.id, b.rules) for b in book.briefs]
    for w in book.works:
        holders += [(w.id, w.rules), *((p.id, p.rules) for p in w.parts), *((t.id, t.rules) for t in w.tests)]  # fmt: skip
    for where, rows in holders:
        for name in dict.fromkeys(x for x in rows if x not in known):
            yield Fault(where, f"{where} names the rule {name}, which does not exist.", _take_out(rows, name, f"{name} is no rule of this book. It is not named here any more."))  # fmt: skip
    calls = {o.name for o in book.operations}
    for r in book.rules:
        for name in [x for x in r.operations if x not in calls]:
            yield Fault(r.id, f"{r.id} names the server call {name}, which does not exist.", _take_out(r.operations, name, f"{name} is no server call. It is not named here any more."))  # fmt: skip


def _jumps(book: Book) -> Iterator[Fault]:
    routes = {r.id: r for r in book.routes}

    def lost(where: str, row: object, name: str, order: str) -> Iterator[Fault]:
        to = getattr(row, name)
        if to and to not in routes:
            yield Fault(where, f"{where} leads to {to}, which is no screen.", _set(row, name, "", f"{to} is no screen. One stays where one is."), order)  # fmt: skip

    for w in book.works:
        order = f"screen_works:{w.id}"
        for m in w.moments:
            yield from lost(m.id, m, "leads_to", order)
        for a in w.actions:
            for way in (a, *a.other_ways, *a.failures):
                yield from lost(a.id, way, "leads_to", order)
            for way in (a, *a.other_ways):
                yield from _handed(book, w, a, way, order)
    for m in book.messages:
        yield from lost(m.id, m, "opens", f"messages:{m.id}")
    buttons = {a.id for w in book.works for a in w.actions}
    written = {w.id for w in book.works}
    for p in book.paths:
        for s in p.steps:
            if s.screen not in routes:
                yield Fault(p.id, f"A step of the journey “{p.name}” stands on {s.screen or 'no screen'}, which does not exist.", None, f"paths:{p.id}")  # fmt: skip
            elif s.action and s.screen in written and s.action not in buttons:
                yield Fault(p.id, f"A step of the journey “{p.name}” uses {s.action}, which is no button.", _set(s, "action", "", f"{s.action} is no button. The step says in words what is done."), f"paths:{p.id}")  # fmt: skip
        for b in p.branches:
            yield from lost(b.id, b, "leads_to", f"paths:{p.id}")


def _handed(book: Book, w: ScreenWorks, a: Action, way: Action | OtherWay, order: str) -> Iterator[Fault]:  # fmt: skip
    route = next((r for r in book.routes if r.id == way.leads_to), None)
    needs = {p.name: p for p in route.needs} if route else {}
    for line in way.hands_over:
        name, eq, source = (x.strip() for x in line.partition("="))
        last = name.rpartition(".")[2]
        if "." in name and not _follows(book, name):
            keep = f"{last}{eq}{source}" if last in needs else ""
            said = f"{name} is no shared value. " + (f"It is handed over as {last}." if keep else "It is not handed over.")  # fmt: skip
            yield Fault(a.id, f"“{a.label}” hands over {name}, which is no shared value with this field.", _line(a, way, line, keep, said), order)  # fmt: skip
        elif not _follows(book, source or name):
            better = source_here(book, w, last) if last in needs else ""
            kept = _shared(book, name.partition(".")[0])
            words = kept is not None and any(f.name == last and f.type == "text" for f in kept.fields)  # fmt: skip
            better = better or ("fixed" if words else "")
            if not better and last in needs and needs[last].required:
                yield Fault(a.id, f"“{a.label}” hands over {line}, and {source or name} does not exist.", None, order)  # fmt: skip
                continue
            said = f"{source or name} does not exist. " + (f"{name} is now {better}." if better else f"{name} is not handed over.")  # fmt: skip
            yield Fault(a.id, f"“{a.label}” hands over {line}, and {source or name} does not exist.", _line(a, way, line, f"{name}={better}" if better else "", said), order)  # fmt: skip
    given = {x.partition("=")[0].strip().rpartition(".")[2] for x in (*a.hands_over, *way.hands_over)}  # fmt: skip
    for name, need in needs.items():
        if not need.required or name in given or route is None:
            continue
        what = f"“{a.label}” opens {route.id} without {name}, which {route.id} needs."
        if source := source_here(book, w, name):
            yield Fault(a.id, what, _add(way.hands_over, f"{name}={source}", f"{name} is handed over from {source}."), order)  # fmt: skip
        elif f":{name}" in route.path or f"{{{name}}}" in route.path:
            yield Fault(a.id, what, None, order)
        else:

            def without(need=need, name=name, to=route.id) -> str:  # type: ignore[no-untyped-def]
                need.required = False
                return f"Nothing here gives {name}. {to} opens without it and does what it says for a missing value."  # fmt: skip

            yield Fault(a.id, what, without, order)


def _line(a: Action, way: Action | OtherWay, old: str, new: str, said: str) -> Callable[[], str]:
    def mend() -> str:
        way.hands_over[:] = [x for line in way.hands_over for x in ([new] if line == old else [line]) if x]  # fmt: skip
        a.does = f"{a.does.rstrip()} [meant: {old}]"
        return said

    return mend


def _add(rows: list[str], line: str, said: str) -> Callable[[], str]:
    def mend() -> str:
        rows.append(line)
        return said

    return mend


def _calls(book: Book) -> Iterator[Fault]:
    for w in book.works:
        order = f"screen_works:{w.id}"
        for a in w.actions:
            op = book.operation(a.operation) if a.operation else None
            if a.operation and op is None:
                yield Fault(a.id, f"“{a.label}” calls {a.operation}, which is no server call.", None, order)  # fmt: skip
            for x in a.sends:
                if not _stands(book, w, x.comes_from):
                    better = source_here(book, w, x.name)

                    def other(a: Action = a, x=x, better: str = better) -> str:  # type: ignore[no-untyped-def]
                        was = x.comes_from
                        if better:
                            x.comes_from = better
                            return f"{was} does not exist. {x.name} now comes from {better}."
                        a.sends = [y for y in a.sends if y is not x]
                        return f"{was} does not exist. {x.name} is not sent."

                    yield Fault(a.id, f"“{a.label}” sends {x.name} from {x.comes_from}, which does not exist.", other, order)  # fmt: skip
            if op is None:
                continue
            known = {f"{v.of}.{v.name}" if v.of else v.name for v in op.ins}
            for x in [x for x in a.sends if x.name not in known]:

                def unsent(a: Action = a, x=x, call: str = op.name) -> str:  # type: ignore[no-untyped-def]
                    a.sends = [y for y in a.sends if y is not x]
                    return f"{call} does not take {x.name}. It is not sent."

                yield Fault(a.id, f"“{a.label}” sends {x.name}, which {op.name} does not take.", unsent, order)  # fmt: skip
            sent = [x.name for x in a.sends]
            for v in op.ins:
                if v.of or not v.required or any(s == v.name or s.startswith(f"{v.name}.") for s in sent):  # fmt: skip
                    continue
                what = f"{op.name} needs {v.name}, but “{a.label}” does not send it."
                yield Fault(a.id, what, _unsent(book, w, a, op, v), order)


def _unsent(book: Book, w: ScreenWorks, a: Action, op: Operation, v: Value) -> Callable[[], str] | None:  # fmt: skip
    """A value the call wants and the button has not."""
    kept = _shared(book, v.name)
    if kept is not None:

        def lift() -> str:  # the phone's shared value is no input: what stands in it is
            inside = [x for x in op.ins if x.of == v.name]
            there = {x.name for x in op.ins if not x.of}
            op.ins = [x for x in op.ins if x is not v and not (x.of == v.name and x.name in there)]
            for x in inside:
                x.of = ""
            new = [x.name for x in inside if x.name not in there and any(f.name == x.name for f in kept.fields)]  # fmt: skip
            for b in (b for y in book.works for b in y.actions if b.operation == op.name):
                b.sends += [Send(name=n, comes_from=f"{v.name}.{n}") for n in new if all(s.name != n for s in b.sends)]  # fmt: skip
            return f"{v.name} is a shared value of the phone, no input of {op.name}. {', '.join(x.name for x in inside) or 'Nothing'} of it is sent by itself."  # fmt: skip

        return lift
    if v.name in values_of(op.path):
        return None

    def free() -> str:
        v.required = False
        return f"Nothing on this screen gives {v.name}. {op.name} works without it."

    return free


def _screens(book: Book) -> Iterator[Fault]:
    elements = {x.id for w in book.works for x in (*w.parts, *w.inputs, *w.actions, *w.moments, *(f for a in w.actions for f in a.failures))}  # fmt: skip
    for w in book.works:
        order = f"screen_works:{w.id}"
        modes = {m.name for m in w.modes}

        def more(name: str, where: str, w: ScreenWorks = w) -> Callable[[], str]:
            def mend() -> str:
                if all(m.name != name for m in w.modes):
                    w.modes.append(Mode(name=name, when=f"as {where} says"))
                return f"The mode {name} had no line of its own. It has one now."

            return mend

        for p in w.parts:
            for x in [x for x in p.sources if not _stands(book, w, x) or not _follows(book, x)]:
                yield Fault(p.id, f"{p.id} shows {x}, which nothing gives.", _take_out(p.sources, x, f"Nothing gives {x}. The line is built without it."), order)  # fmt: skip
            for x in [x for x in p.modes if x not in modes]:
                yield Fault(p.id, f"{p.id} stands in the mode {x}, which the screen does not have.", more(x, p.id), order)  # fmt: skip
            if p.in_place_of.startswith("SCR-") and p.in_place_of not in elements:
                yield Fault(p.id, f"{p.id} stands in place of {p.in_place_of}, which does not exist.", _set(p, "in_place_of", "", f"{p.in_place_of} does not exist. It is not named here any more."), order)  # fmt: skip
        for i in w.inputs:
            if not _follows(book, i.writes):
                yield Fault(i.id, f"What is typed in {i.id} goes to {i.writes}, which does not exist.", _set(i, "writes", "", f"{i.writes} does not exist. What is typed stays on the screen and is sent with its button."), order)  # fmt: skip
        for a in w.actions:
            for x in [x for x in a.reloads if book.operation(x) is None]:
                yield Fault(a.id, f"“{a.label}” loads {x} again, which is no server call.", _take_out(a.reloads, x, f"{x} is no server call. It is not loaded again."), order)  # fmt: skip
            for x in a.empties:
                if _shared(book, x.partition(".")[0]) is None or not _follows(book, x):
                    yield Fault(a.id, f"“{a.label}” empties {x}, which is no shared value.", _take_out(a.empties, x, f"{x} is no shared value. It is not emptied."), order)  # fmt: skip
            for f in a.failures:
                if f.mode and f.mode not in modes:
                    yield Fault(f.id, f"{f.id} opens the mode {f.mode}, which the screen does not have.", more(f.mode, f.id), order)  # fmt: skip
        for x in w.reader_order:
            if _ELEMENT.fullmatch(x) and x not in elements:
                yield Fault(w.id, f"{w.id} reads {x} aloud, which does not exist.", _take_out(w.reader_order, x, f"{x} does not exist. It is not read aloud."), order)  # fmt: skip
        yield from _layouts(book, w)


def _layouts(book: Book, w: ScreenWorks) -> Iterator[Fault]:
    here = {x.id for x in (*w.parts, *w.inputs, *w.actions)}
    components = {c.name for c in book.components}
    for looks in book.screen_looks:
        if looks.id != w.id:
            continue
        for layout in looks.layouts:
            for placed in (x for z in layout.zones for x in z.parts):
                for name, known in (("part", here), ("component", components)):
                    said = getattr(placed, name)
                    if said and said not in known:
                        yield Fault(layout.id, f"{layout.id} places {said}, which does not exist.", _set(placed, name, "", f"{said} does not exist. The layout does not name it any more."), f"screen_layouts:{w.id}")  # fmt: skip


def _records(book: Book) -> Iterator[Fault]:
    things = {t.name: {f.name for f in t.fields} for t in book.things}
    messages = {m.id for m in book.messages}
    for holder, fields in [*((t.name, t.fields) for t in book.things), *((s.name, s.fields) for s in book.shared)]:  # fmt: skip
        for f in fields:
            if f.refers_to and f.refers_to not in things:
                yield Fault(f"{holder}.{f.name}", f"{holder}.{f.name} points to {f.refers_to}, which is no thing.", _set(f, "refers_to", "", f"{f.refers_to} is no thing. It points to nothing."), "")  # fmt: skip
    for t in book.things:
        states = {s.name for s in t.states}
        for m in t.moves:
            if m.message.startswith("MSG-") and m.message not in messages:
                yield Fault(t.id, f"{m.id} sends {m.message}, which does not exist.", _set(m, "message", "", f"{m.message} does not exist. It is not sent."), "")  # fmt: skip
            lost = [x for x in (m.frm, m.to) if states and re.fullmatch(r"\w+", x) and x not in states]  # fmt: skip
            if lost:

                def drop(t=t, m=m, lost=lost) -> str:  # type: ignore[no-untyped-def]
                    t.moves = [x for x in t.moves if x is not m]
                    return f"{t.name} has no state {lost[0]}. {m.id} is left out."

                yield Fault(t.id, f"{m.id} names the state {lost[0]}, which {t.name} does not have.", drop, f"things:{t.id}")  # fmt: skip
    taken: dict[tuple[str, str], str] = {}
    for op in book.operations:
        for side in (op.ins, op.outs):
            names = {v.name for v in side}
            for v in side:
                thing, dot, field = v.ref.partition(".")
                if v.ref and (thing not in things or (dot and field.partition(".")[0] not in things[thing])):  # fmt: skip
                    yield Fault(op.id, f"{v.name} of {op.name} stands for {v.ref}, which does not exist.", _set(v, "ref", "", f"{v.ref} does not exist. {v.name} of {op.name} stands for itself."), "")  # fmt: skip
                if v.of and v.of not in names:
                    yield Fault(op.id, f"{v.name} of {op.name} stands in {v.of}, which does not exist.", _set(v, "of", "", f"{v.of} does not exist. {v.name} of {op.name} stands by itself."), "")  # fmt: skip
                if v.with_error and v.with_error not in {e.code for e in op.errors}:
                    yield Fault(op.id, f"{v.name} of {op.name} comes with the error {v.with_error}, which does not exist.", _set(v, "with_error", "", f"{v.with_error} is no error of {op.name}."), "")  # fmt: skip
        for x in [x for x in op.reloads if book.operation(x) is None]:
            yield Fault(op.id, f"{op.name} makes {x} old, which is no server call.", _take_out(op.reloads, x, f"{x} is no server call. It is not loaded again."), "")  # fmt: skip
        address = (op.method, re.sub(r"\{[^}]+\}|:[^/]+", ":x", op.path.lower()).rstrip("/"))
        if address in taken:
            new = f"{op.path.rstrip('/')}/{snake(op.name)}"
            yield Fault(op.id, f"{op.name} and {taken[address]} both answer {op.method} {op.path}.", _set(op, "path", new, f"{op.name} has the address of {taken[address]}. It now has {new}."), "")  # fmt: skip
        taken.setdefault(address, op.name)


def _texts(book: Book) -> Iterator[Fault]:
    """Every sentence of the app has its text once, in every language."""
    languages = book.meta.languages
    if not book.words:  # the texts are written later
        return
    seen: set[tuple[str, str]] = set()
    for word in book.words:
        if (word.language, word.key) in seen:

            def once(word: Word = word) -> str:
                book.words[:] = [x for x in book.words if x is not word]
                return f"{word.key} stood there twice. The first text stays."

            yield Fault(word.key, f"The text {word.key} stands there twice.", once)
        seen.add((word.language, word.key))

    def write(key: str, text: str, where: str) -> Callable[[], str]:
        def mend() -> str:
            have = {(x.language, x.key) for x in book.words}
            book.words += [Word(key=key, language=n, text=text, where=where) for n in languages if (n, key) not in have]  # fmt: skip
            return f"{key} had no text in every language. It has the sentence of the sheet."

        return mend

    first = {x.key: x for x in reversed(book.words)}
    for key, word in first.items():
        if lacks := [n for n in languages if (n, key) not in seen]:
            yield Fault(key, f"The text {key} is missing in {', '.join(lacks)}.", write(key, word.text, word.where))  # fmt: skip
    named = {x.where for x in book.words}
    for w in book.works:
        route = next((r.name for r in book.routes if r.id == w.id), "")
        rows = [*((p.id, p.says) for p in w.parts), *((a.id, a.label) for a in w.actions)]
        for number, said in rows:
            if said and number not in named:
                key = f"{route}.{number.partition('.')[2]}"
                key = f"{key}_text" if key in first else key
                yield Fault(number, f"{number} says “{said}” and has no text.", write(key, said, number))  # fmt: skip
    for m in book.messages:
        if m.text_key and m.text_key not in first and m.text:
            yield Fault(m.id, f"{m.id} has no text {m.text_key}.", write(m.text_key, m.text, m.id))


def _code_names(book: Book) -> Iterator[Fault]:
    """Names that cannot stand in code, or twice: nobody but a writer can say which is meant."""
    groups = {
        "screen": [r.name for r in book.routes], "server call": [o.name for o in book.operations], "thing": [t.name for t in book.things],
        "shared value": [s.name for s in book.shared], "component": [c.name for c in book.components],
    }  # fmt: skip
    for kind, names in groups.items():
        low = [n.lower() for n in names]
        for name in dict.fromkeys(names):
            if not _NAME.fullmatch(name):
                yield Fault(name, f"The {kind} {name} has a name that cannot stand in code.")
            if low.count(name.lower()) > 1:
                yield Fault(name, f"The name {name} stands for two {kind}s.")
    for t in book.things:
        for f in t.fields:
            if not _NAME.fullmatch(f.name):
                yield Fault(f.id, f"The field {f.name} of {t.name} has a name that cannot stand in code.", None, f"things:{t.id}")  # fmt: skip
    paths = [re.sub(r":\w+", ":x", r.path) for r in book.routes]
    for path in sorted({p for p in paths if paths.count(p) > 1}):
        yield Fault(path, f"Two screens have the address {path}.")


_FAULTS = (_rules, _records, _calls, _jumps, _screens, _texts, _code_names)


def lost_names(book: Book) -> list[Fault]:
    """Everything the builder refuses because a name leads nowhere. Nothing is changed."""
    return [fault for find in _FAULTS for fault in find(book)]


def mend_names(book: Book) -> Mended:
    """Settles what :func:`lost_names` finds and has a mend for. What is left needs a person."""
    out: Mended = []
    for _ in range(PASSES):
        done = len(out)
        for find in _FAULTS:  # what one mend changed, the next kind reads as it now is
            for fault in list(find(book)):
                if fault.mend is not None:
                    out.append((fault.where, fault.mend()))
        if len(out) == done:
            break
    return list(dict.fromkeys(out))


def followed(ci: CheckInput) -> list[Finding]:
    fix = "Name one that exists, or leave it out."
    return [Finding(check=24, where=f.where, what=f.what, fix=fix, order=f.order) for f in lost_names(ci.book)]  # fmt: skip


CHECKS: dict[int, Check] = {24: followed}
