"""Server calls out of rows, and the calls of all portions made one list: one address is one call, one name is one call, one
code means one thing, every ``ref`` exists. All of it is bookkeeping, so code does it and no model is asked again."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from typing import Any

from mde_spec_agent.lanes.book.backbone_text import (
    alike,
    camel,
    server_path,
    snake,
    unique,
)
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.operations.schema import CallRow, InRow, OperationsOut
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_core.book import Book
from mde_spec_core.book.spelling import shape_of, values_of
from mde_spec_core.book.standard_calls import common_errors, standard_calls
from mde_spec_core.book.works import Operation, OpError, Thing, Value

SIGNED_OUT = "signed_out"
HOLDS = ("list", "reference")  # a value of these types can have values inside


# ------------------------------------------------------------------------------------------------------ rows to records
def _values(rows: Iterable[InRow], call: str) -> list[Value]:
    return [
        Value(
            name=snake(r.name),
            type=r.type,
            many=r.many or r.type == "list",
            required=r.required,
            ref=r.ref.strip(),
            means=r.means.strip(),
            of=snake(r.of),
            with_error=snake(getattr(r, "with_error", "")),
        )
        for r in rows
        if r.call == call and snake(r.name)
    ]


def _errors(out: OperationsOut, call: str) -> list[OpError]:
    return [
        OpError(code=snake(e.code), when=e.when.strip(), status=e.status)
        for e in out.errors
        if e.call == call and snake(e.code)
    ]


def as_calls(run: BookRun, out: OperationsOut) -> list[Operation]:
    """The calls of one answer, without numbers. A ready-made call that names no values takes those it always has."""
    book = run.book
    screens = {b.id for b in book.briefs}
    people = {p.id for p in book.people}
    rules = {r.id: r for r in book.rules}
    ready = standard_calls()
    calls: list[Operation] = []
    for c in out.calls:
        name = camel(c.name)
        if not name:
            continue
        mine = [n.strip() for n in c.rules if n.strip() in rules]
        usual = ready.get(name)
        ins, outs, errors = (
            _values(out.ins, c.name),
            _values(out.outs, c.name),
            _errors(out, c.name),
        )
        if usual is not None and server_path(c.path) == usual.path:
            ins = ins or [v.model_copy() for v in usual.ins]
            outs = outs or [v.model_copy() for v in usual.outs]
            errors = errors or [e.model_copy() for e in usual.errors]
        calls.append(
            Operation(
                id="",
                name=name,
                method=c.method,
                path=server_path(c.path),
                does=c.does.strip(),
                sign_in=c.sign_in,
                who=[p for p in dict.fromkeys(c.who) if p in people],
                whose=c.whose.strip(),
                ins=ins,
                outs=outs,
                errors=errors,
                second_call=c.second_call.strip(),
                all_or_nothing=c.all_or_nothing.strip(),
                paging=c.paging.strip(),
                live=c.live.strip(),
                reloads=_reloads(run, c),
                screens=[s for s in dict.fromkeys(c.screens) if s in screens],
                **_source(run, c, mine),
            )
        )
    return calls


def _reloads(run: BookRun, c: CallRow) -> list[str]:
    """Calls by name, and things: those it names and those whose state it changes. ``tidy`` puts the calls that bring them in
    their place, also those another writer wrote at the same time."""
    things = {t.id: t.name for t in run.book.things}
    known = set(things.values())
    named = [r if (r := x.strip()) in known else camel(x) for x in c.reloads]
    if c.method != "GET":
        named += [things[t] for m in c.moves if (t := m.strip().partition(".")[0]) in things]
    return [r for r in dict.fromkeys(named) if r]


def _source(run: BookRun, c: CallRow, rules: Sequence[str]) -> dict[str, Any]:
    """A call rests on its lines, on the rules it enforces, and on the lines of the changes it carries out."""
    moves = {m.id: m for t in run.book.things for m in t.moves}
    behind = [n for m in c.moves if (x := moves.get(m.strip())) for n in x.from_lines]
    return sourced(run, [*c.from_lines, *rules, *behind], origin=c.origin, reason=c.reason)


# ----------------------------------------------------------------------------------------------------------- one list
def shape(o: Operation) -> tuple[str, str]:
    """Method and address; how a value of the address is called does not count."""
    return o.method, shape_of(o.path)


def _both(a: Sequence[Value], b: Sequence[Value]) -> list[Value]:
    have = {(v.of, v.name) for v in a}
    return [*a, *(v for v in b if (v.of, v.name) not in have)]


def melt(into: Operation, more: Operation) -> None:
    """Two portions wrote the same call: what each of them needs stays."""
    into.ins, into.outs = _both(into.ins, more.ins), _both(into.outs, more.outs)
    codes = {e.code for e in into.errors}
    into.errors += [e for e in more.errors if e.code not in codes]
    for name in ("who", "reloads", "screens", "from_lines"):
        if name == "who" and not (into.who and more.who):
            into.who = []  # one of them is for everybody
            continue
        setattr(into, name, list(dict.fromkeys([*getattr(into, name), *getattr(more, name)])))
    for name in ("whose", "second_call", "all_or_nothing", "paging", "live"):
        if not getattr(into, name):
            setattr(into, name, getattr(more, name))


def one_list(parts: Sequence[Sequence[Operation]], old: Sequence[Operation]) -> list[Operation]:
    """All calls of all portions. The same address is the same call and keeps the name it had before, or the first one; the
    same name at another address gets a longer name. ``reloads`` follow the names."""
    before = {shape(o): o.name for o in old}
    out: dict[tuple[str, str], Operation] = {}
    for part in parts:
        names: dict[str, str] = {}
        for o in part:
            key, was = shape(o), o.name
            if key in out:
                names[was] = out[key].name
                melt(out[key], o)
                continue
            taken = {x.name for x in out.values()} | {n for k, n in before.items() if k != key}
            o.name = before.get(key) or unique(was, taken, [_last_word(o.path)])
            names[was], out[key] = o.name, o
        for o in part:
            for x in (o, out[shape(o)]):
                x.reloads = list(dict.fromkeys(names.get(r, r) for r in x.reloads))
    return list(out.values())


def _last_word(path: str) -> str:
    words = [p for p in path.split("/") if p and not p.startswith("{")]
    name = camel(words[-1].replace("-", " ")) if words else ""
    return name[:1].upper() + name[1:]


# ------------------------------------------------------------------------------------------------------------- repairs
def tidy(book: Book) -> None:
    """Every name a call mentions exists afterwards. Running it twice changes nothing."""
    calls = {o.name for o in book.operations}
    meanings: dict[str, OpError] = {}
    addresses: dict[str, str] = {}
    brings = _brings(book)
    for o in book.operations:
        _one_address(o, addresses)
        o.reloads = [x for r in o.reloads for x in ([r] if r in calls else brings.get(r, []))]
        o.reloads = [r for r in dict.fromkeys(o.reloads) if r in calls and r != o.name]
        o.screens = sorted(dict.fromkeys(o.screens))
        for v in (*o.ins, *o.outs):
            v.ref = field_name(book, v.ref) if v.ref else ""
        _path_values(book, o)
        o.ins, o.outs = _inside(o.ins), _inside(o.outs)
        for v in o.outs:
            v.with_error = v.with_error if v.with_error in {e.code for e in o.errors} else ""
        for v in (*o.ins, *o.outs):
            _type_of_field(book, v)
        if o.sign_in and SIGNED_OUT not in {e.code for e in o.errors}:
            o.errors.append(common_errors()[SIGNED_OUT].model_copy())
        for e in o.errors:
            same_meaning(e, meanings)
    for r in book.rules:
        r.operations = [o.name for o in book.operations if r.id in o.from_lines]


def _brings(book: Book) -> dict[str, list[str]]:
    """``{thing: the reading calls whose answer holds it}``"""
    out: dict[str, list[str]] = {}
    for o in book.operations:
        for name in (
            dict.fromkeys(v.ref.partition(".")[0] for v in o.outs) if o.method == "GET" else ()
        ):
            out.setdefault(name, []).append(o.name)
    return out


def _one_address(o: Operation, addresses: dict[str, str]) -> None:
    """Reading, changing and deleting one thing happen at one address, so its values have one name in all of them."""
    path = addresses.setdefault(shape_of(o.path), o.path)
    for mine, theirs in zip(values_of(o.path), values_of(path), strict=True):
        for v in o.ins:
            v.name = theirs if v.name == mine and not v.of else v.name
    o.path = path


def same_meaning(e: OpError, meanings: dict[str, OpError]) -> None:
    """One code means the same everywhere: the common codes as the table says, any other as the first call says it."""
    first = common_errors().get(e.code) or meanings.setdefault(e.code, e)
    e.when, e.status = first.when, first.status


def thing_of(book: Book, name: str) -> Thing | None:
    wanted = alike(name)
    return book.thing(name) or next((t for t in book.things if wanted in (alike(t.name), alike(t.label))), None)  # fmt: skip


def field_name(book: Book, ref: str) -> str:
    """``Item.back_by`` when such a field exists, also from ``ENT-101.back_by`` or ``item.backBy``; "" else."""
    head, _, last = ref.strip().partition(".")
    thing = thing_of(book, head) if head else None
    if thing is None:
        return ""
    if not last:
        return f"{thing.name}.id"
    wanted = alike(last)
    match = next((f.name for f in thing.fields if f.name == last), "")
    match = match or next((f.name for f in thing.fields if alike(f.name) == wanted), "")
    return f"{thing.name}.{match}" if match else ""


def _path_values(book: Book, o: Operation) -> None:
    have = {v.name for v in o.ins}
    for n in reversed(values_of(o.path)):
        if n not in have:
            thing = thing_of(book, n.removesuffix("_id")) if n.endswith("_id") else None
            o.ins.insert(0, Value(name=n, type="id", ref=f"{thing.name}.id" if thing else ""))


def _inside(rows: list[Value]) -> list[Value]:
    """A value that stands in a list needs that list; each value once."""
    out: dict[tuple[str, str], Value] = {}
    for v in rows:
        if v.of and not any(x.name == v.of for x in rows) and ("", v.of) not in out:
            out[("", v.of)] = Value(name=v.of, type="list", many=True)
        if v.of == v.name:
            v.of = ""
        out.setdefault((v.of, v.name), v)
    return list(out.values())


def _type_of_field(book: Book, v: Value) -> None:
    """A value that is a field has the type of the field; ``Item.id`` may also stand for the whole record."""
    head, _, last = v.ref.partition(".")
    if not last or v.type in HOLDS:
        return
    if v.type == "yes_no":  # is_starter says something about Move.starter and is no person
        return
    thing = book.thing(head)
    field = next((f for f in thing.fields if f.name == last), None) if thing else None
    if field is not None:
        v.type = field.type
        v.many = v.many or field.many
