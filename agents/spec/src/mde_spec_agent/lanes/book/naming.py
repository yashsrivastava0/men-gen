"""Name requests (prompt 16, section 7): between two waves one call works through all of them together, so that two writers
never get two names for one thing. A writer uses a placeholder (``NEW-1``) in its answer and lists it in ``needs_names``;
the step that called it makes a ``NameRequest`` out of each and puts the answered name in its place."""

from __future__ import annotations

from collections.abc import Sequence

from mde_spec_agent.lanes.book.backbone_join import as_calls, field_name, tidy
from mde_spec_agent.lanes.book.backbone_keep import give_ids, number
from mde_spec_agent.lanes.book.backbone_operations import (
    add_calls,
    call_line,
    codes_text,
    people_text,
    thing_in_full,
)
from mde_spec_agent.lanes.book.backbone_text import camel, pascal, snake, words_of
from mde_spec_agent.lanes.book.backbone_ways import things_short
from mde_spec_agent.lanes.book.blocks import refused_text, route_text, rules_text
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.operations.schema import NewFieldRow, OperationsIn, OperationsOut
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.screen_given import components_list
from mde_spec_core.book import Book
from mde_spec_core.book.looks import Component
from mde_spec_core.book.names import collect
from mde_spec_core.book.standard_calls import common_errors
from mde_spec_core.book.works import (
    DataField,
    DataState,
    Move,
    NameRequest,
    Operation,
    OpError,
    RouteParam,
    SharedField,
    SharedState,
    Thing,
    Value,
)

SPEC_THINGS = 901  # things Spec added are ENT-901 ..., like its rules
WHY = "A screen needs it and it had no name."


async def answer_requests(run: BookRun, requests: list[NameRequest], *, wave: str) -> dict[str, str]:  # fmt: skip
    """``{request id: name}``. Every request gets a name: an existing one when it exists under another word, else a new one.
    The records of new names (fields, server calls, errors, shared state) are in ``run.book`` afterwards, the requests with
    their answers too, and ``run.book.names`` is up to date.

    The answer to a request for a field can be a value of a server call (``listItems.free_until``): it is written as code
    writes it, with its owner."""
    if not requests:
        return {}
    book = run.book
    before = {(n.kind, n.name) for n in book.names or collect(book)}
    out: dict[str, str] = {}
    open_: dict[tuple[str, str], list[NameRequest]] = {}
    for r in requests:
        if name := _answered(run, r):
            r.answer, out[r.id] = name, name
        else:
            open_.setdefault(_same(r), []).append(r)
    if open_:
        firsts = [rows[0] for rows in open_.values()]
        parts = await run.ask_all(
            OPERATIONS,
            firsts,
            lambda part: _requests_in(run, part),
            size=len(firsts),
            name=lambda r: f"{wave or 'names'}:{r.id}" if r is firsts[0] else r.id,
            about=lambda r: [r.id, r.asked_by],
        )
        for part, got in parts:
            _take_in(run, got.output, wave)
            said = {a.request.strip(): a for a in got.output.answers}
            for r in part:
                row = said.get(r.id)
                name = _settled(run, r, row.name.strip() if row else "")
                for twin in open_[_same(r)]:
                    twin.answer, twin.note = name, (row.because if row else "")
                    out[twin.id] = name
            run.made(got, [r.id for r in part])
    ids = {r.id for r in requests}
    book.name_requests = [*(r for r in book.name_requests if r.id not in ids), *requests]
    tidy(book)
    book.names = collect(book)
    for n in book.names:
        if (n.kind, n.name) not in before and not n.added:
            n.added = wave
    return out


def _same(r: NameRequest) -> tuple[str, str]:
    return r.kind, " ".join(words_of(r.needs))


def _answered(run: BookRun, r: NameRequest) -> str:
    """The name an equal request got in the book before this one or in an earlier wave, if it still stands."""
    old = [*(run.final.name_requests if run.final else []), *run.book.name_requests]
    match = next((x.answer for x in old if x.answer and _same(x) == _same(r)), "")
    return match if match and exists(run.book, r.kind, match) else ""


def _requests_in(run: BookRun, requests: Sequence[NameRequest]) -> OperationsIn:
    book = run.book
    asked = "\n".join(f"{r.id} {r.asked_by} needs a {r.kind}: {_line(r.needs)} Why: {_line(r.why)}" for r in requests)  # fmt: skip
    parts = "\n".join(components_list(book))
    no = refused_text(book)
    refused = f"The user does not want:\n{no}" if no else ""
    if all(r.kind == "component" for r in requests):  # a part of a screen: nothing about data helps
        return OperationsIn(task="requests", requests=asked, components=parts, settled=refused)
    screens = {r.asked_by.partition(".")[0] for r in requests}
    near = [t for t in book.things if screens & set(t.screens)] or book.things
    ids = {t.id for t in near}
    rules = [r.id for r in book.rules if screens & set(r.screens)]
    return OperationsIn(
        task="requests",
        requests=asked,
        components=parts if any(r.kind == "component" for r in requests) else "",
        things="\n".join(thing_in_full(t) for t in near),
        others=things_short(book, [t.id for t in book.things if t.id not in ids] or ["none"]),
        routes="\n".join(route_text(book, b.id) for b in book.briefs),
        shared="\n".join(
            f"{s.name}: {s.means}. "
            + ", ".join(f"{s.name}.{f.name} {f.type} ({f.means})" for f in s.fields)
            for s in book.shared
        ),
        people=people_text(run),
        rules=rules_text(book, rules),
        settled=refused,
        calls="\n".join(call_line(o) for o in book.operations),
        codes=codes_text(book),
    )


def _line(text: str) -> str:
    return " ".join(text.split())


# ---------------------------------------------------------------------------------------------------- does it exist
def exists(book: Book, kind: str, name: str) -> bool:
    if kind == "action":  # buttons get their records when their screen is written
        return bool(name)
    head, _, last = name.partition(".")
    if last:
        call = book.operation(head)
        if call is not None:
            return last in {v.name for v in (*call.ins, *call.outs)}
        shared = next((s for s in book.shared if s.name == head), None)
        if shared is not None:
            return last in {f.name for f in shared.fields}
        thing = book.thing(head)
        if thing is not None:
            return last in {x.name for x in (*thing.fields, *thing.states)}
        route = next((r for r in book.routes if r.name == head), None)
        return route is not None and last in {p.name for p in route.needs}
    codes = {e.code for o in book.operations for e in o.errors} | set(common_errors())
    return name in {
        *(t.name for t in book.things),
        *(s.name for s in book.shared),
        *(o.name for o in book.operations),
        *(r.name for r in book.routes),
        *(c.name for c in book.components),
        *codes,
    }


# ------------------------------------------------------------------------------------------------- the records behind it
def _take_in(run: BookRun, out: OperationsOut, wave: str) -> None:
    """New names become records: things and shared state first, then their fields, then calls, values and errors."""
    book = run.book
    for row in out.new_names:
        if row.kind == "thing" and pascal(row.name) and book.thing(pascal(row.name)) is None:
            _new_thing(book, pascal(row.name), row.means)
        elif row.kind == "shared" and snake(row.name) not in {s.name for s in book.shared}:
            _new_shared(run, snake(row.name), row.means)
    for row in out.new_fields:
        _new_field(book, row)
    for row in out.new_states:
        thing = book.thing(row.thing.strip())
        name = snake(row.name)
        if thing is None or not name or name in {s.name for s in thing.states}:
            continue
        thing.states.append(DataState(id=f"{thing.id}.{name}", name=name, label=name.replace("_", " "), means=row.means, final=row.final, reason=WHY))  # fmt: skip
        top = max([number(m.id) for m in thing.moves], default=0) + 1
        thing.moves.append(Move(id=f"{thing.id}.move.{top}", frm=snake(row.frm) if row.frm else "", to=name, by=row.by, reason=WHY))  # fmt: skip
        choice = next((f for f in thing.fields if f.name == "state"), None)
        if choice is not None and name not in choice.choices:
            choice.choices.append(name)
    add_calls(run, as_calls(run, out), replace=False)
    mine = {c.name for c in out.calls}
    for direction, rows in (("ins", out.ins), ("outs", out.outs)):
        for v in rows:
            call = book.operation(v.call.strip())
            if call is None or v.call in mine or not snake(v.name):
                continue
            have: list[Value] = getattr(call, direction)
            if (snake(v.of), snake(v.name)) not in {(x.of, x.name) for x in have}:
                have.append(Value(name=snake(v.name), type=v.type, many=v.many, required=v.required, ref=field_name(book, v.ref) if v.ref else "", means=v.means, of=snake(v.of)))  # fmt: skip
    for e in out.errors:
        call = book.operation(e.call.strip())
        if call is not None and e.call not in mine and snake(e.code) not in {x.code for x in call.errors}:  # fmt: skip
            call.errors.append(OpError(code=snake(e.code), when=e.when, status=e.status))


def _new_thing(book: Book, name: str, means: str) -> None:
    top = max([SPEC_THINGS - 1, *(number(t.id) for t in book.things)]) + 1
    id_ = DataField(id=f"ENT-{top}.id", name="id", type="id", means="number of the record", written_by="server", reason=WHY)  # fmt: skip
    book.things.append(Thing(id=f"ENT-{top}", name=name, label=" ".join(words_of(name)), means=means, fields=[id_], reason=WHY))  # fmt: skip


def _new_shared(run: BookRun, name: str, means: str) -> None:
    old = run.final.shared if run.final else []
    row = SharedState(id="", name=name, means=means, kept="until the app is closed", emptied_when=["signing out"], reason=WHY)  # fmt: skip
    run.book.shared = give_ids([*run.book.shared, row], old, lambda n: f"SHD-{n:02d}", same=lambda a, b: a.name == b.name)  # fmt: skip


def _new_field(book: Book, row: NewFieldRow) -> None:
    owner, name = row.owner.strip(), snake(row.name.rpartition(".")[2])
    if not name:
        return
    refers = book.thing(row.refers_to.strip())
    thing = book.thing(owner)
    if thing is not None:
        if name not in {f.name for f in thing.fields}:
            thing.fields.append(
                DataField(id=f"{thing.id}.{name}", name=name, type=row.type, means=row.means, required=row.required,
                          many=row.many, choices=[snake(c) for c in row.choices], refers_to=refers.name if refers else "",
                          written_by=row.written_by, formula=row.formula, reason=WHY)
            )  # fmt: skip
        return
    shared = next((s for s in book.shared if s.name == snake(owner)), None)
    if shared is not None:
        if name not in {f.name for f in shared.fields}:
            shared.fields.append(SharedField(name=name, type=row.type, many=row.many, means=row.means, refers_to=refers.name if refers else "", choices=[snake(c) for c in row.choices]))  # fmt: skip
        return
    route = next((r for r in book.routes if owner in (r.id, r.name)), None)
    if route is not None and name not in {p.name for p in route.needs}:
        route.needs.append(RouteParam(name=name, type=row.type, means=row.means, required=row.required))  # fmt: skip


def _settled(run: BookRun, r: NameRequest, name: str) -> str:
    """The name as it stands in the records. A name without a record gets one here, so no writer is left without."""
    book = run.book
    name = _spelled(book, r, name or snake(r.needs, 3) or "value")
    if exists(book, r.kind, name):
        return name
    head, _, last = name.partition(".")
    if r.kind == "component":
        head = pascal(head, 3)
        top = max([number(c.id) for c in book.components], default=0) + 1
        book.components.append(Component(id=f"CMP-{top:02d}", name=head, job=r.needs, used_on=[r.asked_by.partition(".")[0]]))  # fmt: skip
        return head
    run.note("names", f"{r.id}: {name} had no record; code wrote one", [r.asked_by])
    if r.kind == "thing":
        _new_thing(book, pascal(head), r.needs)
        return pascal(head)
    if r.kind == "operation":
        o = Operation(id="", name=camel(head), method="POST", path=f"/{'-'.join(words_of(head))}", does=r.needs, reason=WHY, screens=[r.asked_by.partition(".")[0]])  # fmt: skip
        return add_calls(run, [o], replace=False)[o.name]
    if r.kind == "error":
        screen = r.asked_by.partition(".")[0]
        call = next((o for o in book.operations if screen in o.screens and o.method != "GET"), None)
        call = call or next(iter(book.operations), None)
        if call is not None:
            call.errors.append(OpError(code=snake(head), when=r.needs))
        return snake(head)
    if r.kind == "shared":
        _new_shared(run, snake(head), r.needs)
        return snake(head)
    if call := book.operation(head) if last else None:
        call.outs.append(Value(name=snake(last), means=r.needs))
        return f"{call.name}.{snake(last)}"
    owner = _owner(book, r, head if last else "")
    if not owner:
        _new_shared(run, "screen_memory", "what a screen keeps for itself")
        owner = "screen_memory"
    if r.kind == "state" and (thing := book.thing(owner)):
        word = snake(last or head)
        thing.states.append(DataState(id=f"{thing.id}.{word}", name=word, label=word.replace("_", " "), means=r.needs, reason=WHY))  # fmt: skip
        return f"{thing.name}.{word}"
    _new_field(book, NewFieldRow(owner=owner, name=last or head, type="text", means=r.needs))
    return f"{owner}.{snake(last or head)}"


def _owner(book: Book, r: NameRequest, head: str) -> str:
    """Where a value without a home belongs: what the name says, else the first record of the screen that asked."""
    screen = r.asked_by.partition(".")[0]
    routes = {x.id: x.name for x in book.routes}
    names = {t.name for t in book.things} | {s.name for s in book.shared} | set(routes.values())
    if head in names:
        return head
    if r.kind == "param":
        return routes.get(screen, "")
    if r.kind == "shared_field":
        return next((s.name for s in book.shared if screen in (*s.written_by, *s.read_by)), "") or next((s.name for s in book.shared), "")  # fmt: skip
    return next((t.name for t in book.things if screen in t.screens), "") or next((t.name for t in book.things), "")  # fmt: skip


def _spelled(book: Book, r: NameRequest, name: str) -> str:
    """``item.backBy`` as the records spell it: ``Item.back_by``."""
    if r.kind == "action":
        return snake(name.rpartition(".")[2])
    if exists(book, r.kind, name):
        return name
    head, _, last = name.partition(".")
    if last:
        if found := field_name(book, name):
            return found
        for owner in (camel(head), snake(head), pascal(head)):
            if exists(book, r.kind, f"{owner}.{snake(last)}"):
                return f"{owner}.{snake(last)}"
        return f"{head}.{snake(last)}"
    for word in (camel(name), snake(name), pascal(name)):
        if exists(book, r.kind, word):
            return word
    style = {"thing": pascal, "component": pascal, "operation": camel}.get(r.kind, snake)
    return style(name) or "value"
