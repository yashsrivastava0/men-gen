"""Step 3a, third part: the server calls, written for a few things and the screens about them, joined to one list by code."""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Sequence
from typing import Any

from mde_spec_agent.lanes.book.backbone_brief import REPAIR_ROUND, drop, said
from mde_spec_agent.lanes.book.backbone_join import as_calls, melt, one_list, shape, tidy
from mde_spec_agent.lanes.book.backbone_keep import give_ids
from mde_spec_agent.lanes.book.backbone_links import (
    Links,
    buttons_text,
    facts_text,
    settled_text,
)
from mde_spec_agent.lanes.book.backbone_ways import signs_in, things_short
from mde_spec_agent.lanes.book.blocks import route_text, rules_text, yaml_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.operations.mock import add_move
from mde_spec_agent.lanes.book.operations.schema import OperationsIn, OperationsOut
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.operations.spec import lost_moves
from mde_spec_core.book import Book, Finding
from mde_spec_core.book.standard_calls import (
    DEVICE,
    REFRESH,
    SIGN_IN,
    SIGN_IN_WAYS,
    UPLOAD,
    common_errors,
    standard_calls,
)
from mde_spec_core.book.works import Move, Operation, SharedField, SharedState, Thing

ACCOUNT_GROUPS = ("getting_in", "own_profile", "settings_account")  # groups of agent 1's features


# ------------------------------------------------------------------------------------------------------ what it is given
def _change(m: Move) -> str:
    sent = f" sends {m.message}," if m.message else ""
    return f"  {m.id} {m.frm or 'new'} -> {m.to}: {m.who or 'somebody'},{sent} by {m.by}"


def _from(m: Move) -> str:
    """The screen whose button makes this change; "" for time and the outside."""
    return found[1] if (found := re.match(r"(SCR-\d+):", m.by)) else ""


def thing_in_full(t: Thing, elsewhere: Collection[str] = ()) -> str:
    """Every field with type, limits, writer and formula; the changes with their numbers, so that a call can name them. A
    change that a screen of another order sets off (``elsewhere``) is written there."""
    out = [f"{t.name} ({t.id}, “{t.label}”; on {', '.join(t.screens) or 'no screen'}): {t.means}"]
    if t.whose:
        out.append(f"  whose: {t.whose}")
    for f in t.fields:
        kind = f"{'list of ' if f.many else ''}{f.type}" + (f" of {f.refers_to}" if f.refers_to else "")  # fmt: skip
        bits = [f"{f.name}: {kind}{'' if f.required else ', may be missing'}", f.means]
        bits.append(f"one of {', '.join(f.choices)}" if f.choices else "")
        bits.append(f.limits)
        bits.append(f"written by {f.written_by}" if f.written_by else "")
        bits.append(f"seen by {f.seen_by}" if f.seen_by else "")
        bits.append(f"worked out: {f.formula}" if f.formula else "")
        out.append("  " + "; ".join(b.rstrip(".") for b in bits if b))
    if t.states:
        out.append("  states: " + "; ".join(f"{s.name} ({s.means.rstrip('.')})" for s in t.states))
    for m in t.moves:
        other = _from(m) in elsewhere
        out.append(f"  {m.frm or 'new'} -> {m.to}: on {_from(m)}, whose call is written elsewhere" if other else _change(m))  # fmt: skip
    return "\n".join(out)


def moves_text(things: Iterable[Thing], screens: Collection[str]) -> str:
    """The changes of these things that a button of these screens makes."""
    out: list[str] = []
    for t in things:
        if mine := [_change(m) for m in t.moves if _from(m) in screens]:
            out += [f"{t.name} ({t.id}):", *mine]
    return "\n".join(out)


def _shared_text(rows: Iterable[SharedState]) -> str:
    def words(f: SharedField) -> str:
        values = " | ".join(f.choices) or f.means.rstrip(".") if f.type == "choice" else ""
        return f"{f.name} {f.type}" + (f" ({values})" if values else "")

    return "\n".join(f"{s.name}: {s.means.rstrip('.')}. {', '.join(map(words, s.fields))}" for s in rows)  # fmt: skip


def call_line(o: Operation) -> str:
    """``takeItem POST /items/{item_id}/take: ... in: item_id, days; out: item, back_by; errors: already_taken``"""

    def names(rows: Sequence[object]) -> str:
        return ", ".join(f"{v.of + '.' if v.of else ''}{v.name}" for v in rows) or "nothing"  # type: ignore[attr-defined]

    errors = ", ".join(e.code for e in o.errors) or "none"
    return f"{o.name} {o.method} {o.path}: {o.does.rstrip('.')}. in: {names(o.ins)}; out: {names(o.outs)}; errors: {errors}"  # fmt: skip


def codes_text(book: Book) -> str:
    codes = {e.code: e.when for o in book.operations for e in o.errors}
    codes |= {c: e.when for c, e in common_errors().items()}
    return "\n".join(f"{c}: {when}" for c, when in sorted(codes.items()))


def people_text(run: BookRun) -> str:
    somebody = signs_in(run)
    out: list[str] = []
    for p in run.book.people:
        how = next((x.text for x in p.lines if x.topic == "signs_in"), "yes") if somebody else ""
        bits = [f"signs in: {how}" if how else ""]
        bits += [f"{x.topic.replace('_', ' ')}: {x.text}" for x in p.lines if x.topic in ("may_see", "may_change", "never_sees")]  # fmt: skip
        out.append(f"{p.id} {p.name}: " + "; ".join(b.rstrip(". ") for b in bits if b))
    return "\n".join(out)


def account_area(run: BookRun, areas: Sequence[tuple[list[str], list[str]]]) -> int:
    """The one order that writes signing in and the account: the one with most screens about them; -1 when nobody signs in."""
    if not signs_in(run):
        return -1
    group = {f.id: f.group for f in run.package.features}

    def about(screens: Sequence[str]) -> int:
        return sum(group.get(f, "") in ACCOUNT_GROUPS for s in screens for f in run.book.brief(s).features)  # fmt: skip

    score = [about(screens) for _, screens in areas]
    return score.index(max(score)) if score and max(score) else 0


def _standard(run: BookRun, things: Sequence[str], account: bool) -> str:
    """The ready-made calls: those of the way of signing in the package speaks of (all of them when it says nothing), and
    sending a file where a thing of this order holds one."""
    out: list[Operation] = []
    if account:
        said = [x.text for p in run.book.people for x in p.lines if x.topic == "signs_in"]
        said += [f.name for f in run.package.features if f.group == "getting_in"]
        spoken = [way for way in SIGN_IN_WAYS if re.search(rf"\b{way}", " ".join(said), re.I)]
        others = {n for w, names in SIGN_IN_WAYS.items() if spoken and w not in spoken for n in names}  # fmt: skip
        others |= {UPLOAD} if any(m.opens for m in run.book.messages) else {UPLOAD, DEVICE}
        out += [o for n, o in standard_calls().items() if n not in others]
    held = [f.type for t in run.book.things if t.id in things for f in t.fields]
    if {"picture", "file"} & set(held):
        out.append(standard_calls()[UPLOAD])
    return "\n".join(call_line(o) for o in out)


def names_that_exist(run: BookRun, wanted: Iterable[str] | None = None) -> str:
    old = run.final.operations if run.final else []
    rows = {o.name: o for o in (*old, *run.book.operations)}
    names = set(wanted) if wanted is not None else set(rows)
    return "\n".join(call_line(o) for n, o in rows.items() if n in names)


def _area_in(run: BookRun, links: Links, things: Sequence[str], screens: Sequence[str], *, account: bool = False, taken: str = "", faults: Sequence[str] = ()) -> OperationsIn:  # fmt: skip
    book = run.book
    mine = [t for t in book.things if t.id in things]
    features = {f for t in things for f in links.thing_features[t]}
    features |= {f for s in screens for f in links.screen_features[s]}
    rules = [r.id for r in book.rules if set(r.screens) & set(screens)]
    rules += [r for r in links.rules_of_things(things) if r not in rules]
    old = run.final.operations if run.final else []
    return OperationsIn(
        task="area",
        things="\n".join(thing_in_full(t, set(links.screens) - set(screens)) for t in mine),
        moves=moves_text([t for t in book.things if t.id not in things], screens),
        others=things_short(book, [t.id for t in book.things if t.id not in things] or ["none"]),
        screens=facts_text(book, screens),
        buttons=buttons_text(book, screens),
        routes="\n".join(route_text(book, s) for s in screens),
        shared=_shared_text(book.shared),
        people=people_text(run),
        rules=rules_text(book, rules),
        research=run.research.parts(
            [*sorted(features), *screens], ("data", "rules", "limits", "goes_wrong")
        ),
        settled=settled_text(book, [*things, *screens, *features, *rules]),
        standard=_standard(run, things, account),
        taken=taken,
        codes=codes_text(Book(operations=[])),
        faults=list(faults),
        already=names_that_exist(run, [o.name for o in old if set(o.screens) & set(screens)]),
    )


# ------------------------------------------------------------------------------------------------------------ writing
async def write_operations(run: BookRun) -> None:
    """One order for each area; every screen and every change of state belongs to exactly one."""
    links, book = Links(run), run.book
    areas = links.areas(run.limits.portions.operations_things)
    if not any(screens or things for things, screens in areas):
        return
    accounts = areas[at] if (at := account_area(run, areas)) >= 0 else None

    taken = _standard(run, (), True) if accounts else ""

    def given(part: Sequence[tuple[list[str], list[str]]]) -> OperationsIn:
        mine = part[0] is accounts
        return _area_in(run, links, *part[0], account=mine, taken="" if mine else taken)

    parts = await run.ask_all(
        OPERATIONS,
        areas,
        given,
        size=1,
        name=_area_name,
        about=lambda a: [*a[0], *a[1]],
    )
    calls: list[list[Operation]] = []
    for part, got in parts:
        out = got.output
        _patch(run, given(part), out)
        calls.append(as_calls(run, out))
        drop(run, out.not_needed)
    old = run.previous.operations if run.previous else []
    rows = _kept(
        run, old, one_list(calls, old), [(set(got_about(part)), got) for part, got in parts]
    )
    last = run.final.operations if run.final else []
    book.operations = give_ids(rows + _always(run, rows), last, _op, same=_same_call)
    tidy(book)
    for (_, got), mine in zip(parts, calls, strict=True):
        names = {o.name for o in mine}
        run.made(got, [o.id for o in book.operations if o.name in names])


def _area_name(area: tuple[list[str], list[str]]) -> str:
    things, screens = area
    return things[0] if things else screens[0] if screens else "whole app"


def _op(n: int) -> str:
    return f"OP-{n:02d}"


def _same_call(a: Operation, b: Operation) -> bool:
    return a.name == b.name


def _patch(run: BookRun, given: OperationsIn, out: OperationsOut) -> None:
    """A change of state nobody wrote a call for gets a plain one."""
    names = {t.id: t.name for t in run.book.things}
    for move in lost_moves(given, out):
        thing = move[0].partition(".")[0]
        add_move(out, names.get(thing, thing), move, signs_in(run))
        run.note("operations", f"{move[0]} had no call; code wrote a plain one", [thing])


def got_about(part: Sequence[tuple[list[str], list[str]]]) -> list[str]:
    return [n for things, screens in part for n in (*things, *screens)]


def _kept(run: BookRun, old: Sequence[Operation], new: list[Operation], asked: Sequence[tuple[set[str], Answer[Any]]]) -> list[Operation]:  # fmt: skip
    """A call whose lines did not change stays as it was; a name that exists stays while its lines do. ``asked``: which
    answer spoke of which things and screens."""
    if not old:
        return new

    def stays(o: Operation) -> bool:
        near = {n.partition(".")[0] for n in o.from_lines} | set(o.screens)
        got = [answer for numbers, answer in asked if near & numbers]
        anew = next((x for x in got if not x.earlier), got[0] if got else None)
        return run.stays(o.from_lines, anew, call=OPERATIONS.id)

    keep = [o.model_copy(deep=True) for o in old if stays(o)]
    held = {n for o in keep for n in o.from_lines}
    same = {o.name for o in keep} | {str(shape(o)) for o in keep}
    fresh = [o for o in new if o.name not in same and str(shape(o)) not in same]
    if keep:
        fresh = [o for o in fresh if not stays(o) or set(o.from_lines) - held]
    rows = [*keep, *fresh]
    lines = {x.id for x in run.book.lines}
    have = {o.name for o in rows}
    rows += [o.model_copy(deep=True) for o in old if o.name not in have and lines & set(o.from_lines)]  # fmt: skip
    return rows


def _always(run: BookRun, rows: Sequence[Operation]) -> list[Operation]:
    """What no screen asks for and every app with these abilities needs: a session is renewed, a phone gets messages."""
    names = {o.name for o in rows}
    wanted: list[str] = []
    if names & set(SIGN_IN):
        wanted.append(REFRESH)
        if any(m.opens for m in run.book.messages):
            wanted.append(DEVICE)
    return [standard_calls()[n].model_copy(deep=True) for n in wanted if n not in names]


# ------------------------------------------------------------------------------------------------------------- repair
async def repair_operations(run: BookRun, findings: list[Finding]) -> None:
    """Calls a check found wrong or missing are written once more, together with what is said about their screens. A call that
    comes back takes the place of the old one; the others stay."""
    links, book = Links(run), run.book
    areas = links.areas(run.limits.portions.operations_things)
    texts: dict[int, list[str]] = {}
    for f in findings:
        about = {f.where.partition(".")[0], f.order.partition(":")[2].partition(".")[0]}
        call = next((o for o in book.operations if o.name in about or o.id in about), None)
        if call is not None:
            about |= {*call.screens, *(n.partition(".")[0] for n in call.from_lines)}
        near = [n for n, (things, screens) in enumerate(areas) if about & {*things, *screens}]
        texts.setdefault(near[0] if near else 0, []).append(said(f))

    def given(part: Sequence[int]) -> OperationsIn:
        things, screens = areas[part[0]]
        got = _area_in(run, links, things, screens, faults=texts[part[0]])
        mine = [o for o in book.operations if set(o.screens) & set(screens)]
        got.calls = "\n".join(call_line(o) for o in mine)
        words = set(re.findall(r"[\w-]+", " ".join(texts[part[0]])))
        named = [o for o in book.operations if words & {o.name, o.id}]
        got.now = yaml_text(named, drop=("mark",)) if named else ""
        return got

    parts = await run.ask_all(
        OPERATIONS,
        sorted(texts),
        given,
        size=1,
        name=lambda n: _area_name(areas[n]),
        round=REPAIR_ROUND,
    )
    for _, got in parts:
        add_calls(run, as_calls(run, got.output))
        run.made(got, [o.id for o in book.operations if o.name in {c.name for c in got.output.calls}])  # fmt: skip


def add_calls(run: BookRun, new: Sequence[Operation], *, replace: bool = True) -> dict[str, str]:
    """New calls beside those that stand. One with the name or the address of an existing call is that call: written again
    (``replace``), or with its new values added. The result says which name each one has now."""
    book, names = run.book, {}
    for o in new:
        old = next((x for x in book.operations if x.name == o.name or shape(x) == shape(o)), None)
        if old is None:
            names[o.name] = o.name
            book.operations.append(o)
            continue
        names[o.name] = old.name
        if replace:
            o.id, o.name = old.id, old.name
            o.screens = list(dict.fromkeys([*o.screens, *old.screens]))
            o.from_lines = list(dict.fromkeys([*o.from_lines, *old.from_lines]))
            book.operations[book.operations.index(old)] = o
        else:
            melt(old, o)
    before = run.final.operations if run.final else []
    book.operations = give_ids(book.operations, before, _op, same=_same_call)
    tidy(book)
    return names
