"""What the writers of the screens are shown: one block of text for each kind of material, only what these screens need.

The answer of a call is saved under its input, so nothing stands here that changes without the screen being touched."""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Sequence
from typing import Any

from mde_spec_agent.lanes.book import blocks
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book import Book, Line, PackageLine
from mde_spec_core.book.looks import COLOUR_ROLES, TEXT_ROLES, PatternOption
from mde_spec_core.book.questions import button_questions, screen_questions
from mde_spec_core.book.screens import ScreenLooks, ScreenWorks

# what of a feature a screen has to keep; the rest (why, where it starts, what one touches) stands in the screen's own lines
_PROMISES = ("sentence", "follows", "other_side", "not_part", "what_if", "done_when")
_LAYOUT_HEAD = re.compile(r"^(?:LAYOUT |OUR LAYOUT )")
_LINKS = re.compile(
    r"^( *)(?:read_by|written_by|opened_from|from_outside):\n(?:\1 *- .*(?:\n|$))+", re.M
)
_AFTER_LAYOUTS = ("neighbours:", "finds:")
SOURCE = ("from_lines", "mark", "origin", "reason", "stand_in")


def language(book: Book) -> str:
    return book.meta.language


def order_text(book: Book, screens: Sequence[str]) -> str:
    out = [f"The first language of the app is “{language(book)}”."]
    names = {p.id: f"{p.name} ({p.id})" for p in book.people}
    home = book.people[0].first_screen if book.people else ""
    for s in screens:
        b = book.brief(s)
        kind = "main screen" if b.main else "ordinary screen"
        if s == home:
            kind = "main screen, the first one of the main person: the richest screen of the app"
        out.append(
            f"{s} {b.name}: {kind}, kind {b.kind or 'not said'}, for {', '.join(names.get(p, p) for p in b.people)}"
        )
    return "\n".join(out)


def places_text(book: Book, screens: Sequence[str], *, back: bool = False) -> str:
    """The row of main places these people have, in order, and with ``back`` where the way back leads, by the names of the
    screens: a layout has to draw both, not to guess them."""
    people = {p for s in screens for p in book.brief(s).people}
    name = {b.id: b.name for b in book.briefs}
    rows = [
        (p.name, [f"{name.get(s, s)} ({s})" for s in p.main_places])
        for p in book.people
        if p.id in people
    ]
    out = [f"Main places of {who}, in this order: {', '.join(row)}" for who, row in rows if row]
    for r in book.routes:
        if back and r.id in screens and r.back and re.search(r"SCR-\d+", r.back):
            leads = re.sub(r"SCR-\d+", lambda m: f"{m[0]} “{name.get(m[0], '')}”", r.back)
            out.append(f"{r.id}, the way back: {leads}")
    return "\n".join(out)


def _numbers(line: Line) -> str:
    return ", ".join(line.from_lines) or line.id


def facts_text(book: Book, screens: Sequence[str]) -> str:
    """The loosened brief: ``SCR-003.shows.1 (shows) which day it is for``. What the user typed also binds in its form."""
    out: list[str] = []
    for s in screens:
        b = book.brief(s)
        rows = [f"{_numbers(f)} ({f.topic}) {f.text}" for f in b.facts]
        rows += [f"{_numbers(f)} (typed) The user wants it exactly so: {f.text}" for f in b.forms if f.origin == "said"]  # fmt: skip
        if rows:
            out.append("\n".join([f"== {s} {b.name}", *rows]))
    return "\n\n".join(out)


def forms_text(book: Book, screens: Sequence[str]) -> str:
    out: list[str] = []
    for s in screens:
        for f in book.brief(s).forms:
            binds = "binds, the user typed it" if f.origin == "said" else "one offer among others"
            out.append(f"{s} {_numbers(f)} ({binds}) {f.text}")
    return "\n".join(out)


def _promises(book: Book, screens: Sequence[str]) -> list[PackageLine]:
    wanted = {f for s in screens for f in book.brief(s).features}
    return [x for x in book.lines if x.record in wanted and (x.kind in _PROMISES or x.id == x.record)]  # fmt: skip


def _other_rules(book: Book, screens: Sequence[str]) -> list[PackageLine]:
    """Rules of their features that do not name the screen: signing in elsewhere, for example, matters on every screen
    one signs in from."""
    features = {f for s in screens for f in book.brief(s).features}
    named = {r for s in screens for r in book.brief(s).rules}
    return [x for x in book.lines if x.kind == "rule" and features & set(x.about) and x.id not in named]  # fmt: skip


def _messages(book: Book, screens: Sequence[str]) -> list[PackageLine]:
    """Messages that open a screen their buttons lead to: often the ones that go out when the button is touched. In the
    words of the package: the step beside this one is writing them anew."""
    to = {t for x in book.lines if x.record in screens and x.kind == "action" for t in x.to}
    return [x for x in book.lines if x.kind == "message" and (to - {*screens}) & set(x.about)]


def features_text(book: Book, screens: Sequence[str]) -> str:
    out: list[str] = []
    for title, rows in (
        ("", _promises(book, screens)),
        ("Other rules of these features:", _other_rules(book, screens)),
        ("Messages that open a screen one gets to from here:", _messages(book, screens)),
    ):
        out += [title] if title and rows else []
        out += [blocks.line_text(x) for x in rows]
    return "\n".join(out)


def lines_behind(book: Book, screen: str) -> set[str]:
    """The number of every package line a writer of this screen is shown."""
    b, one = book.brief(screen), [screen]
    rows = [*_promises(book, one), *_other_rules(book, one), *_messages(book, one)]
    return {screen, *b.lines, *b.rules, *b.words, *(x.id for x in rows)}


def decisions_text(book: Book, screens: Sequence[str], ids: Collection[str]) -> str:
    """What was settled about these screens, their rules and their features, out of the decisions with these ``ids``.
    Each with its number: a row that rests on one names it. The numbers of a step do not depend on who was faster
    (``deciding``), and neither does their order here."""
    near = set(screens)
    for s in screens:
        b = book.brief(s)
        near.update([*b.rules, *b.features, *b.lines])
    rows = [d for d in book.decisions if d.id in ids and near & {*d.about, *d.from_lines}]
    why = {d.id: f" (because {d.reason})" if d.reason else "" for d in rows}
    return "\n".join(sorted(f"{d.id} {d.question} {d.decision}{why[d.id]}" for d in rows))


def everywhere_text(book: Book) -> str:
    """Behaviour everywhere, with the package's own words about working without internet."""
    lines = [f"{x.id} {x.text}" for x in book.everywhere]
    return "\n".join([*lines, blocks.lines_text(book, records=["OFFLINE"])]).strip()


def names_text(book: Book, screens: Sequence[str], *, links: bool = True, sheets: str = "") -> str:  # fmt: skip
    """The part of the name book that belongs to the fixed half (the components belong to the layouts). Without ``links``
    it leaves out which other screens open a route or use a shared state: that follows from their sheets, and a change
    there is no reason to write this screen again."""
    text = blocks.names_text(book, screens, sheets=sheets).split("\n\nComponents:\n")[0]
    return text if links else _LINKS.sub("", text)


def split_sheet(text: str) -> tuple[str, str]:
    """A sheet of the research book in two: what other apps do, and how they lay it out."""
    facts: list[str] = []
    layouts: list[str] = []
    inside = False
    for raw in text.splitlines():
        if _LAYOUT_HEAD.match(raw):
            inside = True
        elif raw.startswith(_AFTER_LAYOUTS):
            inside = False
        (layouts if inside else facts).append(raw)
    return "\n".join(facts), "\n".join(layouts)


def research_text(run: BookRun, screens: Sequence[str]) -> str:
    """What other apps do on such screens, without their layouts; one line for each feature of these screens."""
    sheets = [split_sheet(run.research.sheet(s))[0] for s in screens]
    features = dict.fromkeys(f for s in screens for f in run.book.brief(s).features)
    return "\n\n".join(x for x in [*sheets, *(run.research.in_short(f) for f in features)] if x)


def layouts_text(run: BookRun, screens: Sequence[str]) -> str:
    """The layout references of the research book for these screens, as they stand there."""
    return "\n\n".join(x for s in screens if (x := split_sheet(run.research.sheet(s))[1]))


def asks(book: Book, screens: Sequence[str]) -> list[str]:
    """The questions of these screens: those of every screen once, then those of each kind."""
    kinds = dict.fromkeys(book.brief(s).kind for s in screens)
    out = [f"{q.key}: {q.ask}" for q in screen_questions("")]
    for kind in kinds:
        own = [q for q in screen_questions(kind) if q.kinds]
        who = ", ".join(s for s in screens if book.brief(s).kind == kind)
        out += [f"{q.key} (only {who}): {q.ask}" for q in own]
    return out


def button_asks() -> list[str]:
    of = {"always": "every button", "call": "calls the server", "change": "changes something there"}
    return [f"{q.key} ({of[q.of]}): {q.ask}" for q in button_questions()]


# ------------------------------------------------------------------------------------------------ sheets, read by others
def sheet_text(works: ScreenWorks, *, sources: bool = False) -> str:
    """One finished sheet as compact text. Without its sources it is what a builder reads, and the list of what answers
    which question is left out, too. What is still open is no part of it: an example must not teach that something may
    stay open."""
    answered = works.answered if sources else []
    works = works.model_copy(update={"still_open": [], "rules": [], "written": 0, "answered": answered})  # fmt: skip
    text = blocks.yaml_text(works, drop=() if sources else SOURCE)
    return f"== {works.id}\n{text}"


def sheets_text(book: Book, screens: Iterable[str], *, sources: bool = False) -> str:
    done = {w.id: w for w in book.works}
    return "\n\n".join(sheet_text(done[s], sources=sources) for s in screens if s in done)


def pieces(works: ScreenWorks) -> list[str]:
    """Everything that needs a place in every layout, the most important first, one line each:
    ``SCR-003.total | part | the total | Total {amount} | ...``."""
    out: list[str] = []

    def row(number: str, sort: str, *bits: str) -> None:
        out.append(" | ".join([number, sort, *(b.replace("|", "/") for b in bits if b)]))

    for p in works.parts:
        if p.in_place_of:
            continue
        others = [x for x in works.parts if x.in_place_of == p.id]
        row(
            p.id,
            "part",
            p.what,
            f"says “{p.says}”" if p.says else "",
            f"in the same place by state: {'; '.join(f'{x.id} “{x.says}”' if x.says else f'{x.id} {x.what}' for x in others)}"
            if others
            else "",
            f"written: {p.format}" if p.format else "",
            f"missing: {p.missing}" if p.missing else "",
            f"longest: {p.longest}" if p.longest else "",
            f"only in mode {', '.join(p.modes)}" if p.modes else "",
        )
    for i in works.inputs:
        row(i.id, "input", f"“{i.label}”" if i.label else "", i.what, i.type, i.limits, f"starts as {i.starts_as}" if i.starts_as else "", f"when wrong: {i.when_wrong}" if i.when_wrong else "")  # fmt: skip
    for a in works.actions:
        row(a.id, "button", a.label, a.does, f"stands {a.stands}" if a.stands else "")
    return out


def moments_text(works: ScreenWorks) -> str:
    """What can happen on the screen, for the layouts: what everybody must find, modes, moments, and of a button the
    question before something final, what it says when it worked, cannot be used or fails, and what it does offline."""
    out = [f"{works.id} job: {works.job} First question: {works.first_question}"]
    out += [f"for everybody: {x.text}" for x in works.for_everybody]
    out += [f"read aloud in this order: {', '.join(works.reader_order)}"] if works.reader_order else []  # fmt: skip
    out += [f"mode {m.name}: {m.when}" for m in works.modes]
    out += [f"{m.id} {m.moment}: {m.happens}" + (f" Says “{m.says}”" if m.says else "") + (f" One can: {m.can_do}" if m.can_do else "") for m in works.moments]  # fmt: skip
    for a in works.actions:
        out += [f"{a.id} asks first: {a.danger}"] if re.search('[“„«"]', a.danger) else []
        out += [f"{a.id} has worked: {' '.join(x for x in (a.changes, f'Says “{a.says}”' if a.says else '') if x)}"] if a.changes or a.says else []  # fmt: skip
        out += [f"{a.id} without internet: {a.no_internet}"] if a.no_internet else []
        out += [f"{a.id} cannot be used unless {c.condition} Says “{c.says_otherwise}”" for c in a.works_when if c.says_otherwise]  # fmt: skip
        out += [f"{f.id} fails: says “{f.says}” Then: {f.next}" for f in a.failures]
        out += [f"{a.id} waits: locked {a.locked}"] if a.locked else []
    return "\n".join(out)


# --------------------------------------------------------------------------------------------------- for the layouts
def on_every_screen(book: Book) -> str:
    """What stands on a screen while it loads, when that failed and without internet, with the words."""
    wanted = ("loading", "failed", "no_internet")
    return "\n".join(f"On every screen, {x.topic}: {x.text}" for x in book.everywhere if x.topic in wanted)  # fmt: skip


def looks_text(book: Book) -> str:
    return "\n".join(
        f"Look {x.number} “{x.name}”{' (recommended: your picture shows this one)' if x.recommended else ''}: {x.idea}"
        for x in book.looks
    )


def patterns_text(book: Book) -> str:
    def used(p: PatternOption) -> str:
        looks = [str(x.number) for x in book.looks if p.id in x.patterns]
        return f" (look {' and '.join(looks)})" if looks else ""

    return "\n".join(f"{p.id} {p.topic}, “{p.name}”{used(p)}: {p.how}" for p in book.patterns)


def components_list(book: Book) -> list[str]:
    return [f"{c.name}: {c.job}" + (f" States: {', '.join(c.states)}" if c.states else "") for c in book.components]  # fmt: skip


def _sizes(book: Book, role: str) -> str:
    """ "body 18 to 20 (up to 28 from line to line)": what a role measures in the first font pair of the looks."""
    uses = [u for x in book.looks for u in (x.fonts[0].uses if x.fonts else []) if u.role == role]
    if not uses:
        return role
    small, large = min(u.points for u in uses), max(u.points for u in uses)
    line = max(round(u.points * u.line_height) for u in uses)
    return f"{role} {small if small == large else f'{small} to {large}'} (up to {line} from line to line)"


def roles_text(book: Book) -> str:
    edges = sorted({x.spacing_points for x in book.looks})
    out = [f"Colour roles: {', '.join(COLOUR_ROLES)}."]
    out += [f"Text roles, in points: {', '.join(_sizes(book, r) for r in TEXT_ROLES)}."]
    out += [f"Usual distance from the edge: {' to '.join(str(n) for n in dict.fromkeys((edges[0], edges[-1])))}."] if edges else []  # fmt: skip
    return "\n".join(out)


def _real(row: dict[str, Any], kind: str) -> str:
    """The texts of one kind of real content: "longest: Flat 24, rear building"."""
    texts = [str(x.get("text") or x.get("value") or "") if isinstance(x, dict) else str(x) for x in row.get(kind) or []]  # fmt: skip
    return f"{kind.replace('_', ' ')}: {'; '.join(t for t in texts if t)}" if any(texts) else ""


def content_text(run: BookRun, screens: Sequence[str]) -> str:
    """Real content to fill a layout with: the examples of the fields and rules, and what research found."""
    book = run.book
    mine = set(screens)
    out: list[str] = []
    rules = {r for s in screens for r in book.brief(s).rules}
    out += [f"{r.id}: {r.example.text}" for r in book.rules if r.id in rules and r.example.text]
    for t in book.things:
        if mine & set(t.screens):
            shown = [f"{f.name} {f.example}" for f in t.fields if f.example]
            out += [f"{t.name}: {', '.join(shown)}"] if shown else []
    for c in run.research.content(screens):
        shown = [_real(c, kind) for kind in ("entries", "figures", "longest", "hard_cases")]
        out += [f"{c.get('id', '')} {c.get('thing', '')}: {'. '.join(x for x in shown if x)}"] if any(shown) else []  # fmt: skip
    return "\n".join(out)


def looks_sheet(looks: ScreenLooks) -> str:
    """The layouts of a screen as they stand, for whoever changes them."""
    return f"== {looks.id}\n{blocks.yaml_text(looks, drop=('rejected', 'drawing'))}"
