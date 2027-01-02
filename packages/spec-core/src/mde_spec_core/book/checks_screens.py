"""Checks 2, 3, 9, 10 and 17 (buttons, sources, form, places, depth). Each has a part for one screen, so that the step
that writes a screen can ask the same questions before it goes on."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Sequence

from .book import Book
from .checking import Check, CheckInput, Finding
from .checks_base import homeless
from .checks_screens_text import form_in_rules, form_in_works, new_facts
from .depth import (  # fmt: skip
    Depth,
    anchors,
    button_open,
    depth_of,
    everywhere_names,
    excused_errors,
    first_and_last,
    written_order,
)
from .limits import BookLimits
from .questions import button_questions, screen_questions
from .screens import Action, Layout, Placed, ScreenLooks, ScreenWorks
from .works import Operation, Value

WORKS, LAYOUTS = "screen_works", "screen_layouts"
LOST = ("no_internet", "answer_lost")  # ways to fail that every server call has
OPEN_SHOWN = 8


def _hole(check: int, where: str, what: str, fix: str, order: str) -> Finding:
    return Finding(check=check, where=where, what=what, fix=fix, order=order)


# ------------------------------------------------------------------------------------- 2 every button has all its answers
def buttons_of(book: Book, works: ScreenWorks) -> list[Finding]:
    order = f"{WORKS}:{works.id}"
    asks = {q.key: q.ask for q in button_questions()}
    out: list[Finding] = []
    for a in works.actions:
        for key in button_open(book, a):
            what = f"The button “{a.label}” has no answer to: {asks[key]}"
            fix = "Answer it, or say in one sentence why it is not needed here."
            out.append(_hole(2, a.id, what, fix, order))
        op = book.operation(a.operation)
        if a.operation and op is None:
            what = f"The button “{a.label}” calls {a.operation}, which is no server call of the name book."
            out.append(_hole(2, a.id, what, _one_of_the_calls(book, a.operation), order))
        if op is not None:
            out += _failures(book, works, a, op, order)
    return out


def _one_of_the_calls(book: Book, said: str) -> str:
    """What to answer a button that names no call: a writer who named two must be told that one is all it can have."""
    named = [o.name for o in book.operations if re.search(rf"\b{re.escape(o.name)}\b", said)]
    if len(named) < 2:
        return "Use a server call of the name book."
    return (
        f"A button calls one server call, not {' and then '.join(named)}. Name the one that does it; when neither "
        "does all of it, ask in needs_names for one that does. A button that only loads again names no call and "
        "lists the calls in reloads."
    )


def _failures(
    book: Book, works: ScreenWorks, a: Action, op: Operation, order: str
) -> list[Finding]:
    out: list[Finding] = []
    everywhere, excused = everywhere_names(book), excused_errors(a)
    key = a.id.partition(".")[2]
    named = [m.name for m in works.modes if re.search(rf"\b{re.escape(m.name)}\b", a.stands)]
    there = named or [m.name for m in works.modes]  # the modes in which this button stands there
    for e in op.errors:
        rows = [f for f in a.failures if f.code == e.code]
        if not rows:
            if e.code in excused or e.code in everywhere:
                continue
            what = f"“{a.label}” calls {op.name}, which can answer {e.code} ({e.when}). Nothing says what happens then."
            out.append(_hole(2, a.id, what, "Say what is kept, what is said and what one can do next.", order))  # fmt: skip
            continue
        by_mode = {f.mode for f in rows}
        for mode in [] if "" in by_mode or e.code in excused else there:
            if mode not in by_mode:
                what = f"“{a.label}” says what happens at {e.code} only in mode {', '.join(sorted(by_mode))}, not in {mode}."
                out.append(_hole(2, a.id, what, f"Say it for this mode too, or in not_needed ({key}.{e.code}) why it cannot come there.", order))  # fmt: skip
    known = {e.code for e in op.errors} | set(LOST)
    for f in a.failures:
        if f.code not in known:
            what = f"“{a.label}” handles {f.code}, but {op.name} cannot answer it."
            out.append(_hole(2, f.id, what, f"Its errors are: {', '.join(e.code for e in op.errors) or 'none'}.", order))  # fmt: skip
        silent = (
            {"says"} if f.code in everywhere else set[str]()
        )  # its words are settled for every screen
        missing = [n for n in ("kept", "says", "next") if n not in silent and not getattr(f, n).strip() and f"{f.code}.{n}" not in excused]  # fmt: skip
        if missing:
            what = f"The failure {f.code} of “{a.label}” does not say: {', '.join(missing)}."
            out.append(_hole(2, f.id, what, f"Add it, or say in not_needed ({key}.{f.code}.{missing[0]}) why there is none.", order))  # fmt: skip
    sent = {x.name for x in a.sends}
    for v in op.ins:
        if v.required and not v.of and v.name not in sent:
            what = f"{op.name} needs {v.name}, but “{a.label}” does not send it."
            out.append(_hole(2, a.id, what, "Say where the value comes from.", order))
    takes = {f"{v.of}.{v.name}" if v.of else v.name for v in op.ins}
    for name in sorted(sent - takes):
        what = f"“{a.label}” sends {name}, which {op.name} does not take."
        fix = f"It takes: {', '.join(sorted(takes)) or 'nothing'}. Leave the value out, or call the one that takes it."
        out.append(_hole(2, a.id, what, fix, order))
    return out


# --------------------------------------------------------------------------------------------- 3 every value has a source
def source_problem(book: Book, works: ScreenWorks, source: str) -> str:
    """Why a source does not exist; "" when it does. Words after the source ("checkItem.check_id of the check on the
    screen") only explain it."""
    ref = (source.strip().split() or [""])[0].rstrip(".,;:")
    head, _, rest = ref.partition(".")
    if ref == "fixed" or (head == "phone" and rest):
        return ""
    if head == "route" and rest:
        route = next((r for r in book.routes if r.id == works.id), None)
        has = [p.name for p in route.needs] if route else []
        return "" if rest in has else f"the route of this screen has no value {rest} (it has: {', '.join(has) or 'none'})"  # fmt: skip
    if head == "typed" and rest:
        has = [i.id.rpartition(".")[2] for i in works.inputs]
        return "" if rest in has else f"this screen has no input {rest} (it has: {', '.join(has) or 'none'})"  # fmt: skip
    op = book.operation(head)
    if op is not None:
        return _value_problem(book, op, rest)
    shared = next((s for s in book.shared if s.name == head), None)
    if shared is not None:
        has = [f.name for f in shared.fields]
        return "" if not rest or rest.partition(".")[0] in has else f"{head} has no field {rest} (it has: {', '.join(has)})"  # fmt: skip
    if head == "me" and rest:
        return ""  # the signed-in person, also while the book has no record of it
    why = f"“{ref or source}” is no server call with a value, no shared state, route., typed., phone. or fixed"
    if book.thing(head) is None:
        return why
    gives = [f"{o.name}.{v.name}" for o in book.operations for v in o.outs if v.name == rest and not v.of]  # fmt: skip
    return f"{why}: {head} is a thing, name the server call or shared state that gives it" + (f" ({', '.join(gives[:3])})" if gives else "")  # fmt: skip


def _value_problem(book: Book, op: Operation, path: str) -> str:
    if not path:
        return "" if op.outs else f"{op.name} gives nothing back"
    names = path.split(".")
    top = next((v for v in op.outs if v.name == names[0]), None)
    if top is None:
        has = [v.name for v in op.outs if not v.of]
        return f"{op.name} gives back no value {names[0]} (it gives: {', '.join(has) or 'nothing'})"
    for name in names[1:]:
        inside = [v for v in op.outs if v.of == top.name]
        found = next((v for v in inside if v.name == name), None)
        fields = _fields(book, top)
        if found is None and name not in fields and (inside or fields):
            has = [*(v.name for v in inside), *fields]
            return f"{top.name} of {op.name} has no value {name} (it has: {', '.join(has)})"
        if found is None:
            return ""  # nothing says what is inside: cannot be checked
        top = found
    return ""


def _fields(book: Book, v: Value) -> list[str]:
    """The fields of the thing a value stands for (``ref`` is ``Item`` or ``Item.id``)."""
    head, _, field = v.ref.partition(".")
    thing = book.thing(head) if head else None
    if thing is None:
        return []
    own = next((f for f in thing.fields if f.name == field), None)
    if field and field != "id":  # a list inside the thing, or a field that refers to another one
        thing = book.thing(own.refers_to) if own and own.refers_to else None
    return [f.name for f in thing.fields] if thing else []


def sources_of(book: Book, works: ScreenWorks) -> list[Finding]:
    order = f"{WORKS}:{works.id}"
    fix = "Name a server call with its value, a shared state with its field, route., typed., phone. or fixed."
    out: list[Finding] = []
    for p in works.parts:
        if not p.sources:
            out.append(_hole(3, p.id, f"Nothing says where “{p.what[:80]}” comes from.", fix, order))  # fmt: skip
        for s in p.sources:
            if why := source_problem(book, works, s):
                out.append(_hole(3, p.id, f"This value has no source: {why}.", fix, order))
        if p.sources == ["fixed"] and not p.says:
            what = f"“{p.what[:80]}” is a fixed text, but its words are missing."
            out.append(_hole(3, p.id, what, "Write the words in `says`.", order))
    for a in works.actions:
        rows = [(x.name, x.comes_from) for x in a.sends]
        rows += [(x.partition("=")[0], x.partition("=")[2]) for x in a.hands_over if "=" in x]
        for name, source in rows:
            if why := source_problem(book, works, source):
                what = f"“{a.label}” passes on {name}, but {why}."
                out.append(_hole(3, a.id, what, fix, order))
    return out


# ------------------------------------------------------------------------------------ 10 a place for everything, touch size
_HIGH = re.compile(r"(?:button|touch|tap|finger)[^.;]{0,80}?(\d+)\s*(?:points|pt|dp)\b", re.I)


def touch_height(book: Book, limits: BookLimits) -> int:
    """The least height of what is touched: a layout serves both phones, so the larger one; more if the package says so."""
    asked = [int(m[1]) for r in book.rules for m in _HIGH.finditer(f"{r.text} {r.exceptions}")]
    return max([limits.touch_points.iphone, limits.touch_points.android, *asked])


_BESIDE = r"(?<!place of )(?<!instead of )(?<!above )(?<!below )(?<!under )(?<!beside )(?<!next to )(?<!behind )(?<!before )(?<!after )(?<!like )"  # fmt: skip


def _mentioned(texts: Iterable[str], number: str, label: str) -> bool:
    """Is it told where this stands? Its number, a button's words or a name of two words must be what the sentence is
    about: "stands in the place of Send order" says nothing about where Send order stands."""
    told = re.sub(r"[“”\"„«»]|\bthe ", "", " \n ".join(texts).casefold())
    words = number.rpartition(".")[2].replace("_", " ")
    names = [number, label, words if " " in words else ""]
    return any(x and re.search(rf"{_BESIDE}(?<!\w){re.escape(x.casefold())}(?!\w)", told) for x in names)  # fmt: skip


def unplaced(works: ScreenWorks, looks: ScreenLooks, layout: Layout) -> list[tuple[str, str]]:
    """``(number, words)`` of every part, input and button that has no place in this layout, also not in what is the same
    in all layouts or in a moment the layout describes. What stands in place of another part has the place of that one."""
    placed = {p.part for z in layout.zones for p in z.parts}
    told = [*looks.same_in_all, *(m.looks for m in layout.moments)]
    everything = [(p.id, "", p.what) for p in works.parts if not p.in_place_of]
    everything += [(i.id, "", i.what) for i in works.inputs]
    everything += [(a.id, a.label, a.label) for a in works.actions]
    return [(n, w) for n, label, w in everything if n not in placed and not _mentioned(told, n, label)]  # fmt: skip


def places_of(book: Book, works: ScreenWorks, looks: ScreenLooks, limits: BookLimits) -> list[Finding]:  # fmt: skip
    order, least = f"{LAYOUTS}:{works.id}", touch_height(book, limits)
    touched = {x.id for x in (*works.actions, *works.inputs)}
    known = touched | {p.id for p in works.parts}
    out: list[Finding] = []
    if len(looks.layouts) < 2:
        what = f"This screen has {len(looks.layouts)} layouts; the engine needs a choice."
        out.append(_hole(10, works.id, what, "Write at least 2 that differ in structure.", order))
    for x in looks.layouts:
        for number, words in unplaced(works, looks, x):
            what = f"Layout “{x.name}” has no place for {number} (“{words[:60]}”)."
            out.append(_hole(10, x.id, what, "Give it a place in a zone, or say in which moment it stands where; when it stands alike in every layout or is only heard, one line of same_in_all with its number.", order))  # fmt: skip
        out += [_hole(10, x.id, f"Layout “{x.name}”: {w}", "Name the zones from top to bottom, each with some height.", order) for w in _zone_faults(x)]  # fmt: skip
        placed: list[Placed] = [p for z in x.zones for p in z.parts]
        # the name of a field may have a row of its own above it: only the tallest row of a piece is what one touches
        tallest = {
            n: max(p.height_points for p in placed if p.part == n) for n in {p.part for p in placed}
        }
        told: set[str] = set()
        for p in placed:
            if p.part and p.part not in known:
                what = f"Layout “{x.name}” places {p.part}, which this screen does not have."
                out.append(_hole(10, x.id, what, "Use the numbers of the finished sheet.", order))
            elif p.part in touched - told and tallest[p.part] < least:
                told.add(p.part)
                high = f"{p.height_points} points high" if p.height_points else "without a height"
                what = f"Layout “{x.name}” shows {p.part} {high}; what is touched needs at least {least} points."
                out.append(_hole(10, x.id, what, f"Make it {least} points or more.", order))
    return out


def _zone_faults(x: Layout) -> list[str]:
    """Percent only says roughly how much room a zone takes: whoever builds adapts it to the phone. So a gap or a small
    overlap is nothing to mend; a zone without height or out of order is."""
    if not x.zones:
        return ["it has no zones."]
    out: list[str] = []
    at = 0
    for z in (z for z in x.zones if not z.below):
        if z.to_percent <= z.from_percent:
            out.append(f"zone “{z.name}” has no height ({z.from_percent} to {z.to_percent}).")
        if z.from_percent < at:
            out.append(f"zone “{z.name}” stands before the zone above it.")
        at = z.from_percent
    return out


# ------------------------------------------------------------------------------------------- 17 as deep as the anchor
def open_words(book: Book, works: ScreenWorks, depth: Depth) -> list[str]:
    """The open questions of a sheet in words, each with its key, for the second writing."""
    asks = {q.key: q.ask for q in screen_questions(works.kind)}
    out: list[str] = []
    for key in depth.open:
        if key in asks:
            out.append(f"{key}: {asks[key]}")
        else:
            record, _, question = key.rpartition(".")
            out.append(f"{record}: {question} is not said")
    return out


def lines_left(book: Book, works: ScreenWorks, promised: Sequence[str] = ()) -> list[str]:
    """Package lines of this screen that no record of its sheet rests on: something approved got lost on the way.
    ``promised``: lines of its features that stand nowhere (``homeless``)."""
    brief = next((b for b in book.briefs if b.id == works.id), None)
    if brief is None:
        return []
    used = {n.what for n in book.not_needed}
    for rec in (*works.parts, *works.inputs, *works.actions, *works.moments, *works.handover, *works.for_everybody):  # fmt: skip
        used.update(rec.from_lines)
    for a in works.actions:
        used.update(n for f in a.failures for n in f.from_lines)
    # what the user took or answered has to be seen on the screen, not only in the list of decisions
    answers = [x.id for x in book.lines if x.id in brief.lines and x.kind in ("offer", "open_point") and x.id not in used]  # fmt: skip
    for d in book.decisions:
        used.update([*d.from_lines, *d.about])
    count = ("shows", "action", "special")
    own = [x.id for x in book.lines if x.id in brief.lines and x.kind in count and x.id not in used]
    return [*own, *answers, *promised]


def depth_against(book: Book, works: ScreenWorks, anchor: ScreenWorks | None, limits: BookLimits, promised: Sequence[str] = ()) -> list[Finding]:  # fmt: skip
    order = f"{WORKS}:{works.id}"
    mine = depth_of(book, works)
    out: list[Finding] = []
    if anchor is not None and anchor.id != works.id:
        level = depth_of(book, anchor)
        if mine.share < limits.depth_share_min * level.share:
            left = "; ".join(open_words(book, works, mine)[:OPEN_SHOWN])
            what = f"This sheet answers {mine.answered} of {mine.asked} questions, its anchor {anchor.id} {level.answered} of {level.asked}. Open: {left}"
            out.append(_hole(17, works.id, what, "Answer them with the depth of the anchor.", order))  # fmt: skip
    for number in lines_left(book, works, promised):
        x = book.line(number)
        text = f"{x.case}: {x.text}" if x.case else x.text
        what = f"This approved line reached no row of the sheet: {number} “{text}”"
        out.append(_hole(17, number, what, "Use it, or say why it is not needed.", order))
    if out or not mine.open:
        return out
    what = f"{mine.answered} of {mine.asked} questions are answered. Open: {', '.join(mine.open[:OPEN_SHOWN])}"
    return [Finding(check=17, where=works.id, what=what, severity="note", order=order)]


def last_against_first(book: Book, limits: BookLimits) -> list[Finding]:
    order = written_order(book)
    if len(order) < 10:  # fewer: the first five and the last five are partly the same sheets
        return []
    first, last = first_and_last(book)
    if last >= limits.depth_share_min * first:
        return []
    share = {i: depth_of(book, book.work(i)).share for i in order[-5:]}
    thinnest = min(share, key=lambda i: (share[i], i))
    what = f"The five sheets written last answer {last:.0%} of their questions, the first five {first:.0%}."
    return [_hole(17, thinnest, what, "Write it as deep as the first ones.", f"{WORKS}:{thinnest}")]


# ------------------------------------------------------------------------------------------------------------ the table
def _each(one: Callable[[CheckInput, ScreenWorks], list[Finding]]) -> Check:
    return lambda ci: [f for w in ci.book.works for f in one(ci, w)]


def _looks(book: Book, screen: str) -> ScreenLooks:
    return next((x for x in book.screen_looks if x.id == screen), ScreenLooks(id=screen))


def _form(ci: CheckInput) -> list[Finding]:
    return (
        [f for w in ci.book.works for f in form_in_works(ci.book, w)]
        + form_in_rules(ci.book)
        + new_facts(ci.book)
    )


def _depth(ci: CheckInput) -> list[Finding]:
    level, works = anchors(ci.book), {w.id: w for w in ci.book.works}
    family = {b.id: b.family or b.kind or "other" for b in ci.book.briefs}
    promised = homeless(ci.book)
    out = [
        f
        for w in ci.book.works
        for f in depth_against(ci.book, w, works.get(level.get(family.get(w.id, ""), "")), ci.limits, promised.get(w.id, ()))
    ]  # fmt: skip
    return [*out, *last_against_first(ci.book, ci.limits)]


CHECKS: dict[int, Check] = {
    2: _each(lambda ci, w: buttons_of(ci.book, w)),
    3: _each(lambda ci, w: sources_of(ci.book, w)),
    9: _form,
    10: _each(lambda ci, w: places_of(ci.book, w, _looks(ci.book, w.id), ci.limits)),
    17: _depth,
}
