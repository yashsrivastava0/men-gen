"""What code mends about buttons, calls and values when the writers are done. The builder stops at a book where a button
fits no single server call or a value comes from nowhere; agent 3 asks the writer once, and a small model does not always
close it.

:func:`fill_known` only says what the book holds already, so it runs at any time. :func:`mend_last` decides something in
the writer's place: it runs once, after the repair, and gives back what it did, so that the book can say it. What code
cannot know for certain stays as it is: the check says it and the builder refuses it."""

from __future__ import annotations

import re
from collections.abc import Iterable

from .book import Book
from .builder_names import PUSH_ADDRESS
from .checks_screens import source_problem
from .screens import Action, ScreenWorks, Send
from .spelling import values_of
from .works import Operation, Value

Mended = list[tuple[str, str]]  # (the record, what code did)

# what the phone says about itself, and the source it has in the app: no person types it and no screen shows it
OF_THE_PHONE = {
    "device_token": PUSH_ADDRESS,
    "push_token": PUSH_ADDRESS,
    **{n: f"phone.{n}" for n in ("time_zone", "platform", "app_version", "device_language")},
}
# a moment, a state or a count of the server's own record: the app never knows it better than the server
_SERVERS_OWN = re.compile(
    r"(?:^|_)(?:until|at|state|status|tries_left|attempts|created|updated|expires|expiry)$"
)
_WORD = re.compile(r"[A-Za-z_]\w*")


def _source(book: Book, works: ScreenWorks, name: str) -> str:
    """Where this screen has a value of exactly this name: typed here, brought by its address, or the phone's own."""
    for source in (f"typed.{name}", f"route.{name}"):
        if not source_problem(book, works, source):
            return source
    return OF_THE_PHONE.get(name, "")


def source_here(book: Book, works: ScreenWorks, name: str) -> str:
    """The same, or the one shared value this screen works on that has it. Only after the writer was asked."""
    shared = [s.name for s in book.shared if works.id in (*s.written_by, *s.read_by) and any(f.name == name for f in s.fields)]  # fmt: skip
    return _source(book, works, name) or (f"{shared[0]}.{name}" if len(shared) == 1 else "")


def _missing(a: Action, op: Operation) -> list[Value]:
    sent = {x.name for x in a.sends}
    return [
        v
        for v in op.ins
        if v.required and not v.of and not any(x == v.name or x.startswith(f"{v.name}.") for x in sent)
    ]  # fmt: skip


def _buttons(book: Book) -> Iterable[tuple[ScreenWorks, Action, Operation]]:
    for works in book.works:
        for a in works.actions:
            op = book.operation(a.operation) if a.operation else None
            if op is not None:
                yield works, a, op


def fill_known(book: Book) -> None:
    """Values the book names already: in an address, typed on this screen, or brought to it."""
    for op in book.operations:
        known = {v.name for v in op.ins}
        op.ins += [Value(name=n, type="id") for n in dict.fromkeys(values_of(op.path)) if n not in known]  # fmt: skip
    for works, a, op in _buttons(book):
        for v in _missing(a, op):
            if source := _source(book, works, v.name):
                a.sends.append(Send(name=v.name, comes_from=source))
    needs = {r.id: [p.name for p in r.needs if p.required] for r in book.routes}
    for works in book.works:
        for a in works.actions:
            for way in (a, *a.other_ways):
                if way.leads_to != works.id:
                    continue
                # a button that stays opens its own screen again: with the values it was opened with
                given = {x.partition("=")[0].strip() for x in way.hands_over}
                way.hands_over += [f"{n}=route.{n}" for n in needs.get(works.id, []) if n not in given]  # fmt: skip


def _named(book: Book, said: str) -> list[Operation]:
    calls = {o.name: o for o in book.operations}
    return [calls[w] for w in dict.fromkeys(_WORD.findall(said)) if w in calls]


def _union[T](rows: Iterable[T], key: str) -> list[T]:
    return list({getattr(x, key): x for x in reversed(list(rows))}.values())[::-1]


def _both(book: Book, calls: list[Operation]) -> Operation:
    """One server call that does what these do, together or not at all. The single ones stay for other buttons."""
    name = calls[0].name + "".join(f"And{o.name[0].upper()}{o.name[1:]}" for o in calls[1:])
    if (there := book.operation(name)) is not None:
        return there
    numbers = [int(m[1]) for o in book.operations if (m := re.fullmatch(r"OP-(\d+)", o.id))]
    said = " Then: ".join(o.does.strip() for o in calls)
    who = [x for x in calls[0].who if all(not o.who or x in o.who for o in calls)]
    made = calls[0].model_copy(
        deep=True,
        update={
            "id": f"OP-{max(numbers, default=0) + 1:02d}",
            "name": name,
            "method": "POST",
            "path": "/" + re.sub(r"(?<!^)([A-Z])", r"-\1", name).lower(),
            "does": said,
            "sign_in": any(o.sign_in for o in calls),
            "who": who,
            "ins": _union((v.model_copy() for o in calls for v in o.ins), "name"),
            "outs": _union((v.model_copy() for o in calls for v in o.outs), "name"),
            "errors": _union((e.model_copy() for o in calls for e in o.errors), "code"),
            "second_call": " ".join(dict.fromkeys(o.second_call for o in calls if o.second_call)),
            "all_or_nothing": "All of it happens, or nothing does.",
            "reloads": list(dict.fromkeys(x for o in calls for x in o.reloads)),
            "from_lines": list(dict.fromkeys(x for o in calls for x in o.from_lines)),
            "screens": [],
        },
    )
    book.operations.append(made)
    return made


def _one_call(book: Book) -> Mended:
    """A button that names several calls: its one write stays and the reads are loaded again; of several writes one call
    is made that does them together."""
    out: Mended = []
    for works in book.works:
        for a in works.actions:
            if not a.operation or book.operation(a.operation) is not None:
                continue
            calls = _named(book, a.operation)
            writes = [o for o in calls if o.method != "GET"]
            if len(calls) < 2 or not writes:
                continue
            said = ", ".join(o.name for o in calls)
            a.reloads = list(dict.fromkeys([*a.reloads, *(o.name for o in calls if o.method == "GET")]))  # fmt: skip
            a.operation = (writes[0] if len(writes) == 1 else _both(book, writes)).name
            out.append((a.id, f"“{a.label}” named several server calls ({said}). It now calls {a.operation}."))  # fmt: skip
    return out


def _used(book: Book, works: ScreenWorks) -> list[Operation]:
    """The server calls this screen shows something of, or makes."""
    heads = [x.partition(".")[0] for p in works.parts for x in p.sources]
    heads += [x for a in works.actions for x in (a.operation, *a.reloads)]
    return [o for h in dict.fromkeys(heads) if (o := book.operation(h)) is not None]


def _of_a_call(book: Book, works: ScreenWorks, thing: str, field: str) -> str:
    """Which value of a call of this screen is ``Phone.locked_until``: the one call that says it gives it. A time or a
    state of the server's own is added to the one call that gives the rest of the record."""
    used = _used(book, works)
    gives = [(o, v) for o in used for v in o.outs if not v.of and v.ref == f"{thing}.{field}"]
    if reads := [x for x in gives if x[0].method == "GET"]:
        gives = reads
    if gives:
        return f"{gives[0][0].name}.{gives[0][1].name}" if len(gives) == 1 else ""
    record = book.thing(thing)
    kept = next((f for f in record.fields if f.name == field), None) if record else None
    near = [o for o in used if any(not v.of and v.ref.startswith(f"{thing}.") for v in o.outs)]
    if kept is None or not _SERVERS_OWN.search(field) or len(near) != 1:
        return ""
    if any(v.name == field and not v.of for v in near[0].outs):
        return ""  # it gives something else of this name
    near[0].outs.append(Value(name=field, type=kept.type, required=False, ref=f"{thing}.{field}"))
    return f"{near[0].name}.{field}"


def _thing_sources(book: Book) -> Mended:
    """``Phone.device_token`` names a record of the name book. A screen cannot read a record: it has what a call gives,
    or what the phone knows itself."""
    out: Mended = []
    for works in book.works:

        def better(source: str, at: str, works: ScreenWorks = works) -> str:
            thing, _, field = source.partition(".")
            if not field or book.thing(thing) is None or not source_problem(book, works, source):
                return source
            new = OF_THE_PHONE.get(field) or _of_a_call(book, works, thing, field)
            if new:
                out.append((at, f"{source} is a record, no source. It now comes from {new}."))
            return new or source

        for p in works.parts:
            p.sources = [better(x, p.id) for x in p.sources]
        for a in works.actions:
            for x in a.sends:
                x.comes_from = better(x.comes_from, a.id)
            for way in (a, *a.other_ways):
                pairs = [x.partition("=") for x in way.hands_over]
                way.hands_over = [f"{n}={better(v, a.id)}" if eq else n for n, eq, v in pairs]
    return out


def _unknown_sends(book: Book) -> Mended:
    out: Mended = []
    for _, a, op in _buttons(book):
        known = {f"{v.of}.{v.name}" if v.of else v.name for v in op.ins}
        if extra := [x for x in a.sends if x.name not in known]:
            a.sends = [x for x in a.sends if x.name in known]
            names = ", ".join(x.name for x in extra)
            out.append((a.id, f"“{a.label}” sent {names}, which {op.name} does not take. It is no longer sent."))  # fmt: skip
    return out


def _servers_own(book: Book) -> Mended:
    """A value no button sends and the server knows itself, like the time until which a phone is locked, is no input."""
    sent: dict[str, set[str]] = {}
    for works, a, op in _buttons(book):
        # "sent" from a record nobody can read is not sent
        a.sends = [
            x
            for x in a.sends
            if not (
                _SERVERS_OWN.search(x.name)
                and book.thing(x.comes_from.partition(".")[0])
                and source_problem(book, works, x.comes_from)
            )
        ]
        sent.setdefault(op.name, set()).update(x.name.partition(".")[0] for x in a.sends)
    out: Mended = []
    for op in book.operations:
        if op.name not in sent:
            continue
        mine = [
            v
            for v in op.ins
            if v.required and not v.of and v.name not in sent[op.name]
            and v.name not in values_of(op.path) and _SERVERS_OWN.search(v.name)
        ]  # fmt: skip
        if not mine:
            continue
        names = ", ".join(v.name for v in mine)
        gone = {v.name for v in mine}
        op.ins = [v for v in op.ins if v.name not in gone and v.of not in gone]
        op.does = f"{op.does.rstrip()} [{names}: the server works it out, the app does not send it]"
        out.append((op.name, f"No button sends {names} to {op.name}. The server works it out."))
    return out


def mend_last(book: Book) -> Mended:
    """After the repair: what is still wrong and has one sensible answer. Running it again finds nothing."""
    out = _one_call(book)
    fill_known(book)  # the call made for two writes needs what the second one needed
    return [*out, *_thing_sources(book), *_unknown_sends(book), *_servers_own(book)]
