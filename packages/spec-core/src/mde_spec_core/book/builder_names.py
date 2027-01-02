"""What code can put right so that the builder finds every name: one server call for each button, one source for each value,
every value a call or a screen needs.

Nothing is guessed: each step only acts when the book leaves one answer. What is left is said by ``checks_intake`` and goes
back to the writer. Running it twice changes nothing. What is taken out because it leads nowhere is given back in words, so
that the book says it: ``builder_refs.mend_names`` does the same after the writers were asked."""

from __future__ import annotations

import re
from collections.abc import Callable, Collection, Iterable, Sequence

from .base import Rec
from .book import Book
from .screens import Action, Mode, ScreenWorks, Send
from .spelling import RESERVED, alike, words_of
from .standard_calls import DEVICE, SIGN_IN, UPLOAD, with_wait
from .works import Operation, Thing, Value

Said = list[tuple[str, str]]  # (the record, what code took out)

PUSH_ADDRESS, NEW_MARK, PLATFORM = "phone.message_address", "phone.new_mark", "phone.platform"
_TOKEN = re.compile(r"(?:(?:expo_?)?push|device|fcm|apns|notification)_?token|(?:push|message)_address")  # fmt: skip
_MARK = re.compile(r"(?:send|save|try|request)_(?:id|key|mark)|idempotency_key|new_mark")
_SECRET = re.compile(r"token|password|secret|hash|pin\b|code")
_WAIT = re.compile(r"lock|blocked|wait|retry|try_again")
_WAIT_ERROR = re.compile(r"too_many|lock|blocked|wait|limit")
_NOBODY = re.compile(r"(?i)\bnobody\b|no one|only the server|server only|^(the )?server\W*$")
_BRACKETED = re.compile(r"\([^()]*\)")
_AND = re.compile(r"[,;+&]|\b(?:and then|then|and)\b")


def _top(source: str) -> str:
    return source.partition(".")[0]


def _last(name: str) -> str:
    return name.rpartition(".")[2]


# --------------------------------------------------------------------------------------- one button is one server call
def calls_named(book: Book, said: str) -> list[Operation]:
    """The calls a button names, when it names several and nothing else; empty otherwise."""
    names = [x.strip() for x in _AND.split(_BRACKETED.sub("", said)) if x.strip()]
    calls = [o for x in dict.fromkeys(names) if (o := book.operation(x)) is not None]
    return calls if len(calls) == len(set(names)) > 1 else []


def one_call_each(book: Book) -> None:
    """A button that names several calls. Those that only read load again beside the one that writes. Several that write
    become one call that does all of it or nothing: two calls after each other could stop half way."""
    for works in book.works:
        for a in works.actions:
            if book.operation(a.operation) is not None or not (
                calls := calls_named(book, a.operation)
            ):
                continue
            reads = [o for o in calls if o.method == "GET"]
            writes = [o for o in calls if o.method != "GET"]
            if not writes and a.sends:
                continue  # which of them gets the values, only a writer knows
            if writes and any(v.required for o in reads for v in o.ins):
                continue  # what is read first decides what is written: that needs a call of its own
            op = (
                writes[0]
                if len(writes) == 1
                else _joined(book, writes, works.id)
                if writes
                else None
            )
            if writes and op is None:
                continue
            a.operation = op.name if op else ""
            a.reloads = list(dict.fromkeys([*a.reloads, *(o.name for o in reads)]))


def _joined(book: Book, calls: Sequence[Operation], screen: str) -> Operation | None:
    """One call that does what ``calls`` do together; None when they do not fit into one."""
    name = calls[0].name + "".join(f"And{o.name[:1].upper()}{o.name[1:]}" for o in calls[1:])
    if (ready := book.operation(name)) is not None:
        ready.screens = sorted({*ready.screens, screen})
        return ready
    given: set[str] = set()
    for o in calls:
        if o.name in (*SIGN_IN, UPLOAD) or o.sign_in != calls[0].sign_in:
            return None
        if given & {v.name for v in o.ins if v.required and not v.of}:
            return None  # the second needs what the first answers: the order is the writer's to say
        given |= {v.name for v in o.outs if not v.of}
    ins, outs = _all_values([o.ins for o in calls]), _all_values([o.outs for o in calls])
    allowed = [o.who for o in calls if o.who]  # an empty list means everybody
    who = [p for p in (allowed[0] if allowed else []) if all(p in x for x in allowed)]
    if ins is None or outs is None or (allowed and not who):
        return None
    main = next((o for o in calls if o.name != DEVICE), calls[0])
    used = [int(o.id[3:]) for o in book.operations if re.fullmatch(r"OP-\d+", o.id)]
    told = " ".join(f"{n}) {o.does.strip().rstrip('.')}." for n, o in enumerate(calls, 1))
    op = Operation(
        id=f"OP-{max(used, default=0) + 1:02d}",
        name=name,
        method="POST",
        path=f"/{main.path.strip('/').partition('/')[0]}/{'-'.join(words_of(name))}",
        does=f"Does these in one go: {told}",
        sign_in=main.sign_in,
        who=who,
        whose="; ".join(dict.fromkeys(o.whose for o in calls if o.whose)),
        ins=ins,
        outs=outs,
        errors=list({e.code: e.model_copy() for o in calls for e in o.errors}.values()),
        second_call="; ".join(dict.fromkeys(o.second_call for o in calls if o.second_call)),
        all_or_nothing="All of it is done or nothing is: after an error everything is as before.",
        reloads=list(dict.fromkeys(r for o in calls for r in o.reloads)),
        screens=[screen],
        reason="one button is one server call, so that it never stops half way",
        from_lines=list(dict.fromkeys(n for o in calls for n in o.from_lines)),
    )
    book.operations.append(op)
    for r in book.rules:
        if {o.name for o in calls} & set(r.operations):
            r.operations.append(name)
    return op


def _all_values(sides: Iterable[list[Value]]) -> list[Value] | None:
    """Every value once; None when one name means two things."""
    out: dict[tuple[str, str], Value] = {}
    for v in (v for side in sides for v in side):
        have = out.setdefault((v.of, v.name), v.model_copy())
        if (have.type, have.many, have.ref) != (v.type, v.many, v.ref):
            return None
        have.required = have.required or v.required
    return list(out.values())


# ------------------------------------------------------------------------------------------------ where a value comes from
def value_path(op: Operation, v: Value) -> str:
    """``listBookings.bookings.day``: the whole way to a value."""
    way, seen = [v.name], {v.name}
    while v.of and v.of not in seen:
        seen.add(v.of)
        way.insert(0, v.of)
        v = next((x for x in op.outs if x.name == v.of), Value(name=""))
    return ".".join([op.name, *way])


def _holds(book: Book, op: Operation, v: Value) -> Thing | None:
    """The thing of which ``v`` is a whole record, when nothing spells out what the record holds."""
    head, _, field = v.ref.partition(".")
    whole = field in ("", "id") and (v.many or v.type in ("list", "reference"))
    return book.thing(head) if whole and not any(x.of == v.name for x in op.outs) else None


def _ways_to(book: Book, op: Operation, thing: Thing, field: str) -> list[str]:
    """The values of one answer that are this field."""
    out = [
        value_path(op, v) for v in op.outs if v.ref == f"{thing.name}.{field}" and not v.with_error
    ]
    return out or [f"{value_path(op, v)}.{field}" for v in op.outs if _holds(book, op, v) is thing]


def _calls_of(book: Book, works: ScreenWorks) -> tuple[list[Operation], list[Operation]]:
    """The calls this sheet shows values of, and those its buttons make or load again (often lists of other screens)."""
    shown = [_top(s) for p in works.parts for s in p.sources]
    pressed = [n for a in works.actions for n in (a.operation, *map(_top, a.reloads)) if n]

    def calls(names: list[str]) -> list[Operation]:
        return [o for n in dict.fromkeys(names) if (o := book.operation(n)) is not None]

    return calls(shown), calls(pressed)


def real_source(book: Book, works: ScreenWorks, source: str) -> str:
    """The source that is meant, when what stands there is none and only one can be meant; else ``source`` as it is."""
    head, _, rest = source.strip().partition(".")
    if not rest or head in ("fixed", "phone", "typed", "route"):
        return source
    shared = {s.name for s in book.shared}
    op = book.operation(head)
    if op is not None:
        first, _, more = rest.partition(".")
        if any(v.name == first and not v.of for v in op.outs):
            return source
        inside = [v for v in op.outs if v.name == first]
        if len(inside) == 1:
            return ".".join(x for x in (value_path(op, inside[0]), more) if x)
        records = [v for v in op.outs if (t := _holds(book, op, v)) and any(f.name == first for f in t.fields)]  # fmt: skip
        return f"{value_path(op, records[0])}.{rest}" if len(records) == 1 else source
    if head in shared:
        return source
    if _TOKEN.fullmatch(_last(rest)):
        return PUSH_ADDRESS
    thing = book.thing(head)
    field = next((f for f in thing.fields if f.name == rest), None) if thing else None
    if thing is None or field is None:
        return source
    shown, pressed = _calls_of(book, works)
    for calls in (shown, pressed):
        ways = [w for o in calls if o.method == "GET" for w in _ways_to(book, o, thing, rest)]
        if len(ways) == 1:
            return ways[0]
        if ways:
            return source
    if field.seen_by and _NOBODY.search(field.seen_by):
        return source
    if _WAIT.search(rest) and field.type in ("moment", "time", "whole_number"):
        return _told_with_error(works, pressed, f"{thing.name}.{rest}", field.type) or source
    return _one_more_value(shown or pressed, thing, rest) or source


def _told_with_error(works: ScreenWorks, calls: Sequence[Operation], ref: str, kind: str) -> str:
    """How long one has to wait is known when the server refuses: the call that refuses says it with its error."""
    buttons = {a.operation for a in works.actions}
    found: list[str] = []
    for o in calls:
        code = next((e.code for e in o.errors if _WAIT_ERROR.search(e.code)), "")
        if o.name not in buttons or not code:
            continue
        name = _last(ref)
        if not any(v.name == name for v in o.outs):
            o.outs.append(Value(name=name, type=kind, required=False, ref=ref, means="until when one has to wait", with_error=code))  # type: ignore[arg-type]  # fmt: skip
        found.append(f"{o.name}.{name}")
    return next((x for x in found if _top(x) in SIGN_IN), found[0] if found else "")


def _one_more_value(calls: Sequence[Operation], thing: Thing, name: str) -> str:
    """The one call of this screen that reads the thing and lists its values gives this one too. A secret is never added."""
    field = next(f for f in thing.fields if f.name == name)
    groups = {
        (o.name, v.of): (o, v)
        for o in calls
        if o.method == "GET"
        for v in o.outs
        if _top(v.ref) == thing.name and v.ref != f"{thing.name}.id" and not v.with_error
    }
    if len(groups) != 1 or _SECRET.search(name):
        return ""
    op, beside = next(iter(groups.values()))
    if any(v.name == name for v in op.outs):
        return ""
    op.outs.append(Value(name=name, type=field.type, many=field.many, required=field.required, ref=f"{thing.name}.{name}", means=field.means, of=beside.of))  # fmt: skip
    return value_path(op, op.outs[-1])


def _sources(book: Book, works: ScreenWorks) -> None:
    for p in works.parts:
        p.sources = list(dict.fromkeys(real_source(book, works, s) for s in p.sources))
    for a in works.actions:
        for x in a.sends:
            x.comes_from = real_source(book, works, x.comes_from)
        for rows in (a.hands_over, *(o.hands_over for o in a.other_ways)):
            for n, line in enumerate(rows):
                name, eq, source = line.partition("=")
                if eq and (now := real_source(book, works, source.strip())) != source.strip():
                    rows[n] = f"{name}={now}"


# ------------------------------------------------------------------------------- what a call and the next screen wait for
def _needs(book: Book, screen: str) -> list[str]:
    route = next((r for r in book.routes if r.id == screen), None)
    return [p.name for p in route.needs if p.required] if route else []


def _has(book: Book, works: ScreenWorks) -> Callable[[str], str]:
    """Where this screen itself has a value of exactly this name: it was opened with it, or it is typed here."""
    opened = {p.name for r in book.routes if r.id == works.id for p in r.needs}
    typed = {_last(i.id) for i in works.inputs}
    return lambda n: f"route.{n}" if n in opened else f"typed.{n}" if n in typed else ""


def _sends(book: Book, works: ScreenWorks, a: Action) -> None:
    op = book.operation(a.operation)
    if op is None:
        return
    top = {v.name for v in op.ins if not v.of}
    known = top | {f"{v.of}.{v.name}" for v in op.ins if v.of}
    for x in a.sends:
        if x.name not in known:
            same = [n for n in known if alike(_last(n)) == alike(_last(x.name))]
            x.name = same[0] if len(same) == 1 else x.name
    a.sends = list({x.name: x for x in reversed(a.sends)}.values())[::-1]
    sent = {_top(x.name) for x in a.sends}
    has = _has(book, works)
    for v in op.ins:
        if v.of or not v.required or v.name in sent:
            continue
        usual = (
            PUSH_ADDRESS if _TOKEN.fullmatch(v.name)
            else PLATFORM if v.name == "platform"
            else NEW_MARK if _MARK.fullmatch(v.name) and not v.ref
            else has(v.name)
        )  # fmt: skip
        if usual:
            a.sends.append(Send(name=v.name, comes_from=usual))


def _hands_over(book: Book, works: ScreenWorks, a: Action) -> None:
    has, op = _has(book, works), book.operation(a.operation)

    def source(name: str) -> str:
        sent = next((x.comes_from for x in a.sends if x.name == name), "")
        answer = (
            [v for v in op.outs if v.name == name and not (v.of or v.many or v.with_error)]
            if op
            else []
        )
        return sent or (f"{op.name}.{name}" if op and answer else "") or has(name)

    for to, rows in (
        (a.leads_to, a.hands_over),
        *((o.leads_to, o.hands_over) for o in a.other_ways),
    ):
        given = {_last(x.partition("=")[0].strip()) for x in rows}
        for name in _needs(book, to):
            own = f"route.{name}" if to == works.id else source(name)
            if name not in given and own:
                rows.append(f"{name}={own}")


# ------------------------------------------------------------------------------------------------- numbers that lead nowhere
def _only(rows: list[str], known: Collection[str], where: str, gone: str, out: Said) -> list[str]:
    """The names that exist. Of the others it is said that they went."""
    out += [(where, f"{x} {gone}") for x in dict.fromkeys(rows) if x not in known]
    return [x for x in rows if x in known]


NO_RULE = "is no rule of this book. It is not named here any more."
NO_CALL = "is no server call. It is not named here any more."


def _numbers(book: Book, works: ScreenWorks, out: Said) -> None:
    """A number in a list that only points somewhere says nothing when there is nothing: it goes."""
    rules = {r.id for r in book.rules}
    for row in (works, *works.parts, *works.tests):
        row.rules = _only(row.rules, rules, row.id, NO_RULE, out)
    modes = {m.name for m in works.modes}
    spelled = {alike(m): m for m in modes}
    for p in works.parts:
        p.modes = list(dict.fromkeys(spelled.get(alike(m), m) for m in p.modes))
    rows = [f for a in works.actions for f in a.failures]
    for f in rows:
        f.mode = spelled.get(alike(f.mode), f.mode) if f.mode else ""
    for name in dict.fromkeys(
        [*(m for p in works.parts for m in p.modes), *(f.mode for f in rows)]
    ):
        if name and name not in modes:
            works.modes.append(Mode(name=name, when=" ".join(words_of(name))))
            out.append((works.id, f"The mode {name} had no line of its own. It has one now."))
    here = {x.id for x in (*works.parts, *works.inputs, *works.actions, *works.moments, *rows)}
    for p in works.parts:
        if p.in_place_of.startswith("SCR-") and p.in_place_of not in here:
            out.append((p.id, f"{p.in_place_of} does not exist. It is not named here any more."))
            p.in_place_of = ""
    read = here | {x for x in works.reader_order if not re.fullmatch(r"SCR-\w+\.\S+", x)}
    works.reader_order = _only(works.reader_order, read, works.id, "does not exist. It is not read aloud.", out)  # fmt: skip


def _loads_again(book: Book, a: Action) -> None:
    """Only server calls load again. What the phone keeps itself is said beside it."""
    names = {s.name for s in book.shared}
    kept = [r for r in a.reloads if book.operation(_top(r)) is None and _top(r) in names]
    a.reloads = list(dict.fromkeys(_top(r) if book.operation(_top(r)) else r for r in a.reloads if r not in kept))  # fmt: skip
    if kept:
        a.changes = f"{a.changes.rstrip()} [Read anew: {', '.join(kept)}]".lstrip()


def _writes(book: Book, works: ScreenWorks) -> None:
    """What is typed is kept in shared state. A field of a thing is where the server puts it: that is said in words."""
    shared = {s.name for s in book.shared}
    for i in works.inputs:
        if i.writes and _top(i.writes) not in shared and book.thing(_top(i.writes)) is not None:
            i.what, i.writes = f"{i.what.rstrip()} [Becomes {i.writes}]".lstrip(), ""


def _one_id_each(works: ScreenWorks) -> None:
    """Two rows of one kind with one ID: the later one gets a number. What points to the ID means the first."""
    rows = [*works.actions, *works.inputs, *works.parts, *works.moments, *works.tests]
    rows += [f for a in works.actions for f in a.failures]  # type: ignore[misc]
    ids, seen = {x.id for x in rows}, set[str]()
    for x in rows:
        if x.id in seen:
            n = 2
            while f"{x.id}_{n}" in ids:
                n += 1
            x.id = f"{x.id}_{n}"
            ids.add(x.id)
        seen.add(x.id)


def rename_reserved(book: Book) -> dict[str, str]:
    """A field or a screen named like a word of the programming language (``class``, ``new``) gets a name code can use.
    Only before the first screen is written: what the book says so far names a field as ``Thing.class``."""
    new: dict[str, str] = {}
    for owner, rows in [*((t.name, t.fields) for t in book.things), *((s.name, s.fields) for s in book.shared)]:  # fmt: skip
        taken = {f.name for f in rows}
        for f in rows:
            if f.name in RESERVED:
                name = "_".join([*words_of(owner), f.name])
                while name in taken:
                    name += "_2"
                taken.add(name)
                new[f"{owner}.{f.name}"] = f"{owner}.{name}"
                f.name = name
    for r in book.routes:
        if r.name in RESERVED:
            new[r.name], r.name = f"{r.name}_screen", f"{r.name}_screen"
    fields = {old: now for old, now in new.items() if "." in old}
    if fields:
        either = "|".join(re.escape(x) for x in sorted(fields, key=len, reverse=True))
        _say(book, re.compile(rf"(?<![\w.])(?:{either})(?!\w)"), fields)
    return new


def _say(rec: Rec, old: re.Pattern[str], now: dict[str, str]) -> None:
    def said(value: object) -> object:
        if isinstance(value, str):
            return old.sub(lambda m: now[m[0]], value)
        if isinstance(value, Rec):
            _say(value, old, now)
        return [said(x) for x in value] if isinstance(value, list) else value

    for name in type(rec).model_fields:
        setattr(rec, name, said(getattr(rec, name)))


def mend_names(book: Book) -> Said:
    """Everything of this module for the whole book. Sources before sends: a send may name one that is none."""
    out: Said = []
    for op in book.operations:
        with_wait(op)
    for works in book.works:
        _sources(book, works)
        for a in works.actions:
            _loads_again(book, a)
            _sends(book, works, a)
            _hands_over(book, works, a)
        _numbers(book, works, out)
        _one_id_each(works)
    rules, calls = {r.id for r in book.rules}, {o.name for o in book.operations}
    for b in book.briefs:
        b.rules = _only(b.rules, rules, b.id, NO_RULE, out)
    for r in book.rules:
        r.operations = _only(list(dict.fromkeys(r.operations)), calls, r.id, NO_CALL, out)
    elements = {x.id for w in book.works for x in (*w.parts, *w.inputs, *w.actions, *w.moments)}
    elements |= {f.id for w in book.works for a in w.actions for f in a.failures}
    for path in book.paths:
        for step in path.steps:
            if step.action and step.action not in elements and book.in_scope(step.screen):
                out.append((path.id, f"{step.action} is no button. The step says in words what is done."))  # fmt: skip
                step.action = ""
    written = {w.id for w in book.works}
    book.words = [w for w in book.words if _top(w.where) not in written or "." not in w.where or w.where in elements]  # fmt: skip
    return out


def mend_writes(book: Book) -> None:
    """After the choices took their values from it."""
    for works in book.works:
        _writes(book, works)
