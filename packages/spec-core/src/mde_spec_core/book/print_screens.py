"""``works/screens/<SCR>.md`` and ``works/paths/<FLW>.md``: one complete sheet each, read without any other sheet.

The rules that count on a screen are written out in full, the server calls it uses and the state it shares stand with it,
so that a worker can build from the sheet and the few global files of its portion."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Collection, Sequence

from .book import Book
from .print_common import (
    ORIGIN_KEY,
    bare,
    bullets,
    bundled,
    clean,
    doc,
    ended,
    for_everybody,
    joined,
    listed,
    mark,
    pairs,
    section,
    settled_in,
    table,
    tag,
)
from .screens import Action, ScreenBrief, ScreenWorks
from .works import (
    DataField,
    Decision,
    Operation,
    PathSheet,
    Route,
    Rule,
    SharedField,
    SharedState,
    Value,
)


def uses(w: ScreenWorks) -> dict[str, list[str]]:
    """The server calls and shared states a sheet names, in the order it names them."""
    calls: list[str] = []
    states: list[str] = []
    refs = [s for p in w.parts for s in p.sources]
    for a in w.actions:
        calls += [a.operation, *a.reloads]
        refs += [s.comes_from for s in a.sends]
        refs += [*a.handed_over, *a.empties]
    calls += [r.partition(".")[0] for r in refs]
    states += [r.partition(".")[0].rpartition("=")[2] for r in refs]
    states += [i.writes.partition(".")[0] for i in w.inputs]
    for a in w.actions:
        states += [h.partition("=")[2].partition(".")[0] for h in a.handed_over]
    return {"calls": calls, "shared": states}


def screen_operations(book: Book, w: ScreenWorks) -> list[Operation]:
    """The calls this screen makes or names: those of its buttons and values, and those its sentences name."""
    reloaded = {r.partition(".")[0] for a in w.actions for r in a.reloads}
    named = set(
        re.findall(r"\w+", w.model_dump_json(exclude={"actions": {"__all__": {"reloads"}}}))
    )
    by_name = {o.name: o for o in book.operations}
    out = [by_name[n] for n in dict.fromkeys(uses(w)["calls"]) if n in by_name]
    out = [o for o in out if o.name not in reloaded or o.name in named]
    return out + [
        o for o in book.operations if o not in out and (o.name in named or
        (w.id in o.screens and o.name not in reloaded))
    ]  # fmt: skip


def rules_of(book: Book, w: ScreenWorks | None, brief: ScreenBrief | None) -> list[Rule]:
    wanted = dict.fromkeys([*(w.rules if w else []), *(brief.rules if brief else [])])
    if w:
        wanted.update(dict.fromkeys(r for p in w.parts for r in p.rules))
    by_id = {r.id: r for r in book.rules}
    return [by_id[str(r)] for r in wanted if r in by_id]


def _all_rules(
    book: Book, w: ScreenWorks, brief: ScreenBrief | None, mentioned: set[str]
) -> list[Rule]:
    mine = rules_of(book, w, brief)
    return mine + [r for r in book.rules if r.id in mentioned and r not in mine]


def _route(book: Book, screen: str) -> Route | None:
    return next((r for r in book.routes if r.id == screen), None)


def _about(screen: str, about: list[str]) -> bool:
    return any(x == screen or x.startswith(f"{screen}.") for x in about)


def _head(book: Book, w: ScreenWorks, brief: ScreenBrief | None) -> list[str]:
    who = brief.people if brief else []
    names = {p.id: p.name for p in book.people}
    r = _route(book, w.id)
    out = pairs(
        [
            ("Job", w.job),
            ("First question of the person", w.first_question),
            ("Who", joined(f"{names.get(p, p)} ({p})" for p in who)),
            ("Kind", joined(["main screen" if w.main else "", w.kind.replace("_", " ")])),
        ]
    )
    if r is None:
        return out
    needs = joined(
        f"`{p.name}` ({p.type}{'' if p.required else ', optional'}: {p.means})" for p in r.needs
    )
    out += [
        "",
        f"**Route:** `{r.path}`, name `{r.name}`, {tag(r)}",
        "",
        *pairs(
            [
                ("Needs", needs or "no parameters"),
                ("Starts from the shared state", joined(f"`{x}`" for x in r.works_on)),
                ("Sign in", r.sign_in.replace("_", " ")),
                ("Opened from", joined(x for x in r.opened_from if x.startswith("SCR-"))),
                ("Opened from outside", joined(r.from_outside)),
                ("When something is missing", r.when_missing),
                ("Not allowed", r.not_allowed),
                ("Back", r.back),
                ("After leaving", r.after_leaving),
            ]
        ),
    ]
    return out


def _shared(book: Book, w: ScreenWorks, said: str) -> list[str]:
    """What this sheet works on: the fields it names with their meaning, the others with what they hold. Who writes a state
    and when it is emptied is the business of the foundation (``global/shared-state.md``); the buttons here say what they
    do."""
    r = _route(book, w.id)
    wanted = dict.fromkeys([*(r.works_on if r else []), *uses(w)["shared"]])
    named = set(re.findall(r"\w+", said))
    # a state named in a sentence only ("the sentence goes into arrival_note"); a name of one word may be a plain word
    wanted |= dict.fromkeys(s.name for s in book.shared if "_" in s.name and s.name in named)
    rows: dict[str, None] = {}
    asks = {o.name for o in screen_operations(book, w)}
    out: list[str] = []
    for s in book.shared:
        if s.name not in wanted:
            continue
        used = [f for f in s.fields if f.name in named]
        brought = {
            f.name: _brought(book, s, f, asks, named)
            for f in used
            if f.type == "list" and f.refers_to
        }
        rows |= dict.fromkeys(f.refers_to for f in used if f.name in brought and not brought[f.name])  # fmt: skip
        fields = joined(f"`{f.name}` ({_holds(f)}: {bare(f.means)})" for f in used)
        rest = joined(
            f"`{f.name}` ({_holds(f)}{': ' + bare(f.means) if f.type == 'choice' else ''})"
            for f in s.fields
            if f not in used
        )
        out.append(
            f"- `{s.name}`: {ended(s.means)} Kept: {ended(s.kept)}"
            + (f" Fields: {fields}." if fields else "")
            + (f" Also in it, not named on this sheet: {rest}." if rest else "")
            + "".join(f" {ended(x)}" for x in brought.values() if x)
        )
    for t in book.things:
        if t.name in rows:
            told = joined(f"`{f.name}`" for f in t.fields if f.name in named)
            out.append(f"- Of a row of `{t.name}` this sheet needs: {told}.")
    return out


def _brought(book: Book, state: SharedState, f: SharedField, asks: Collection[str], named: Collection[str]) -> str:  # fmt: skip
    """The rows of a kept list under the names of the call that fills it: the answer calls a thing ``item_id`` where the
    thing itself says ``id``, and two builders who read only one of the two would not find each other's rows."""
    calls = [
        (len({*o.screens} & {*state.written_by}), o)
        for o in book.operations
        if o.method == "GET"
        and any(v.name == f.name and v.many and not v.with_error for v in o.outs)
        and any(v.of == f.name and v.ref == f"{f.refers_to}.id" for v in o.outs)
    ]
    near, call = max(calls, key=lambda x: x[0], default=(0, None))
    if call is None or not near:
        return ""
    if call.name in asks:  # its values stand below, with the server calls of this sheet
        return f"A row of `{f.name}` has the names `{call.name}` gives it"
    back = [v for v in call.outs if not v.with_error and (v.name in named or v.type in ("id", "reference"))]  # fmt: skip
    names = [_short_value(book, v) for v in back if v.of == f.name]
    of = {v.of for v in back}
    inner = [v.name for v in back if v.of == f.name and v.name in of]  # the lines of an order
    deep = [f"in {x}: {joined(_short_value(book, v) for v in back if v.of == x)}" for x in inner]
    return f"A row of `{f.name}` has the names `{call.name}` gives it: {'; '.join([joined(names), *deep])}"


def _short_value(book: Book, v: Value) -> str:
    """The name; of a number also what it means, because two people read "count" in two ways."""
    means = _in_short(book, v) if v.type == "whole_number" else ""
    return f"`{v.name}`" + (f" ({means})" if means else "")


def _in_short(book: Book, v: Value) -> str:
    return re.split(r"[;,:(]", _means(book, v))[0].strip()


def _holds(f: SharedField) -> str:
    if f.type == "list":
        return f"list of `{f.refers_to}`" if f.refers_to else "list"
    kind = f"id of `{f.refers_to}`" if f.type == "reference" and f.refers_to else f.type
    return f"{kind}, one for each" if f.many else kind


def _parts(w: ScreenWorks) -> list[str]:
    rows = [
        (
            f"`{p.id.rpartition('.')[2]}`",
            (f"In place of `{p.in_place_of.rpartition('.')[2]}`: " if p.in_place_of else "")
            + p.what,
            f"“{p.says}”" if p.says else "",
            bundled(p.sources),
            p.format,
            p.missing,
            p.longest,
            joined(p.modes),
            joined(p.rules),
            tag(p),
        )
        for p in w.parts
    ]
    return table(
        ("Part", "What one must see or find", "Words", "Value from", "Format", "If missing",
         "Longest case", "Only in mode", "Rules", "Origin"),
        rows,
    )  # fmt: skip


def _part_names(w: ScreenWorks) -> list[str]:
    return [f"- `{p.id.rpartition('.')[2]}`" + (f" “{p.says}”" if p.says else "") for p in w.parts]


def _inputs(w: ScreenWorks) -> list[str]:
    rows = [
        (
            f"`{i.id.rpartition('.')[2]}`",
            f"“{i.label}”" if i.label else "",
            i.what,
            i.type,
            "yes" if i.required else "no",
            i.limits,
            i.starts_as,
            i.when_wrong,
            i.kept,
            i.writes,
            tag(i),
        )
        for i in w.inputs
    ]
    return table(
        ("Input", "Words", "What", "Type", "Required", "Limits", "Starts as", "When wrong",
         "When one leaves", "Writes", "Origin"),
        rows,
    )  # fmt: skip


_COUNTED = ("whole_number", "decimal", "choice")


def _means(book: Book, v: Value) -> str:
    """What a value means. One without a note of its own: what the number or the choice means where it is kept, and that
    ``order`` is the id of an order and not the whole of it."""
    if v.means:
        return bare(v.means)
    if v.type in ("id", "reference") and not v.name.endswith("_id"):
        return f"id of {v.ref.partition('.')[0]}" if v.ref else "an id"
    kept = _field_of(book, v.ref) if v.type in _COUNTED else None
    return bare(re.split(r"(?<=[.;])\s", kept.means, maxsplit=1)[0]) if kept else ""


def _field_of(book: Book, ref: str) -> DataField | None:
    thing, _, name = ref.partition(".")
    fields = next((t.fields for t in book.things if t.name == thing), [])
    return next((f for f in fields if f.name == name), None)


def _values(book: Book, values: Sequence[Value]) -> str:
    """``breads[] {bread, count (sliced and whole together), price?}``: what stands in a list or record stands in its
    brackets once, not each time with its whole name."""
    tops = {v.name for v in values if not v.of}

    def one(v: Value) -> str:
        inner = [one(x) for x in values if x.of == v.name and x is not v] if not v.of else []
        return (
            f"{v.name}{'[]' if v.many else ''}{'' if v.required else '?'}"
            + (f" ({means})" if (means := _means(book, v)) else "")
            + (f" {{{', '.join(inner)}}}" if inner else "")
        )

    return joined(
        one(v) if not v.of else f"{v.of}.{one(v)}" for v in values if not v.of or v.of not in tops
    )


def _other(book: Book, v: Value) -> str:
    """A value the sheet does not name: its name; what cannot be told from the name stands beside it."""
    name = f"{v.of}.{v.name}" if v.of else v.name
    alone = v.type in ("id", "reference") and not v.name.endswith("id") and not v.means
    if alone or (v.type == "whole_number" and v.means):
        return f"{name} ({_in_short(book, v)})"
    return name


def _asked_for(o: Operation, values: Sequence[Value], said: str) -> tuple[list[Value], list[Value]]:
    """The values of an answer this sheet speaks of, and the others: ``getOrder.lines.name`` names a value and the list
    it stands in, ``getOrder.lines`` the list with all that is in it; a name of two words needs no call before it."""
    paths = {m.rstrip(".") for m in re.findall(rf"\b{re.escape(o.name)}\.([\w.]+)", said)}
    words = set(re.findall(r"[a-z]+(?:_[a-z0-9]+)+", said))
    whole = {p for p in paths if "." not in p and not any(q.startswith(f"{p}.") for q in paths)}

    def used(v: Value) -> bool:
        if v.name in words or v.of in whole:
            return True
        return f"{v.of}.{v.name}" in paths if v.of else any(p.partition(".")[0] == v.name for p in paths)  # fmt: skip

    inside = {v.of for v in values if v.of and used(v)}
    mine = [v for v in values if used(v) or v.name in inside]
    return mine, [v for v in values if v not in mine]


def _calls(book: Book, w: ScreenWorks) -> list[str]:
    """Each server call this screen makes: enough to use it, because the client exists already. A value the sheet does not
    speak of stands there by its name. What an error means here stands at the button; only errors no button speaks of are
    explained."""
    said = w.model_dump_json()
    before: dict[str, str] = {}
    told = {f.code for a in w.actions for f in a.failures}
    pressed = {a.operation for a in w.actions}
    out: list[str] = []
    for o in screen_operations(book, w):
        back = [v for v in o.outs if not v.with_error]
        with_error: dict[str, list[Value]] = {}
        for v in o.outs:
            if v.with_error:
                with_error.setdefault(v.with_error, []).append(v)
        mine, others = _asked_for(o, back, said)
        failed: list[tuple[str, str]] = []
        for code, vs in with_error.items():  # two calls often refuse in the same words
            text = _values(book, vs)
            failed.append((f"Back with `{code}`", before.get(code + text, text)))
            before.setdefault(code + text, f"as with `{o.name}`")
        out.append(
            f"- `{o.name}` {o.method} {o.path}{'' if o.sign_in else ', also without sign-in'} {tag(o)}: "
            f"{ended(o.does)}"
        )
        more = [
            ("In", _values(book, o.ins)),
            ("Back", _values(book, mine)),
            (
                "Also back, not named on this sheet",
                joined(_other(book, v) for v in others),
            ),
            *failed,
            (
                "Errors",
                joined(
                    (
                        f"`{e.code}`" if e.code in told else f"`{e.code}` ({bare(e.when)})"
                        for e in o.errors
                    ),
                ),
            ),
            ("Second call", o.second_call if o.name in pressed else ""),
            ("All or nothing", o.all_or_nothing if o.name in pressed else ""),
            ("Paging", o.paging),
            ("Live", o.live),
        ]
        out += [f"  - {label}: {clean(text)}" for label, text in more if text]
    return out


def _errors(book: Book, a: Action) -> list[str]:
    return [e.code for o in book.operations if o.name == a.operation for e in o.errors]


def _button(a: Action, errors: Sequence[str] = ()) -> list[str]:
    """``errors``: every code its server call can answer; one without a row of its own ends as everywhere."""
    works = [
        f"{bare(c.condition)}"
        + (f" (otherwise: “{clean(c.says_otherwise)}”)" if c.says_otherwise else "")
        for c in a.works_when
    ]
    sources: dict[str, list[str]] = {}
    for s in a.sends:
        sources.setdefault(clean(s.comes_from), []).append(f"`{s.name}`")
    sends = [f"{', '.join(names)} from {source}" for source, names in sources.items()]
    success = [
        ("Success changes", a.changes),
        ("Success says", a.says),
        ("Leads to", a.leads_to),
        ("Hands over", joined(a.hands_over)),
        *(
            (
                "Leads elsewhere",
                f"to {x.leads_to} when {clean(x.when)}"
                + (f"; hands over {joined(x.hands_over)}" if x.hands_over else ""),
            )
            for x in a.other_ways
        ),
        ("Back from there goes to", a.back_from_there),
        ("Loads again", joined(a.reloads)),
        ("Empties", joined(a.empties)),
    ]
    out = [
        f"### {clean(a.label)} (`{a.id}`) {tag(a)}",
        "",
        *pairs(
            [
                ("Does", a.does),
                ("Stands", a.stands),
                ("Works when", "; ".join(works)),
                ("Server call", f"`{a.operation}`" if a.operation else ""),
                ("Sends", "; ".join(sends)),
                ("Never sends", listed(a.never)),
                ("Second press", a.second_press),
                ("Locked while waiting", a.locked),
                ("Before anything is lost", a.danger),
                *success,
                ("No internet", a.no_internet),
                ("The answer got lost", a.answer_lost),
                ("Others see", a.others_see),
            ]
        ),
        *(
            f"- Not needed here, {n.what.replace('_', ' ')}: {clean(n.because)}"
            for n in a.not_needed
        ),
    ]
    kept = Counter(clean(f.kept) for f in a.failures if f.kept).most_common(1)
    usual = kept[0][0] if kept and kept[0][1] > 1 else ""
    failures = [
        (
            f"`{f.code}`" + (f", mode {f.mode}" if f.mode else ""),
            "" if usual and clean(f.kept) == usual else f.kept,
            f"“{f.says}”" if f.says else "",
            f.next,
            f.leads_to,
            tag(f),
        )
        for f in a.failures
    ]
    if failures:
        out += ["", f"It fails. Kept, unless the row says otherwise: {ended(usual)}" if usual else "It fails:", ""]  # fmt: skip
        out += table(("Error", "Kept", "Says", "Next", "Leads to", "Origin"), failures)
    rest = [e for e in errors if e not in {f.code for f in a.failures}]
    if rest:
        out += ["", f"As behaviour.md says for every screen: {', '.join(f'`{e}`' for e in rest)}."]
    return [*out, ""]


def _moments(w: ScreenWorks) -> list[str]:
    rows = [
        (
            f"`{m.id.partition('.')[2]}` {m.moment}",
            m.happens if m.leads_to in m.happens else f"{m.happens} {m.leads_to} opens.",
            f"“{m.says}”" if m.says else "",
            m.can_do,
            tag(m),
        )
        for m in w.moments
    ]
    return table(("Moment", "What happens", "Words", "What one can do", "Origin"), rows)


def _digits(text: str) -> set[str]:
    return set(re.findall(r"\d+", text))


def _rules(rules: list[Rule], tested: Collection[str] = ()) -> list[str]:
    """In full; an example only where no test of the sheet checks the rule, figures only where the text has them not. Why
    a rule was decided stands in ``global/rules.md``."""
    out = []
    for r in rules:
        figures = joined(r.figures, "; ")
        known = _digits(f"{r.text} {r.exceptions}")
        shown = r.id not in tested
        more = joined(
            [
                f"Except: {clean(r.exceptions)}" if r.exceptions else "",
                f"Figures: {clean(figures)}" if figures and not _digits(figures) <= known else "",
                f"Example: {clean(r.example.text)}" if shown and r.example.text else "",
                f"Formula: {clean(r.example.formula)} = {clean(r.example.expected)}"
                if r.example.formula and (shown or not r.example.text) else "",
            ],
            " ",
        )  # fmt: skip
        out.append(f"- **{r.id}** {clean(r.text)} {mark(r)} {more}".rstrip())
    return out


def _spoken_of(d: Decision) -> set[str]:
    """What a decision is about. What it says of one certain other screen is not for everybody."""
    elsewhere = re.search(r"\bSCR-\d+", d.decision)
    return set(re.findall(r"\w+", d.question if elsewhere else f"{d.question} {d.decision}"))


def _open_here(book: Book, w: ScreenWorks, mentioned: set[str]) -> list[str]:
    """Decisions about this screen that no row of the sheet carries, those a sentence names by number, and those made
    for another screen about something the phone remembers and this sheet works with: both have to read it alike. A decision a
    row rests on is told by that row: it stands here by its number only, with question and reason in
    ``global/decisions.md``."""
    carried = _carried(w)
    said = set(re.findall(r"\w+", w.model_dump_json()))
    names = {x for s in book.shared for x in (s.name, *(f.name for f in s.fields)) if "_" in x}
    names &= said
    here = [
        d
        for d in book.decisions
        if d.id in mentioned
        or _about(w.id, d.about)
        or (d.decided_in == "screens" and not for_everybody(d) and names & _spoken_of(d))
    ]
    full = [d for d in here if d.id in mentioned or d.id not in carried]
    out = [f"- **{d.id}** (D) {clean(d.question)} {ended(d.decision)}" for d in full]
    out += [
        f"- **{p.id}** (O) {clean(p.question)} "
        + (f"The user answered: {clean(p.answer)}" if p.answer else f"Until then: {clean(p.stand_in)}")
        for p in book.open_points
        if _about(w.id, p.about) or p.id in mentioned or any(x in w.rules for x in p.about)
    ]  # fmt: skip
    known = [d.id for d in here if d not in full]
    if known:
        out.append(f"- Already in the rows above: {', '.join(known)}.")
    return out


def _carried(w: ScreenWorks) -> set[str]:
    """Every number a row of the sheet gives as its source, or as what settled it."""
    rows = [*w.parts, *w.inputs, *w.actions, *w.moments, *w.for_everybody, *w.handover]
    rows += [f for a in w.actions for f in a.failures]
    settled = {x for r in rows for x in settled_in(r.reason).split(", ") if x != r.reason}
    return settled | {x for r in rows for x in r.from_lines}


def _messages(book: Book, screen: str) -> list[str]:
    here = {
        m.message
        for t in book.things
        for m in t.moves
        if m.message and m.by.partition(".")[0] == screen
    }
    return [
        f"- **{m.id}** {tag(m)} {clean(m.when)}"
        + (f": “{clean(m.text)}”" if m.text else "")
        + (f", opens {m.opens}" if m.opens else "")
        for m in book.messages
        if m.opens == screen or m.id in here
    ]


def screen_sheet(book: Book, screen: str) -> str:
    """The works sheet. A rule, decision or open point that a sentence of a row names by its number stands on it in full
    too, so that nothing has to be looked up elsewhere."""
    w = next((x for x in book.works if x.id == screen), None)
    return _sheet(book, screen, _named(w.model_dump()) if w else set())


def does_sheet(book: Book, screen: str) -> str:
    """The whole sheet for the second step when it is still too big: what stands there was built by the first step, so
    here it has only its names and words. Every touch, answer, failure, special case, rule and test stays."""
    w = next(x for x in book.works if x.id == screen)
    return _sheet(book, screen, _named(w.model_dump()), built=True)


def _named(value: object) -> set[str]:
    """The numbers sentences name; a list of sources is no sentence."""
    if isinstance(value, dict):
        rest = {k: v for k, v in value.items() if k not in ("from_lines", "rules")}
        if settled_in(str(rest.get("reason", ""))) != rest.get("reason", ""):
            del rest["reason"]
        return {x for v in rest.values() for x in _named(v)}
    if isinstance(value, list):
        return {x for v in value for x in _named(v)}
    return set(re.findall(r"\b(?:RUL|DEC|CHK)-\d+\b", value)) if isinstance(value, str) else set()


def _sheet(book: Book, screen: str, mentioned: set[str], built: bool = False) -> str:
    """A screen without a works sheet (a failed writer) still gets what the package asks of it."""
    brief = next((b for b in book.briefs if b.id == screen), None)
    w = next((x for x in book.works if x.id == screen), None)
    title = f"{screen} {brief.name}" if brief else screen
    said = [
        f"- {clean(f.text)} {tag(f)}" for f in (brief.forms if brief else []) if f.origin == "said"
    ]
    holes = list(dict.fromkeys(
        f"- {clean(f.text)}"
        for f in book.flags
        if f.code != "judge" and screen in re.split(r"[.+]", f.where)
    ))  # fmt: skip  # one order may be about several screens
    if w is None:
        if brief is None:
            return ""
        facts = [f"- {clean(f.text)} {tag(f)}" for f in brief.facts] or [
            f"- {clean(x.case + ': ' if x.case else '')}{clean(x.text)} ({'S' if x.mark == 'said' else 'A'})"
            for x in book.lines
            if x.record == screen
        ]
        return doc(
            title,
            ["This sheet was not written. Below is what the package asks of this screen.", ""],
            section("Must do and show", facts),
            section("The user said", said),
            section("Rules here", _rules(rules_of(book, None, brief))),
            section("Holes", holes),
        )
    tests = [
        f"- **{t.id}** given: {clean(t.given)} When: {clean(t.when)} Then: {clean(t.then)}"
        + (f" ({joined(t.rules)})" if t.rules else "")
        for t in w.tests
    ]
    everybody = [f"- {clean(x.text)} {tag(x)}" for x in w.for_everybody]
    handover = [f"- {clean(x.text)} {tag(x)}" for x in w.handover]
    phone = [
        f"- **{p.id}** {clean(p.ability)}. Asked: {ended(clean(p.asked_when or 'never'))} "
        f"If refused: {ended(clean(p.if_refused or 'nothing changes'))} {tag(p)}"
        for p in book.phone
        if screen in p.screens
    ]
    answered = [
        f"- {a.question.replace('_', ' ')}: {clean(a.answer)}"
        for a in w.answered
        if a.answer and not a.where
    ]
    not_needed = [
        f"- {a.question.replace('_', ' ')}: {clean(a.not_needed)}"
        for a in w.answered
        if a.not_needed
    ]
    modes = [f"- `{m.name}`: {clean(m.when)}" for m in w.modes]
    return doc(
        title,
        [f"Letters: {ORIGIN_KEY}. Behaviour everywhere (`global/behaviour.md`) holds here too; "
         "below stands only what differs.", ""],
        [*_head(book, w, brief), ""],
        section("Modes", modes),
        section("Shared state used here", _shared(book, w, w.model_dump_json())),
        section("What it shows, built by the first step", _part_names(w))
        if built
        else section("What it shows, most important first", _parts(w)),
        section("What the person gives", _inputs(w)),
        section("Server calls", _calls(book, w)),
        section("Buttons", [x for a in w.actions for x in _button(a, _errors(book, a))]),
        section("States and special cases", _moments(w)),
        section("For everybody", everybody),
        section("Read aloud in this order", [] if built else _reader_order(w)),
        section("Hands over", handover),
        section("Phone", phone),
        section("Messages", _messages(book, screen)),
        section(
            "Rules that count here",
            _rules(_all_rules(book, w, brief, mentioned), {r for t in w.tests for r in t.rules}),
        ),
        section("Decided and open here", _open_here(book, w, mentioned)),
        section("The user said", said),
        section("Done when", tests),
        section("Also answered", answered),
        section("Not needed here, and why", not_needed),
        section("Still open (nobody could close it)", bullets(map(clean, w.still_open))),
        section("Holes", [h for h in holes if not any(clean(x) in h for x in w.still_open)]),
    )  # fmt: skip


def shows_sheet(book: Book, screen: str) -> str:
    """The first step of a screen that is too big for one worker: what stands there, in full. The second step reads the
    whole sheet."""
    w = next(x for x in book.works if x.id == screen)
    brief = next((b for b in book.briefs if b.id == screen), None)
    rows = [*w.parts, *w.inputs]
    cited = {r for p in w.parts for r in p.rules} | _named([x.model_dump() for x in rows])
    buttons = [
        f"- `{a.id.partition('.')[2]}` “{clean(a.label)}”"
        + (f" {ended(clean(a.stands))}" if a.stands else "")
        for a in w.actions
    ]
    return doc(
        f"{screen} {brief.name if brief else ''}: what stands there".replace(" :", ":"),
        [f"Letters: {ORIGIN_KEY}. This screen is built in two steps. This is the first: build all that stands there, in "
         "every mode, with a place for each button. What a touch does, the server calls and the special cases follow in "
         "the second step, with the whole sheet.", ""],
        [*_head(book, w, brief), ""],
        section("Modes", [f"- `{m.name}`: {clean(m.when)}" for m in w.modes]),
        section("Shared state used here", _shared(book, w, w.model_dump_json())),
        section("What it shows, most important first", _parts(w)),
        section("What the person gives", _inputs(w)),
        section("Buttons, by name", buttons),
        section("For everybody", [f"- {clean(x.text)} {tag(x)}" for x in w.for_everybody]),
        section("Read aloud in this order", _reader_order(w)),
        section("Rules these rows rest on", _rules([r for r in book.rules if r.id in cited])),
    )  # fmt: skip


def _reader_order(w: ScreenWorks) -> list[str]:
    said = [clean(x.removeprefix(f"{w.id}.")) for x in w.reader_order]
    return [", ".join(said)] if said else []


def path_sheet(book: Book, path: PathSheet) -> str:
    names = {p.id: p.name for p in book.people}
    steps = [
        (n, s.screen, s.action, s.does, s.hands_over, s.worries)
        for n, s in enumerate(path.steps, 1)
    ]
    branches = [
        (b.id, f"step {b.at}" if b.at else "anywhere", b.case, b.way_out, b.leads_to, tag(b))
        for b in path.branches
    ]
    done = [f"- {clean(x.text)} {tag(x)}" for x in path.done_when]
    return doc(
        f"{path.id} {clean(path.name)}",
        pairs(
            [
                ("Who", joined(names.get(p, p) for p in path.who)),
                ("Starts", path.starts),
                ("Origin", tag(path)),
            ]
        ),
        [""],
        section("Steps", table(("Step", "Screen", "Button", "Does", "Hands over", "May worry about"), steps)),
        section("Branches and ways out", table(("Id", "At", "Case", "Way out", "Leads to", "Origin"), branches)),
        section("Left half way", [clean(path.left_half_way)] if path.left_half_way else []),
        section("Meanwhile others see", [clean(path.others_see)] if path.others_see else []),
        section("Done when", done),
    )  # fmt: skip
