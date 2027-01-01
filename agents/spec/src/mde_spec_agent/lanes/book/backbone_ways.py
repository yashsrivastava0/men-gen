"""Step 3a, second part: the map of the app. Every screen gets its route, the phone gets its memory, and what happens
everywhere is said once."""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence

from mde_spec_agent.lanes.book.backbone_brief import REPAIR_ROUND, drop, said
from mde_spec_agent.lanes.book.backbone_keep import give_ids, joined
from mde_spec_agent.lanes.book.backbone_links import plain_lines, settled_text
from mde_spec_agent.lanes.book.backbone_text import (
    params_in,
    route_path,
    snake,
    unique,
    words_of,
)
from mde_spec_agent.lanes.book.blocks import HIDDEN, lines_text, rules_text, yaml_text
from mde_spec_agent.lanes.book.deciding import decide
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.ways.schema import RouteRow, SharedFieldRow, WaysIn, WaysOut
from mde_spec_agent.lanes.book.ways.spec import CALL as WAYS
from mde_spec_core.book import Book, Finding, Line, put
from mde_spec_core.book.screens import ScreenBrief
from mde_spec_core.book.standards import add_standards
from mde_spec_core.book.works import (
    Decision,
    Route,
    RouteParam,
    SharedField,
    SharedState,
)


# ------------------------------------------------------------------------------------------------------ what it is given
def _job(b: ScreenBrief) -> str:
    return next((f.text for f in b.facts if f.topic == "job"), b.name)


def screen_line(book: Book, b: ScreenBrief) -> str:
    """``SCR-003 “Check my order” (review; ROL-004; main place 2): job. Buttons: “Send order” -> SCR-007``"""
    bits = [b.kind or "screen", ", ".join(b.people)]
    if b.main_place:
        bits.append(f"main place {b.main_place}" + (f" for {', '.join(b.main_for)}" if b.main_for else ""))  # fmt: skip
    if b.start:
        bits.append(f"opens at: {b.start}")
    buttons = [
        f"“{x.case}”" + (f" -> {' or '.join(x.to)}" if x.to else "")
        for x in book.lines
        if x.record == b.id and x.kind == "action" and x.case
    ]
    row = f" Buttons: {'; '.join(buttons)}" if buttons else ""
    return f"{b.id} “{b.name}” ({'; '.join(bits)}): {_job(b)}{row}"


def signs_in(run: BookRun) -> bool:
    if any(x.topic == "signs_in" for p in run.book.people for x in p.lines):
        return True
    return any(f.group == "getting_in" for f in run.package.features)


def _people(run: BookRun) -> str:
    somebody = signs_in(run)
    out: list[str] = []
    for p in run.book.people:
        how = next((x.text for x in p.lines if x.topic == "signs_in"), "")
        bits = [f"starts at {p.first_screen}" if p.first_screen else ""]
        bits.append(f"main places {', '.join(p.main_places)}" if p.main_places else "no main places yet")  # fmt: skip
        bits.append(f"signs in: {how or 'yes, the package does not say how'}" if somebody else "")
        bits += [f"{x.topic.replace('_', ' ')}: {x.text}" for x in p.lines if x.topic in ("may_see", "may_change", "never_sees")]  # fmt: skip
        out.append(f"{p.id} {p.name}: " + "; ".join(b.rstrip(". ") for b in bits if b))
    return "\n".join(out)


def things_short(book: Book, things: Iterable[str] = ()) -> str:
    """``Item (ENT-101): id, name, holder -> Neighbour; states on_shelf, taken``: enough to use its words."""
    wanted = set(things)
    out: list[str] = []
    for t in book.things:
        if wanted and t.id not in wanted:
            continue
        fields = ", ".join(
            f.name + (f" -> {f.refers_to}" if f.refers_to else "")
            for f in t.fields
            if f.name != "state"
        )
        states = f"; states {', '.join(s.name for s in t.states)}" if t.states else ""
        out.append(f"{t.name} ({t.id}): {fields}{states}")
    return "\n".join(out)


def _shared_text(book: Book) -> str:
    return "\n".join(
        f"{s.name}: {s.means}. Fields: {', '.join(f.name for f in s.fields) or 'none yet'}"
        for s in book.shared
    )


def openers(book: Book) -> dict[str, list[str]]:
    """Which screens the package leads from, for every screen."""
    out: dict[str, list[str]] = {b.id: [] for b in book.briefs}
    for x in book.lines:
        for to in x.to if x.record.startswith("SCR-") else []:
            if to != x.record and to in out and x.record not in out[to]:
                out[to].append(x.record)
    return out


def find_holes(run: BookRun) -> list[str]:
    """What the package leaves open about ways, as code sees it."""
    book = run.book
    opened = openers(book)
    places = {s for p in book.people for s in (*p.main_places, p.first_screen)}
    by_message = {m.opens for m in book.messages}
    out: list[str] = []
    for b in book.briefs:
        if not opened[b.id] and b.id not in places | by_message and not b.start:
            out.append(f"No button and no message opens {b.id} “{b.name}”.")
        for x in plain_lines(book, b.id):
            if x.kind == "action" and not x.to:
                out.append(f"{x.id}: nobody says where “{x.case or x.text}” on {b.id} leads.")
    for p in book.paths:
        for n, (a, b) in enumerate(zip(p.steps, p.steps[1:], strict=False), 1):
            if a.screen == b.screen or not opened.get(b.screen) or a.screen in opened[b.screen]:
                continue
            if b.screen not in places | by_message and not book.brief(b.screen).start:
                out.append(f"{p.id} “{p.name}”: step {n} is on {a.screen}, step {n + 1} on {b.screen}, but no button leads there.")  # fmt: skip
    return [f"H{n}: {text}" for n, text in enumerate(dict.fromkeys(out), 1)]


def names_that_exist(run: BookRun) -> str:
    routes = {r.id: r for r in (*(run.final.routes if run.final else []), *run.book.routes)}
    shared = {s.name: s for s in (*(run.final.shared if run.final else []), *run.book.shared)}
    out = [f"{r.id} is {r.name} {r.path}" for r in routes.values()]
    out += [f"shared {s.name}: {', '.join(f.name for f in s.fields)}" for s in shared.values()]
    return "\n".join(out)


def _stands(book: Book, screens: Sequence[str], whole: bool, faults: Sequence[str]) -> str:
    """What a repair may change, as it stands: the routes asked for, and the shared states and lines about every screen
    that a fault names (all of them when it names none)."""
    said = "\n".join(faults)
    once = [*book.shared, *book.everywhere] if whole else []
    named = [x for x in once if any(re.search(rf"(?<![\w.]){re.escape(n)}(?!\w)", said) for n in (x.id, getattr(x, "name", "")) if n)]  # fmt: skip
    named = named or once
    parts = [
        ("routes", [r for r in book.routes if r.id in screens], HIDDEN),
        ("shared", [x for x in named if isinstance(x, SharedState)], (*HIDDEN, "id")),
        ("everywhere", [x for x in named if isinstance(x, Line)], (*HIDDEN, "id")),
    ]
    return "\n".join(f"{name}\n{yaml_text(rows, drop=drop)}" for name, rows, drop in parts if rows)


def _ways_in(run: BookRun, screens: list[str], *, whole: bool, faults: list[str]) -> WaysIn:
    book = run.book
    screens = [s for s in screens if s]
    everything = [b.id for b in book.briefs]
    crossing = [r.id for r in book.rules if len(r.screens) != 1]
    gaps = [d.id for d in book.decisions if d.kind != "gap"]
    return WaysIn(
        screens="\n".join(screen_line(book, b) for b in book.briefs),
        write_for=[] if screens == everything and not faults else screens,
        whole_app=whole,
        people=_people(run),
        things=things_short(book),
        shared=_shared_text(book) if whole else "",
        rules=rules_text(book, crossing),
        settled=settled_text(book, _about_ways(book, gaps)),
        messages="\n".join(
            f"{m.id} (sent {m.when}) -> {m.opens}" for m in book.messages if m.opens
        ),
        offline=lines_text(book, records=["OFFLINE"]) if whole else "",
        # how people get through such journeys elsewhere: the screens and the ways between them
        research=run.research.parts(
            [p.id for p in run.package.paths], ("ways", "steps", "gives_up", "what_if")
        )
        if whole
        else "",
        holes="\n".join(find_holes(run)) if whole and not faults else "",
        faults=faults,
        stands=_stands(book, screens, whole, faults) if faults else "",
        already=names_that_exist(run),
    )


def _about_ways(book: Book, decisions: list[str]) -> list[str]:
    """Screens, so that ``settled_text`` shows what was decided about them and not about one thing only."""
    wanted = set(decisions)
    return [n for d in book.decisions if d.id in wanted for n in d.about if n.startswith("SCR-")]


# ------------------------------------------------------------------------------------------------------------ writing
async def write_ways(run: BookRun, only: Sequence[str] = (), *, faults: Mapping[str, list[str]] | None = None) -> None:  # fmt: skip
    """All routes in one call, because a way has two ends. With ``only`` (screens, ``""`` for the whole app) these parts are
    written again because of ``faults``."""
    book, wrong = run.book, dict(faults or {})
    screens = [b.id for b in book.briefs if not only or b.id in only]
    if not book.briefs:
        return
    whole = not only or "" in only
    screens = screens or [""]  # only what is said once is wrong: no route is asked for
    texts = [t for part in wrong.values() for t in part]
    parts = await run.ask_all(
        WAYS,
        screens,
        # an answer that is too long comes back in halves; what is said once stands in the first of them
        lambda part: _ways_in(run, part, whole=whole and part[0] == screens[0], faults=texts),
        size=len(screens),
        round=REPAIR_ROUND if only else 1,
    )
    again = {s for s in only if s} if only else set(screens)
    rows = {r.screen: (r, got) for part, got in parts for r in got.output.routes if r.screen in part}  # fmt: skip
    for b in book.briefs:
        if b.id in again and b.id in rows:
            _route(run, b, *rows[b.id], anew=bool(only))
    first = parts[0][1]
    if whole:
        _main_places(run, first.output)
        _shared(run, first, anew=bool(only))
        _everywhere(run, first, anew=bool(only))
        _holes(run, first.output)
        drop(run, first.output.not_needed)
    _fill_routes(run)
    for part, got in parts:
        numbers = [s for s in part if s in again]
        if whole and got is parts[0][1]:
            numbers += _said_once(run, first.output) if only else [*(s.id for s in book.shared), *(e.id for e in book.everywhere)]  # fmt: skip
        run.made(got, numbers)
    add_standards(run.book, signs_in=signs_in(run))  # by code, not by the writer above


def _said_once(run: BookRun, out: WaysOut) -> list[str]:
    """The shared states and lines about every screen that a repair wrote anew."""
    names = {
        snake(n) for n in (*(r.name for r in out.shared), *(f.shared for f in out.shared_fields))
    }
    topics = {f"EVW.{r.topic}" for r in out.everywhere}
    return [*(s.id for s in run.book.shared if s.name in names), *(e.id for e in run.book.everywhere if e.id in topics)]  # fmt: skip


def _route(run: BookRun, b: ScreenBrief, row: RouteRow, got: Answer[WaysOut], *, anew: bool) -> None:  # fmt: skip
    book, out = run.book, got.output
    before = {r.id: r for r in (*(run.previous.routes if run.previous else []), *book.routes)}
    old = before.get(b.id)
    if old is not None and not anew and run.stays([b.id], got, call=WAYS.id):
        put(book.routes, old.model_copy(deep=True))
        return
    others = [r for r in (*before.values(), *book.routes) if r.id != b.id]
    name = old.name if old else unique(snake(row.name) or snake(b.name), [r.name for r in others])
    path = route_path(row.path)
    if any(_shape(r.path) == _shape(path) for r in others):  # two screens at one address
        path = unique(path, [r.path for r in others], [f"/{b.id[4:]}"])
    params = {snake(p.name): p for p in out.params if p.screen == b.id}
    needs = [
        RouteParam(name=n, type=p.type, means=p.means.strip(), required=p.required)
        for n, p in params.items()
    ]
    for n in params_in(path):  # a value of the address without a row is the number of something
        if n not in params:
            needs.append(RouteParam(name=n, means=" ".join(words_of(n))))
    put(
        book.routes,
        Route(
            id=b.id,
            name=name,
            path=path,
            needs=needs,
            works_on=[snake(s) for s in row.works_on],
            who=list(b.people),
            sign_in=row.sign_in,
            not_allowed=row.not_allowed.strip(),
            when_missing=row.when_missing.strip(),
            back=row.back.strip(),
            after_leaving=row.after_leaving.strip(),
            from_outside=[x.strip() for x in row.from_outside if x.strip() and "MSG-" not in x],
            **sourced(run, [b.id, *row.from_lines], origin=row.origin, reason=row.reason),
        ),
    )


def _shape(path: str) -> str:
    return "/".join(":" if p.startswith(":") else p for p in path.split("/"))


def _main_places(run: BookRun, out: WaysOut) -> None:
    """The package names the main places; only a kind of person without any gets those of the answer."""
    screens = {b.id: b for b in run.book.briefs}
    rows = {r.person: r.screens for r in out.main_places}
    before = {p.id: p.main_places for p in run.previous.people} if run.previous else {}
    for p in run.book.people:
        if p.main_places:
            continue
        chosen = before.get(p.id) or rows.get(p.id, [])
        p.main_places = [s for s in dict.fromkeys(chosen) if s in screens and p.id in screens[s].people][: run.limits.main_places_max]  # fmt: skip


def _fill_routes(run: BookRun) -> None:
    """What follows from other records: main places, what opens a screen, which shared state exists."""
    book, opened = run.book, openers(run.book)
    shared = {s.name for s in book.shared}
    for r in book.routes:
        b = book.brief(r.id)
        r.main_for = [p.id for p in book.people if r.id in p.main_places]
        places = [p.main_places.index(r.id) + 1 for p in book.people if r.id in p.main_places]
        r.main_place = b.main_place or (min(places) if places else 0)
        r.opened_from = list(dict.fromkeys([*opened.get(r.id, []), *_closed_by(book, r.id)]))
        start = [b.start] if b.start else []
        links = [m.id for m in book.messages if m.opens == r.id]
        rest = [x for x in r.from_outside if x not in (*start, *links) and "MSG-" not in x]
        r.from_outside = list(dict.fromkeys([*start, *rest, *links]))
        r.works_on = [s for s in dict.fromkeys(r.works_on) if s in shared]


def _closed_by(book: Book, screen: str) -> list[str]:
    """Screens that lead here because a gap was closed that way: the first number of ``about`` is the way in."""
    return [
        d.about[0]
        for d in book.decisions
        if d.kind == "gap" and len(d.about) > 1 and d.about[1] == screen and d.about[0] != screen
    ]


# ------------------------------------------------------------------------------------------------- shared, everywhere
def _field(row: SharedFieldRow, things: Mapping[str, str]) -> SharedField:
    return SharedField(
        name=snake(row.name),
        type=row.type,
        many=row.many,
        means=row.means.strip(),
        refers_to=things.get(row.refers_to.strip(), ""),
        choices=[snake(c) for c in row.choices] if row.type == "choice" else [],
    )


def _mend_shared(run: BookRun, out: WaysOut) -> None:
    """A repair changes the rows it gives, in their place; the other states and fields stay, and so does every name."""
    book = run.book
    screens = {b.id for b in book.briefs}
    things = {t.id: t.name for t in book.things} | {t.name: t.name for t in book.things}
    rows = {s.name: s for s in book.shared}
    for row in out.shared:
        name = snake(row.name)
        if not name:
            continue
        old = rows.get(name) or SharedState(id="", name=name, means="")
        lines = dict.fromkeys([*old.from_lines, *row.from_lines])
        rows[name] = SharedState(
            id=old.id,
            name=name,
            means=row.means.strip() or old.means,
            fields=old.fields,
            kept=row.kept.strip() or old.kept,
            written_by=[s for s in dict.fromkeys(row.written_by) if s in screens] or old.written_by,
            read_by=[s for s in dict.fromkeys(row.read_by) if s in screens] or old.read_by,
            emptied_when=row.emptied_when or old.emptied_when,
            reload_after=row.reload_after or old.reload_after,
            **sourced(run, lines, origin=row.origin, reason=row.reason),
        )
    for row in out.shared_fields:
        if (state := rows.get(snake(row.shared))) is not None and snake(row.name):
            put_named(state.fields, _field(row, things))
    last = run.final.shared if run.final else []
    book.shared = give_ids(list(rows.values()), last, lambda n: f"SHD-{n:02d}", same=lambda a, b: a.name == b.name)  # fmt: skip


def put_named(rows: list[SharedField], new: SharedField) -> None:
    """The field of this name is changed where it stands; a new one comes last."""
    for n, old in enumerate(rows):
        if old.name == new.name:
            rows[n] = new
            return
    rows.append(new)


def _shared(run: BookRun, got: Answer[WaysOut], *, anew: bool) -> None:
    book, out = run.book, got.output
    if anew:
        _mend_shared(run, out)
        return
    screens = {b.id for b in book.briefs}
    named = {t.id: t.name for t in book.things} | {t.name: t.name for t in book.things}
    mine = {s.name: s for s in book.shared}  # what the things call put on the phone
    new: list[SharedState] = []
    for row in out.shared:
        name = snake(row.name)
        if not name or any(s.name == name for s in new):
            continue
        fields = [
            _field(f, named)
            for f in out.shared_fields
            if snake(f.shared) == name and snake(f.name)
        ]  # fmt: skip
        known = mine.pop(name, None)
        have = {f.name for f in fields}
        fields += [f for f in (known.fields if known else []) if f.name not in have]
        lines = [*(known.from_lines if known else []), *row.from_lines]
        new.append(
            SharedState(
                id=known.id if known else "",
                name=name,
                means=row.means.strip(),
                fields=list({f.name: f for f in fields}.values()),
                kept=row.kept.strip(),
                written_by=[s for s in dict.fromkeys(row.written_by) if s in screens],
                read_by=[s for s in dict.fromkeys(row.read_by) if s in screens],
                emptied_when=row.emptied_when,
                reload_after=row.reload_after,
                **sourced(run, dict.fromkeys(lines), origin=row.origin, reason=row.reason),
            )
        )
    before = run.previous.shared if run.previous else []
    rows = [*new, *mine.values()]
    if before:
        rows = joined(run, before, rows, got, owner=["OFFLINE"], call=WAYS.id)
    if signs_in(run) and not any(s.name == "me" for s in rows):
        rows.append(_me())
    last = run.final.shared if run.final else []
    book.shared = give_ids(rows, last, lambda n: f"SHD-{n:02d}", same=lambda a, b: a.name == b.name)  # fmt: skip


def _me() -> SharedState:
    return SharedState(
        id="",
        name="me",
        means="the signed-in person",
        kept="until signing out",
        emptied_when=["signing out"],
        fields=[
            SharedField(name="id", type="id", means="number of the person"),
            SharedField(name="name", means="the name others see"),
        ],
        reason="People sign in, so every screen has to know who it is.",
    )


def _everywhere(run: BookRun, got: Answer[WaysOut], *, anew: bool) -> None:
    out = got.output
    before = {e.id: e for e in run.previous.everywhere} if run.previous else {}
    lines: dict[str, Line] = {}
    for row in out.everywhere:
        number = f"EVW.{row.topic}"
        old = before.get(number)
        if old is not None and not anew and run.stays(old.from_lines or ["OFFLINE"], got, call=WAYS.id):  # fmt: skip
            lines[number] = old
        elif row.text.strip() and number not in lines:
            lines[number] = Line(id=number, text=row.text.strip(), topic=row.topic, **sourced(run, row.from_lines, origin=row.origin, reason=row.reason))  # fmt: skip
    for e in run.book.everywhere:
        lines.setdefault(e.id, e)
    run.book.everywhere = list(lines.values())


def _holes(run: BookRun, out: WaysOut) -> None:
    """Every hole that was closed is a decision; ``about`` begins with the screen that leads and the one it leads to."""
    book = run.book
    screens = {b.id for b in book.briefs}
    holes = dict(h.split(": ", 1) for h in find_holes(run))
    new: list[Decision] = []
    for row in out.holes:
        if row.hole not in holes or not row.decision.strip():
            continue
        question = holes[row.hole]
        about = [s for s in (row.from_screen, row.to) if s in screens]
        lines = [w for w in question.replace(":", " ").split() if w in {x.id for x in book.lines}]
        if row.button.strip() and row.button.strip() not in row.decision:
            row.decision = f"{row.decision.strip()} The button says “{row.button.strip()}”."
        new.append(
            Decision(id="", kind="gap", question=question, decision=row.decision.strip(), about=about,
                     **sourced(run, lines, origin="decided", reason=row.reason or "The package leaves it open."))
        )  # fmt: skip
    decide(run, "ways", new, same=lambda a, b: a.question == b.question)


# ------------------------------------------------------------------------------------------------------------- repair
async def repair_ways(run: BookRun, findings: list[Finding]) -> None:
    """The routes a check found wrong are written again; anything about shared state or everywhere asks for that part."""
    faults: dict[str, list[str]] = {}
    screens = {b.id for b in run.book.briefs}
    for f in findings:
        head = f.order.partition(":")[2].partition(".")[0]
        faults.setdefault(head if head in screens else "", []).append(said(f))
    if faults:
        await write_ways(run, list(faults), faults=faults)
