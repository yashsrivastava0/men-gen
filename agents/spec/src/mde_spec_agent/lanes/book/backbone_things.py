"""Step 3a, first part: the things with typed fields, states and changes, and the examples in numbers of the rules."""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence

from mde_spec_agent.lanes.book.backbone_brief import REPAIR_ROUND, drop, said
from mde_spec_agent.lanes.book.backbone_keep import give_ids, joined, keep_names, merged
from mde_spec_agent.lanes.book.backbone_links import (
    Links,
    buttons_text,
    even,
    settled_text,
    things_lines,
)
from mde_spec_agent.lanes.book.backbone_text import given_lines, pascal, snake, unique
from mde_spec_agent.lanes.book.blocks import rules_text
from mde_spec_agent.lanes.book.connecting import linked
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.things.mock import field_of
from mde_spec_agent.lanes.book.things.schema import FieldRow, MoveRow, StateRow, ThingsIn, ThingsOut
from mde_spec_agent.lanes.book.things.spec import CALL as THINGS
from mde_spec_agent.lanes.book.things.spec import lost_details
from mde_spec_core.book import Book, Finding, put
from mde_spec_core.book.print_global import thing_block
from mde_spec_core.book.works import (
    DataField,
    DataState,
    FieldType,
    Move,
    RuleExample,
    SharedField,
    SharedState,
    Thing,
)


def _examples_for(run: BookRun, links: Links, things: Sequence[str]) -> list[str]:
    """Rules with figures that touch these things and no thing of an earlier portion: each gets its example once."""
    before = links.things[: links.things.index(things[0])] if things else []
    done = set(links.rules_of_things(before))
    mine = [r for r in links.rules_of_things(things) if r not in done]
    figures = {r.id for r in run.book.rules if r.figures}
    return [r for r in mine if r in figures]


def names_that_exist(run: BookRun, things: Iterable[str]) -> str:
    """What the earlier book calls these things: shown to the writer, so that it uses the names again."""
    old = run.final.things if run.final else []
    out: list[str] = []
    for t in (t for t in (*old, *run.book.things) if t.id in set(things)):
        fields = ", ".join(f.name for f in t.fields if f.name not in ("id", "state"))
        states = ", ".join(s.name for s in t.states)
        out.append(f"{t.id} is {t.name}; fields: {fields}" + (f"; states: {states}" if states else ""))  # fmt: skip
    return "\n".join(dict.fromkeys(out))


def _beside(book: Book, part: Sequence[str]) -> list[str]:
    """The things these refer to: a formula may use their fields, so a repair has to know the names."""
    names = {f.refers_to for t in book.things if t.id in part for f in t.fields if f.refers_to}
    return [t.id for t in book.things if t.name in names and t.id not in part]


def _things_in(run: BookRun, links: Links, part: list[str], faults: list[str], examples: list[str] | None = None) -> ThingsIn:  # fmt: skip
    book = run.book
    rules = links.rules_of_things(part)
    features = {f for t in part for f in links.thing_features[t]}
    screens = [s for s in links.screens if features & set(links.screen_features[s])]
    messages = {m for x in book.lines if x.record in part and x.kind == "state" for m in x.about}
    messages |= {m.id for m in run.package.messages if features & set(m.features)}
    return ThingsIn(
        things=things_lines(book, part),
        others="\n".join(f"{t} “{book.line(t).text}”" for t in links.things if t not in part),
        rules=rules_text(book, rules),
        settled=settled_text(book, [*part, *features, *rules]),
        buttons=buttons_text(book, screens),
        messages="\n".join(f"{m.id} when {m.when}" for m in book.messages if m.id in messages),
        research=run.research.parts([*sorted(features), *screens], ("data", "rules", "limits")),
        people="\n".join(f"{p.id} {p.name}" for p in book.people),
        examples_for=_examples_for(run, links, part) if examples is None else examples,
        faults=faults,
        now="\n".join(x for t in book.things if t.id in part for x in thing_block(book, t))
        if faults
        else "",
        already=names_that_exist(run, [*part, *(_beside(book, part) if faults else ())]),
    )


async def write_things(run: BookRun, only: Sequence[str] = (), *, faults: Mapping[str, list[str]] | None = None, examples: list[str] | None = None) -> None:  # fmt: skip
    """Every thing of the package. With ``only`` these are written again because of ``faults``."""
    links, wrong = Links(run), dict(faults or {})
    things = [t for t in links.things if not only or t in only]
    if not things:
        return
    parts = await run.ask_all(
        THINGS,
        things,
        lambda part: _things_in(run, links, part, [x for t in part for x in wrong.get(t, [])], examples),
        size=even(len(things), run.limits.portions.things),
        round=REPAIR_ROUND if only else 1,
    )  # fmt: skip
    outs = [(part, got.output) for part, got in parts]
    names = _names(run, links, outs, set(only))
    for (part, got), (_, out) in zip(parts, outs, strict=True):
        lost = set(lost_details(_things_in(run, links, part, []), out))
        for t in part:
            _build(run, links, t, got, names, lost, anew=bool(only))
        _examples(run, got, anew=bool(only))
        drop(run, out.not_needed, only=[x.id for x in run.book.lines if x.record in part])
        run.made(got, [*part, *(e.rule for e in out.examples)])
    known = {t.name for t in run.book.things}
    for t in run.book.things:  # what lives only on the phone is no thing one can refer to
        for f in t.fields:
            f.refers_to = f.refers_to if f.refers_to in known else ""
    _give_shared_ids(run)


def _names(run: BookRun, links: Links, outs: list[tuple[list[str], ThingsOut]], anew: set[str]) -> dict[str, str]:  # fmt: skip
    """``{ENT-001: Order}``: one name for one thing, also when two portions chose the same; a name that exists stays."""
    out = {t.id: t.name for t in (run.final.things if run.final else [])}
    out |= {t.id: t.name for t in run.book.things}
    chosen = {row.thing: row.name for _, o in outs for row in o.things}
    for t in links.things:
        word = run.book.line(t).text
        if t not in out and (t in chosen or not anew):
            name = pascal(chosen.get(t, "") or word) or f"Thing{t[-3:]}"
            out[t] = unique(name, out.values(), [pascal(word)])
    return out


# ------------------------------------------------------------------------------------------------------- one thing
def _build(run: BookRun, links: Links, t: str, got: Answer[ThingsOut], names: Mapping[str, str], lost: set[str], *, anew: bool) -> None:  # fmt: skip
    book, out = run.book, got.output
    head = book.line(t)
    row = next((x for x in out.things if x.thing == t), None)
    count = next((x for x in book.lines if x.record == t and x.kind == "how_many"), None)
    old = next((x for x in (book.things if anew else run.previous.things if run.previous else []) if x.id == t), None)  # fmt: skip
    rows = [f for f in out.fields if f.thing == t]
    words = {x: book.line(x).text for x in links.things}
    for x in given_lines(things_lines(book, [t])):  # a detail that got lost becomes a plain field
        if x.id in lost and x.kind == "detail":
            rows.append(field_of(t, x, words))
            run.note("things", f"{x.id} was lost and became a field of its own", [t])
    states = _states(run, t, [s for s in out.states if s.thing == t], old, got, anew=anew)
    # id and state are written by code; a row for one of them only says which lines are behind it
    own = {"id", "state"} if states else {"id"}
    was = {tuple(f.from_lines): f.name for f in old.fields if f.name in own and f.from_lines} if old else {}  # fmt: skip
    called = [(was.get(tuple(f.from_lines)) or snake(f.name), f) for f in rows]
    behind = {n: [x for name, f in called if name == n for x in f.from_lines] for n in sorted(own)}
    fields = _fields(
        run, t, [f for name, f in called if name not in own], names, old, got, anew=anew
    )
    thing = Thing(
        id=t,
        name=names[t],
        label=head.text,
        means=(row.means if row else "") or head.text,
        how_many=count.text if count else "",
        whose=row.whose if row else "",
        screens=links.screens_of_thing(t),
        **sourced(run, [t, *([count.id] if count else []), *head.words]),
    )
    if old is not None and not anew and run.stays([t], got, call=THINGS.id):
        thing.means, thing.whose = old.means, old.whose
    if row and row.lives == "phone":
        _on_the_phone(run, thing, fields, states)
        return
    thing.states = states
    thing.fields = _code_fields(run, t, fields, states, behind)
    thing.moves = _moves(
        run, t, [m for m in out.moves if m.thing == t], states, old, got, anew=anew
    )
    put(book.things, thing)


def _source(run: BookRun, x: FieldRow | StateRow | MoveRow) -> dict[str, object]:
    return sourced(run, x.from_lines, origin=x.origin, reason=x.reason, stand_in=getattr(x, "stand_in", ""))  # fmt: skip


def _fields(run: BookRun, t: str, rows: list[FieldRow], names: Mapping[str, str], old: Thing | None, got: Answer[ThingsOut], *, anew: bool) -> list[DataField]:  # fmt: skip
    by_word = {run.book.line(k).text.casefold(): v for k, v in names.items() if k in {x.id for x in run.book.lines}}  # fmt: skip
    by_word |= {v.casefold(): v for v in names.values()}
    new: list[DataField] = []
    for f in rows:
        name = snake(f.name)
        if not name or any(x.name == name for x in new):
            continue
        refers = f.refers_to.strip()
        refers = names.get(refers) or by_word.get(refers.casefold(), "")
        new.append(
            DataField(
                id=f"{t}.{name}",
                name=name,
                type="reference" if refers and f.type in ("id", "list", "text") else f.type,
                means=f.means.strip(),
                required=f.required,
                many=f.many or f.type == "list",
                choices=[snake(c) for c in f.choices] if f.type == "choice" else [],
                refers_to=refers,
                unit="smallest unit" if f.type == "money" else f.unit,
                limits=f.limits,
                written_by=f.written_by,
                seen_by=f.seen_by,
                formula=f.formula.strip(),
                example=f.example,
                **_source(run, f),  # type: ignore[arg-type]
            )
        )
    if old is not None:
        before = [x for x in old.fields if x.name != "id" and not (old.states and x.name == "state")]  # fmt: skip
        _rename(new, before, t)
        new = joined(run, before, new, got, anew=anew, owner=[t], call=THINGS.id)
    return new


def _rename(new: Sequence[DataField | DataState], old: Sequence[DataField | DataState], t: str) -> dict[str, str]:  # fmt: skip
    """A field or state that rests on the same lines as before gets its earlier name back."""
    back = keep_names([(x.name, tuple(x.from_lines)) for x in new], [(x.name, tuple(x.from_lines)) for x in old])  # fmt: skip
    for x in new:
        if x.name in back:
            x.name = back[x.name]
            x.id = f"{t}.{x.name}"
    return back


def _states(run: BookRun, t: str, rows: list[StateRow], old: Thing | None, got: Answer[ThingsOut], *, anew: bool) -> list[DataState]:  # fmt: skip
    labels = {x.id: x.case for x in run.book.lines if x.record == t and x.kind == "state"}
    new: list[DataState] = []
    for s in rows:
        name = snake(s.name)
        if not name or any(x.name == name for x in new):
            continue
        label = next((labels[n] for n in s.from_lines if labels.get(n)), name.replace("_", " "))
        new.append(DataState(id=f"{t}.{name}", name=name, label=label, means=s.means.strip(), start=s.start, final=s.final, **_source(run, s)))  # type: ignore[arg-type]  # fmt: skip
    if old is not None:
        _rename(new, old.states, t)
        new = joined(run, old.states, new, got, anew=anew, owner=[t], call=THINGS.id)
    if new and not any(s.start for s in new):
        new[0].start = True
    for extra in [s for s in new if s.start][1:]:  # one start: the first the package names
        extra.start = False
    return new


def _code_fields(run: BookRun, t: str, fields: list[DataField], states: list[DataState], behind: Mapping[str, list[str]]) -> list[DataField]:  # fmt: skip
    """``id`` for every thing, ``state`` where there are states, and no field with the name of a state."""
    taken = {s.name for s in states}
    for f in fields:
        if f.name in taken:
            f.name = f"{f.name}_at" if f.type in ("moment", "date", "time") else f"is_{f.name}"
            f.id = f"{t}.{f.name}"

    def own(name: str, kind: FieldType, means: str, reason: str, choices: Sequence[str] = ()) -> DataField:  # fmt: skip
        source = sourced(run, behind.get(name, []), reason=reason)
        return DataField(id=f"{t}.{name}", name=name, type=kind, means=means, choices=list(choices), written_by="server", **source)  # fmt: skip

    out = [own("id", "id", "number of the record", "Every record needs one.")]
    if states:
        why = "It follows from the changes of the thing."
        out.append(own("state", "choice", "the state it is in", why, [s.name for s in states]))
    return [*out, *fields]


def _moves(run: BookRun, t: str, rows: list[MoveRow], states: list[DataState], old: Thing | None, got: Answer[ThingsOut], *, anew: bool) -> list[Move]:  # fmt: skip
    known = {s.name for s in states}
    by_label = {snake(s.label): s.name for s in states}
    messages = {m.id for m in run.book.messages}
    people = {p.id: p.name for p in run.book.people}
    on = {b.id: " or ".join(people[p] for p in b.people if p in people) for b in run.book.briefs}

    def state(name: str) -> str:
        key = snake(name)
        return key if key in known else by_label.get(key, key)

    new = [
        Move(
            id="",
            frm=state(m.frm) if m.frm.strip() else "",
            to=state(m.to),
            who=m.who.strip() or on.get(m.by.strip()[:7], ""),  # whoever sees that button
            by=m.by.strip(),
            others_see=m.others_see.strip(),
            message=m.message.strip() if m.message.strip() in messages else "",
            **_source(run, m),  # type: ignore[arg-type]
        )
        for m in rows
        if m.to.strip()
    ]
    before = old.moves if old is not None else []
    if not anew:
        new = merged(run, before, new, got, owner=[t], call=THINGS.id)
    final = run.final
    last = next((x for x in final.things if x.id == t), None) if final else None

    def same(
        a: Move, b: Move
    ) -> bool:  # the finished book names the button, the new row still says its words
        by = {b.by, linked(final, b.by)} if final else {b.by}
        return (a.frm, a.to) == (b.frm, b.to) and a.by in by

    return give_ids(new, last.moves if last else before, lambda n: f"{t}.move.{n}", same=same)


def _on_the_phone(run: BookRun, thing: Thing, fields: list[DataField], states: list[DataState]) -> None:  # fmt: skip
    """A thing only this phone needs is no record of the server but shared state; the ways say later who reads it."""
    book = run.book
    book.things = [t for t in book.things if t.id != thing.id]
    lines = [thing.id, *thing.from_lines, *(n for x in (*fields, *states) for n in x.from_lines)]
    shared = SharedState(
        id="",
        name=snake(thing.name),
        means=thing.means,
        kept="on this phone",
        fields=[SharedField(name=f.name, type=f.type, many=f.many, means=f.means, refers_to=f.refers_to, choices=f.choices) for f in fields],
        **sourced(run, dict.fromkeys(lines)),
    )  # fmt: skip
    book.shared = [s for s in book.shared if s.name != shared.name] + [shared]


def _give_shared_ids(run: BookRun) -> None:
    before = run.final.shared if run.final else []
    run.book.shared = give_ids(run.book.shared, before, lambda n: f"SHD-{n:02d}", same=lambda a, b: a.name == b.name)  # fmt: skip


# -------------------------------------------------------------------------------------------------------- examples
def _examples(run: BookRun, got: Answer[ThingsOut], *, anew: bool) -> None:
    out = got.output
    before = {r.id: r.example for r in (run.previous.rules if run.previous else [])}
    rows = {e.rule.strip(): e for e in out.examples}
    for r in run.book.rules:
        if (
            not anew
            and before.get(r.id) not in (None, RuleExample())
            and run.stays([r.id], got, call=THINGS.id)
        ):
            r.example = before[r.id]
        elif (e := rows.get(r.id)) and (anew or r.example == RuleExample()):
            r.example = RuleExample(formula=e.formula.strip(), inputs=e.inputs, expected=e.expected.strip(), text=e.text.strip())  # fmt: skip


# ---------------------------------------------------------------------------------------------------------- repair
async def repair_things(run: BookRun, findings: list[Finding]) -> None:
    """Things a check found wrong are written again as a whole; a rule whose example is wrong goes with its thing."""
    links = Links(run)
    faults: dict[str, list[str]] = {}
    examples: list[str] = []
    for f in findings:
        head = f.where.partition(".")[0]
        if head in links.things:
            faults.setdefault(head, []).append(said(f))
            continue
        examples.append(head)
        near = next((t for t in links.things if head in links.rules_of_things([t])), "")
        if near:
            faults.setdefault(near, []).append(said(f))
    if faults:
        await write_things(run, list(faults), faults=faults, examples=examples)
