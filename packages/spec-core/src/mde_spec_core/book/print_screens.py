"""``works/screens/<SCR>.md`` and ``works/paths/<FLW>.md``: one complete sheet each, read without any other sheet.

The rules that count on a screen are written out in full, the server calls it uses and the state it shares stand with it,
so that a worker can build from the sheet and the few global files of its portion."""

from __future__ import annotations

import re
from collections.abc import Sequence

from .book import Book
from .print_common import ORIGIN_KEY, bullets, clean, doc, joined, pairs, section, table, tag
from .screens import Action, ScreenBrief, ScreenWorks
from .works import Operation, PathSheet, Route, Rule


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
                ("Opened from", joined(r.opened_from)),
                ("Opened from outside", joined(r.from_outside)),
                ("When something is missing", r.when_missing),
                ("Not allowed", r.not_allowed),
                ("Back", r.back),
                ("After leaving", r.after_leaving),
            ]
        ),
    ]
    return out


def _shared(book: Book, w: ScreenWorks) -> list[str]:
    r = _route(book, w.id)
    wanted = dict.fromkeys([*(r.works_on if r else []), *uses(w)["shared"]])
    out: list[str] = []
    for s in book.shared:
        if s.name not in wanted:
            continue
        fields = joined(
            f"`{f.name}` ({f.type}{' list' if f.many and f.type != 'list' else ''}: {clean(f.means)})"
            for f in s.fields
        )
        out += [
            f"- `{s.name}` {tag(s)}: {clean(s.means)}. Kept {clean(s.kept)}. Fields: {fields}.",
            *(
                f"  - {label}: {clean(value)}"
                for label, value in (
                    ("Written by", joined(s.written_by)),
                    ("Emptied when", joined(s.emptied_when, "; ")),
                    ("Loads again after", joined(s.reload_after, "; ")),
                )
                if value
            ),
        ]
    return out


def _parts(w: ScreenWorks) -> list[str]:
    rows = [
        (
            f"`{p.id.rpartition('.')[2]}`",
            p.what,
            f"“{p.says}”" if p.says else "",
            joined(p.sources),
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


def _inputs(w: ScreenWorks) -> list[str]:
    rows = [
        (
            f"`{i.id.rpartition('.')[2]}`",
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
        ("Input", "What", "Type", "Required", "Limits", "Starts as", "When wrong",
         "When one leaves", "Writes", "Origin"),
        rows,
    )  # fmt: skip


def _calls(book: Book, w: ScreenWorks) -> list[str]:
    rows = []
    for o in screen_operations(book, w):
        value = lambda v: (  # noqa: E731
            f"{v.of + '.' if v.of else ''}{v.name}{'[]' if v.many else ''}"
            f"{'' if v.required else '?'}"
            + (f" ({v.means})" if v.means else "")
            + (f" [only with {v.with_error}]" if v.with_error else "")
        )
        rows.append(
            (
                f"`{o.name}` {o.method} {o.path}{'' if o.sign_in else ', also without sign-in'}",
                joined([o.does, tag(o)], " "),
                joined(map(value, o.ins)),
                joined(map(value, o.outs)),
                joined((f"{e.code}: {e.when}" for e in o.errors), "; "),
                joined(
                    [
                        f"Second call: {o.second_call}" if o.second_call else "",
                        o.all_or_nothing,
                        f"Paging: {o.paging}" if o.paging else "",
                        f"Live: {o.live}" if o.live else "",
                        f"Old after it: {joined(o.reloads)}" if o.reloads else "",
                    ],
                    " ",
                ),
            )
        )
    return table(("Server call", "Does", "In", "Back", "Errors", "More"), rows)


def _errors(book: Book, a: Action) -> list[str]:
    return [e.code for o in book.operations if o.name == a.operation for e in o.errors]


def _button(a: Action, errors: Sequence[str] = ()) -> list[str]:
    """``errors``: every code its server call can answer; one without a row of its own ends as everywhere."""
    works = [
        f"{clean(c.condition)}"
        + (f" (otherwise: “{clean(c.says_otherwise)}”)" if c.says_otherwise else "")
        for c in a.works_when
    ]
    sends = [f"`{s.name}` from {clean(s.comes_from)}" for s in a.sends]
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
                ("Never sends", "; ".join(a.never)),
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
    failures = [
        (
            f"`{f.code}`" + (f", mode {f.mode}" if f.mode else ""),
            f.kept,
            f"“{f.says}”" if f.says else "",
            f.next,
            f.leads_to,
            tag(f),
        )
        for f in a.failures
    ]
    if failures:
        out += ["", "It fails:", ""]
        out += table(("Error", "Kept", "Says", "Next", "Leads to", "Origin"), failures)
    rest = [e for e in errors if e not in {f.code for f in a.failures}]
    if rest:
        out += ["", f"As behaviour.md says for every screen: {', '.join(f'`{e}`' for e in rest)}."]
    return [*out, ""]


def _moments(w: ScreenWorks) -> list[str]:
    rows = [
        (
            m.moment,
            m.happens,
            f"“{m.says}”" if m.says else "",
            m.can_do,
            tag(m),
        )
        for m in w.moments
    ]
    return table(("Moment", "What happens", "Words", "What one can do", "Origin"), rows)


def _rules(rules: list[Rule]) -> list[str]:
    out = []
    for r in rules:
        more = joined(
            [
                f"Except: {clean(r.exceptions)}" if r.exceptions else "",
                f"Figures: {clean(joined(r.figures, '; '))}" if r.figures else "",
                f"Example: {clean(r.example.text)}" if r.example.text else "",
                f"Formula: {clean(r.example.formula)} = {clean(r.example.expected)}"
                if r.example.formula else "",
            ],
            " ",
        )  # fmt: skip
        out.append(f"- **{r.id}** {clean(r.text)} {tag(r)} {more}".rstrip())
    return out


def _open_here(book: Book, w: ScreenWorks, mentioned: set[str]) -> list[str]:
    near = [w.id, *w.rules]
    hit = lambda about: _about(w.id, about) or any(x in near for x in about)  # noqa: E731
    out = [
        f"- **{d.id}** (D) {clean(d.question)} {clean(d.decision)} Reason: {clean(d.reason)}"
        + (f" The package said: {clean(d.was)}" if d.was else "")
        for d in book.decisions
        if hit(d.about) or d.id in mentioned
    ]
    out += [
        f"- **{p.id}** (O) {clean(p.question)} "
        + (f"The user answered: {clean(p.answer)}" if p.answer else f"Until then: {clean(p.stand_in)}")
        for p in book.open_points
        if hit(p.about) or p.id in mentioned
    ]  # fmt: skip
    return out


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
    """The works sheet. A rule, decision or open point that a sentence of the sheet names by its number stands on it in
    full too, so that nothing has to be looked up elsewhere."""
    text = _sheet(book, screen, set())
    named = set(re.findall(r"\b(?:RUL|DEC|CHK)-\d+\b", text))
    return _sheet(book, screen, named) if named else text


def _sheet(book: Book, screen: str, mentioned: set[str]) -> str:
    """A screen without a works sheet (a failed writer) still gets what the package asks of it."""
    brief = next((b for b in book.briefs if b.id == screen), None)
    w = next((x for x in book.works if x.id == screen), None)
    title = f"{screen} {brief.name}" if brief else screen
    said = [
        f"- {clean(f.text)} {tag(f)}" for f in (brief.forms if brief else []) if f.origin == "said"
    ]
    holes = [
        f"- {clean(f.text)}" for f in book.flags if screen in re.split(r"[.+]", f.where)
    ]  # one order may be about several screens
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
        f"- **{t.id}** given {clean(t.given)}, when {clean(t.when)}, then {clean(t.then)}"
        + (f" ({joined(t.rules)})" if t.rules else "")
        for t in w.tests
    ]
    everybody = [f"- {clean(x.text)} {tag(x)}" for x in w.for_everybody]
    handover = [f"- {clean(x.text)} {tag(x)}" for x in w.handover]
    order = [f"{n}. {clean(x)}" for n, x in enumerate(w.reader_order, 1)]
    phone = [
        f"- **{p.id}** {clean(p.ability)}: asked when {clean(p.asked_when or 'never')}; "
        f"if refused {clean(p.if_refused or 'nothing changes')} {tag(p)}"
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
        section("Shared state used here", _shared(book, w)),
        section("What it shows, most important first", _parts(w)),
        section("What the person gives", _inputs(w)),
        section("Server calls", _calls(book, w)),
        section("Buttons", [x for a in w.actions for x in _button(a, _errors(book, a))]),
        section("States and special cases", _moments(w)),
        section("For everybody", everybody),
        section("Read aloud in this order", order),
        section("Hands over", handover),
        section("Phone", phone),
        section("Messages", _messages(book, screen)),
        section("Rules that count here", _rules(_all_rules(book, w, brief, mentioned))),
        section("Decided and open here", _open_here(book, w, mentioned)),
        section("The user said", said),
        section("Done when", tests),
        section("Also answered", answered),
        section("Not needed here, and why", not_needed),
        section("Still open (nobody could close it)", bullets(map(clean, w.still_open))),
        section("Holes", holes),
    )  # fmt: skip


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
