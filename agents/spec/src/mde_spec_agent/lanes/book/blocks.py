"""How records and package lines are shown to a model. Every writer reads the same thing in the same words.

All of it is data (package, research, earlier answers): pass it only through inputs that are named in ``untrusted``, and
put it into the template under ``shared/data.jinja``.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from typing import Any

import yaml
from pydantic import BaseModel

from mde_spec_core.book import Book, PackageLine
from mde_spec_core.book.works import FieldType, Operation, Thing

HIDDEN = ("from_lines", "mark", "origin", "reason", "stand_in")


# ------------------------------------------------------------------------------------------------------- package lines
def line_text(x: PackageLine) -> str:
    """``SCR-003.action.2 [usual] Send order: Sends the order. -> SCR-007 (WRD-005)``"""
    case = f"{x.case}: " if x.case else ""
    to = f" -> {' or '.join(x.to)}" if x.to else ""
    words = f" ({', '.join(x.words)})" if x.words else ""
    why = f" (guessed because {x.reason})" if x.mark == "guess" and x.reason else ""
    return f"{x.id} [{x.mark}] {case}{x.text}{to}{words}{why}"


def lines_text(book: Book, *, records: Iterable[str] = (), ids: Iterable[str] = ()) -> str:
    """The lines of these package records (``SCR-003``, ``APP``) and these single lines, in the order of the package."""
    whole, single = set(records), set(ids)
    return "\n".join(line_text(x) for x in book.lines if x.record in whole or x.id in single)


def words_text(book: Book, ids: Iterable[str]) -> str:
    """The user's own sentences behind something."""
    wanted = set(ids)
    return "\n".join(f"{x.id} {x.text}" for x in book.lines if x.kind == "words" and x.id in wanted)


def refused_text(book: Book) -> str:
    """What must appear nowhere."""
    return "\n".join(
        f"{r.what}"
        + (f" (also called: {', '.join(r.also_called)})" if r.also_called else "")
        + (f". Goes with it: {'; '.join(r.falls_away)}" if r.falls_away else "")
        for r in book.refused
    )


def people_text(book: Book) -> str:
    return "\n".join(
        f"{p.id} {p.name}" + "".join(f"\n  {x.topic}: {x.text}" for x in p.lines)
        for p in book.people
    )


def app_text(book: Book) -> str:
    """What the app is, for whom, how it works without internet, which services it uses."""
    return "\n".join(f"{x.from_lines[0]} [{x.mark or x.origin}] {x.text}" for x in book.app)


def rules_text(book: Book, ids: Iterable[str]) -> str:
    wanted = set(ids)
    out: list[str] = []
    for r in book.rules:
        if r.id not in wanted:
            continue
        bits = [f"{r.id} [{r.mark or r.origin}] {r.text}"]
        if r.exceptions:
            bits.append(f"Exception: {r.exceptions}")
        if r.example.text:
            bits.append(f"Example: {r.example.text}")
        out.append(" ".join(bits))
    return "\n".join(out)


def points_text(book: Book, records: Iterable[str]) -> str:
    """The open points about these records, with the answer or the safe stand-in."""
    wanted = set(records)
    return "\n".join(
        f"{p.id} {p.question} "
        + (f"The user answered: {p.answer}" if p.answer else f"Open; until then: {p.stand_in}")
        for p in book.open_points
        if wanted & set(p.about)
    )


# ------------------------------------------------------------------------------------------------------------- screens
def screen_lines(book: Book, screens: Sequence[str]) -> str:
    """For each screen: its package lines, its rules in full, the open points, the messages that open it, the steps of
    paths that happen on it, and what the user said."""
    out: list[str] = []
    for s in screens:
        b = book.brief(s)
        kind = "main screen" if b.main else "ordinary screen"
        parts = [f"== {s} {b.name} ({kind}; {', '.join(b.people)}; {', '.join(b.features)})"]
        parts.append(lines_text(book, ids=b.lines))
        for title, text in (
            ("Rules that name this screen", rules_text(book, b.rules)),
            ("Open points", points_text(book, [s, *b.rules, *b.features])),
            ("Messages that open it", _messages(book, s)),
            ("Steps of paths here", _steps(book, s)),
            ("The user's own words behind it", words_text(book, b.words)),
        ):
            if text:
                parts.append(f"{title}:\n{text}")
        out.append("\n".join(parts))
    return "\n\n".join(out)


def _messages(book: Book, screen: str) -> str:
    return "\n".join(
        f"{m.id} when {m.when}: “{m.text}”" for m in book.messages if m.opens == screen
    )


def _steps(book: Book, screen: str) -> str:
    return "\n".join(
        f"{p.id}.step.{n} {p.name}: {s.does}"
        for p in book.paths
        for n, s in enumerate(p.steps, 1)
        if s.screen == screen
    )


def neighbours_text(book: Book, screens: Sequence[str]) -> str:
    """One line for each screen these lead to or are reached from: its number, name and job; below it the buttons there
    that open one of these, because what they promise ("with the same room chosen") has to be kept here."""
    mine = set(screens)
    near: set[str] = set()
    for x in book.lines:
        if x.record in mine:
            near.update(x.to)
        elif mine & set(x.to):
            near.add(x.record)
    out: list[str] = []
    for b in book.briefs:
        if b.id in near - mine:
            job = next((f.text for f in b.facts if f.topic == "job"), "")
            job = job or next(
                (x.text for x in book.lines if x.record == b.id and x.kind == "purpose"), ""
            )
            out.append(f"{b.id} {b.name}: {job}")
            out += [
                f"  {x.case or x.id} leads to {' or '.join(t for t in x.to if t in mine)}: {x.text}"
                for x in book.lines
                if x.record == b.id and x.kind == "action" and mine & set(x.to)
            ]
    return "\n".join(out)


def arrives_text(book: Book, screens: Sequence[str]) -> str:
    """What the finished sheets of other screens say about these: who opens them, with what in hand and with which words,
    and what must be shown here because it happened there. Not in the key of the answer (``keys.NOT_IN_KEY``)."""
    mine = set(screens)
    out: list[str] = []

    def names(*texts: str) -> bool:
        return any(s in mine for t in texts for s in re.findall(r"SCR-\d+", t))

    for w in book.works:
        if w.id in mine:
            continue
        for a in w.actions:
            if a.leads_to in mine:
                more = [f"hands over {', '.join(a.hands_over)}" if a.hands_over else "", f"back from there: {a.back_from_there}" if a.back_from_there else ""]  # fmt: skip
                out.append(
                    "; ".join([f"{a.id} “{a.label}” opens {a.leads_to}", *filter(None, more)])
                )
            out += [f"{a.id} opens {x.leads_to} when {x.when}" + (f"; hands over {', '.join(x.hands_over)}" if x.hands_over else "") for x in a.other_ways if x.leads_to in mine]  # fmt: skip
            out += [f"{f.id} opens {f.leads_to} and says “{f.says}”" for f in a.failures if f.leads_to in mine]  # fmt: skip
        out += [f"{m.id} {m.moment} {m.happens}" + (f" “{m.says}”" if m.says else "") for m in w.moments if names(m.happens, m.can_do, m.leads_to)]  # fmt: skip
        out += [f"{w.id} hands over: {x.text}" for x in w.handover if names(x.text)]
    return "\n".join(out)


# ----------------------------------------------------------------------------------------------- the name book of an order
def _type(x: Any) -> str:
    kind: FieldType = x.type
    many = "list of " if x.many else ""
    of = getattr(x, "refers_to", "") or getattr(x, "ref", "")
    choices = getattr(x, "choices", [])
    extra = f" of {of}" if of else f" ({' | '.join(choices)})" if choices else ""
    return f"{many}{kind}{extra}"


def thing_text(t: Thing) -> str:
    out = [f"{t.name} ({t.id}, “{t.label}”): {t.means}"]
    for f in t.fields:
        need = "" if f.required else ", may be missing"
        limits = f"; {f.limits}" if f.limits else ""
        out.append(f"  {t.name}.{f.name}: {_type(f)}{need}. {f.means}{limits}")
    if t.states:
        out.append("  states: " + ", ".join(f"{t.name}.{s.name} “{s.label}”" for s in t.states))
    for m in t.moves:
        out.append(f"  {m.frm or 'new'} -> {m.to}: {m.who} by {m.by}".rstrip())
    return "\n".join(out)


def operation_text(o: Operation) -> str:
    def values(rows: Sequence[Any]) -> str:
        shown = [
            f"{v.of + '.' if v.of else ''}{v.name}: {_type(v)}{'' if v.required else '?'}"
            + (f" (only with {v.with_error})" if v.with_error else "")
            # a field says itself what it means and which values it has; a value of the call's own has only this
            + (f" [{v.means}]" if v.means and not v.ref else "")
            for v in rows
        ]
        return ", ".join(shown) or "nothing"

    out = [f"{o.name} {o.method} {o.path} ({'signed in' if o.sign_in else 'also without sign-in'}): {o.does}"]  # fmt: skip
    out += [f"  goes in: {values(o.ins)}", f"  comes back: {values(o.outs)}"]
    if o.errors:
        out.append("  errors: " + "; ".join(f"{e.code} = {e.when}" for e in o.errors))
    for title, text in (
        ("a second same call", o.second_call),
        ("all or nothing", o.all_or_nothing),
        ("pages", o.paging),
        ("live", o.live),
    ):
        if text:
            out.append(f"  {title}: {text}")
    return "\n".join(out)


def route_text(book: Book, screen: str) -> str:
    r = next((x for x in book.routes if x.id == screen), None)
    if r is None:
        return screen
    needs = ", ".join(f"{p.name}: {p.type}" for p in r.needs)
    return f"{r.id} {r.name} {r.path}" + (f" (needs {needs})" if needs else "")


def names_text(book: Book, screens: Sequence[str], *, sheets: str = "") -> str:
    """The part of the name book these screens need: their routes in full, all other routes in one line each, the server
    calls and things of these screens, the calls no screen has claimed yet (signing in and the like), the shared state, the
    components. ``sheets``: finished sheets; a call or a shared state they only speak of belongs to it too."""
    mine = set(screens)
    words = set(re.findall(r"\w+", sheets))
    ops = [o for o in book.operations if mine & set(o.screens) or not o.screens or o.name in words]
    in_ops = {v.ref.partition(".")[0] for o in ops for v in (*o.ins, *o.outs) if v.ref}
    things = [t for t in book.things if mine & set(t.screens) or t.name in in_ops]
    shared = [
        x
        for x in book.shared
        if x.name in words
        or mine & {*x.written_by, *x.read_by}
        or any(x.name in r.works_on for r in book.routes if r.id in mine)
    ]  # fmt: skip
    said = " ".join(x.text for x in book.everywhere)
    beside = [
        x for x in book.shared if x not in shared and re.search(rf"\b{re.escape(x.name)}\b", said)
    ]
    own = [yaml_text([r for r in book.routes if r.id in mine], drop=HIDDEN)]
    parts = [
        ("Routes of these screens", "\n".join(own) if any(r.id in mine for r in book.routes) else ""),
        ("All other screens", "\n".join(route_text(book, b.id) + f" “{b.name}”" for b in book.briefs if b.id not in mine)),
        ("Server calls", "\n".join(operation_text(o) for o in ops)),
        ("Things", "\n".join(thing_text(t) for t in things)),
        ("Shared state on the phone", yaml_text(shared, drop=HIDDEN) if shared else ""),
        ("Shared state that the behaviour everywhere speaks of", "\n".join(f"{x.name}: {x.means} Holds {', '.join(f'{f.name} ({f.type})' for f in x.fields)}." for x in beside)),
        ("Components", "\n".join(f"{c.name}: {c.job}" for c in book.components)),
    ]  # fmt: skip
    return "\n\n".join(f"{title}:\n{text}" for title, text in parts if text.strip())


def other_calls_text(book: Book, screens: Sequence[str]) -> str:
    """Every call of other screens in one line, so that nobody asks for a name that exists, with what goes in and how it
    fails, so that nobody guesses it. It is no part of a key
    (``keys.NOT_IN_KEY``): a call that is reworded elsewhere is no reason to write this screen again."""
    mine = set(screens)
    out: list[str] = []
    for o in book.operations:
        if o.screens and not mine & set(o.screens):
            gives = ", ".join(v.name for v in o.outs if not v.of)
            fails = ", ".join(e.code for e in o.errors)
            out.append(f"{o.name}({', '.join(v.name for v in o.ins)}): {o.does}" + (f" Comes back: {gives}." if gives else "") + (f" Errors: {fails}." if fails else ""))  # fmt: skip
    return "\n".join(out)


# --------------------------------------------------------------------------------------------------------- any record
def _pruned(value: Any, drop: tuple[str, ...]) -> Any:
    if isinstance(value, dict):
        kept = {k: _pruned(v, drop) for k, v in value.items() if k not in drop}
        return {k: v for k, v in kept.items() if v not in ("", [], {}, None, False)}
    if isinstance(value, list):
        return [_pruned(v, drop) for v in value]
    return value


def yaml_text(records: BaseModel | Sequence[BaseModel], *, drop: tuple[str, ...] = ()) -> str:
    """Records as compact YAML without their empty fields: how a finished sheet is shown to the next writer."""
    rows = [records] if isinstance(records, BaseModel) else list(records)
    data = [_pruned(r.model_dump(mode="json"), drop) for r in rows]
    shown = data[0] if isinstance(records, BaseModel) else data
    return yaml.safe_dump(shown, allow_unicode=True, sort_keys=False, width=1000).rstrip()
