"""Parts 4 to 6 of the printed book: feature, journey and screen sheets, and every layout zone by zone."""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.printer_base import Writer, esc, ids, joined, mark_of, marked, words
from mde_research_agent.domain import book as b


def _w() -> dict[str, str]:
    return words()["words"]


def lines(out: Writer, title: str, items: Sequence[b.Line], at: str, name: str) -> None:
    if not items:
        return
    out.label(title, at)
    for i, line in enumerate(items):
        out.item(marked(line), f"{at} {name}[{i}]")


def app_ways(out: Writer, at: str, ways: Sequence[b.AppWay], names: dict[str, str]) -> None:
    w = _w()
    if not ways:
        return
    out.label(w["ways"], at)
    for i, way in enumerate(ways):
        here = f"{at} ways[{i}]"
        out.item(f"{esc(way.app)} {esc(names.get(way.app, ''))}".strip(), here)
        for j, step in enumerate(way.steps):
            out.item(marked(step), f"{here}.steps[{j}]", indent=1)
        if way.good:
            out.item(f"{w['good']}: {esc(way.good)}", here, indent=1)
        if way.weak:
            out.item(f"{w['weak']}: {esc(way.weak)}", here, indent=1)


def states(out: Writer, at: str, items: Sequence[b.StateNote]) -> None:
    w = _w()
    if not items:
        return
    out.label(w["states"], at)
    for i, s in enumerate(items):
        way = f" {w['way_out']}: {esc(s.way_out)}" if s.way_out else ""
        out.item(f"{esc(s.state)}: {esc(s.text)}{way} {mark_of(s)}", f"{at} states[{i}]")


def sheet_head(out: Writer, sheet: b.SheetBase, tags: Sequence[str]) -> None:
    w = _w()
    note = f" ({', '.join(tags)})" if tags else ""
    out.heading(3, f"{esc(sheet.number)} {esc(sheet.name)}{note}")
    if sheet.in_short:
        out.para(marked(sheet.in_short, w["in_short"]), f"{sheet.number} in_short")
    out.field(w["next_to"], ids(sheet.neighbours), sheet.number)


def sheet_tail(out: Writer, sheet: b.SheetBase, not_found: dict[str, b.NotFound]) -> None:
    w, names = _w(), words()
    at = sheet.number
    lines(out, w["against_user"], sheet.against_user, at, "against_user")
    if sheet.guesses:
        out.label(w["guesses"], at)
        for i, g in enumerate(sheet.guesses):
            verdict = names["verdicts"][g.verdict]
            out.item(
                f"{esc(g.number)} {w['guess']}: {esc(g.guess)}; {verdict}. {marked(g)}",
                f"{at} guesses[{i}]",
            )
    if sheet.open_points:
        out.label(w["open_points"], at)
        for i, p in enumerate(sheet.open_points):
            until = f" {w['until_then']}: {esc(p.until_then)}" if p.until_then else ""
            out.item(
                f"{esc(p.question)} ({w['for_whom']} {names['belongs_to'][p.belongs_to]}){until}",
                f"{at} open_points[{i}]",
            )
    lines(out, w["advice"], sheet.advice, at, "advice")
    if sheet.not_found:
        out.label(w["not_found"], at)
        for i, z in enumerate(sheet.not_found):
            rec = not_found.get(z)
            if rec is None:
                out.item(esc(z), f"{at} not_found[{i}]")
            else:
                tried = joined(rec.searches)
                out.item(f"{z} {esc(rec.question)} ({w['searches_tried']}: {tried})", z)


def feature(
    out: Writer, s: b.FeatureSheet, names: dict[str, str], nf: dict[str, b.NotFound]
) -> None:
    w = _w()
    sheet_head(out, s, [w["depth_short"]] if s.depth == "short" else [])
    app_ways(out, s.number, s.ways, names)
    lines(out, w["steps"], s.steps, s.number, "steps")
    states(out, s.number, s.states)
    lines(out, w["limits"], s.limits, s.number, "limits")
    lines(out, w["special"], s.special, s.number, "special")
    lines(out, w["goes_wrong"], s.goes_wrong, s.number, "goes_wrong")
    lines(out, w["other_side"], s.other_side, s.number, "other_side")
    sheet_tail(out, s, nf)


def journey(
    out: Writer, s: b.JourneySheet, names: dict[str, str], nf: dict[str, b.NotFound]
) -> None:
    w = _w()
    at = s.number
    sheet_head(out, s, [w["depth_short"]] if s.depth == "short" else [])
    app_ways(out, at, s.ways, names)
    if s.steps:
        out.label(w["steps"], at)
        for i, step in enumerate(s.steps):
            here = f"{at} steps[{i}]"
            screen = f" ({w['journey_screen']} {esc(step.screen)})" if step.screen else ""
            out.item(f"{w['journey_step']} {i + 1}{screen}: {esc(step.step)}", here)
            for key in ("does", "wants", "fears"):
                out.item(marked(getattr(step, key), w[key]), f"{here}.{key}", indent=1)
    lines(out, w["gives_up"], s.gives_up, at, "gives_up")
    if s.what_if:
        out.label(w["what_if"], at)
        for i, x in enumerate(s.what_if):
            out.item(f"{esc(x.case)}: {marked(x)}", f"{at} what_if[{i}]")
    if s.messages:
        out.label(w["messages"], at)
        for i, x in enumerate(s.messages):
            to = f" ({w['to']} {esc(x.to)})" if x.to else ""
            out.item(f"{esc(x.when)}{to}: {marked(x)}", f"{at} messages[{i}]")
    if s.stories:
        out.label(w["stories"], at)
        for i, story in enumerate(s.stories):
            here = f"{at} stories[{i}]"
            text = w["story"].format(
                who=esc(story.who), wants=esc(story.wants), so_that=esc(story.so_that)
            )
            finds = f" [{ids(story.finds)}]" if story.finds else ""
            out.item(text + finds, here)
            if story.done_when:
                out.item(f"{w['done_when']}: {joined(story.done_when)}", here, indent=1)
    sheet_tail(out, s, nf)


# ------------------------------------------------------------------------------------------------------------- layouts
def part_text(p: b.Part) -> str:
    """One component: what it is, then everything known about it."""
    w = _w()
    bits = [
        f"{w['place']} {esc(p.place)}" if p.place else "",
        f"{p.width}% {w['wide']}" if p.width else "",
        f"{p.height}% {w['high']}" if p.height else "",
        f"{w['shape']} {esc(p.shape)}" if p.shape else "",
        f"{w['shows']} {esc(p.content)}" if p.content else "",
        f"{w['text_style']} {esc(p.text_style)}" if p.text_style else "",
        f"{w['colour']} {esc(p.colour)}" if p.colour else "",
        f"{w['tap']}: {esc(p.tap)}" if p.tap else "",
        f"{w['part_states']}: {esc(p.states)}" if p.states else "",
    ]
    rest = "; ".join(x for x in bits if x)
    return f"{esc(p.what)}: {rest}" if rest else esc(p.what)


def layout_body(out: Writer, body: b.LayoutBody, at: str, path: str) -> None:
    """``path`` leads from ``at`` to the body ("" or ``layouts[0].``)."""
    w, behaves = _w(), words()["behaves"]
    out.para(f"{w['idea']}: {esc(body.idea)}", f"{at} {path}idea".strip())
    if body.zones:
        out.label(w["zones"], f"{at} {path}zones".strip())
        for i, z in enumerate(body.zones):
            here = f"{at} {path}zones[{i}]"
            form = w["zone"] if z.bottom else w["zone_without_height"]
            head = form.format(
                name=esc(z.name), top=z.top, bottom=z.bottom, behaves=behaves[z.behaves]
            )
            above = f", {w['above']} {esc(z.above)}" if z.above else ""
            out.item(f"{head}{above}:", here)
            for j, p in enumerate(z.parts):
                out.item(part_text(p), f"{here}.parts[{j}]", indent=1)
    if body.after:
        out.label(w["after"], f"{at} {path}after".strip())
        for i, step in enumerate(body.after):
            out.item(esc(step), f"{at} {path}after[{i}]")
    out.gap()
    colours = "; ".join(f"{esc(c.role)} {esc(c.colour)}" for c in body.colours)
    out.field(w["colours"], colours, f"{at} {path}colours".strip())
    out.field(w["letters"], esc(body.letters), f"{at} {path}letters".strip())
    out.field(w["density"], esc(body.density), f"{at} {path}density".strip())
    out.field(w["visible_states"], joined(body.states), f"{at} {path}states".strip())


def reference(out: Writer, y: b.LayoutRef) -> None:
    w, names = _w(), words()
    out.heading(
        4,
        f"{y.id} {esc(y.app_name or y.app)}, {esc(y.screen)}, {names['layout_marks'][y.mark]}, {y.read}",
    )
    refs = [f"{w['page']} {y.page}" if y.page else "", f"{w['app']} {y.app}" if y.app else ""]
    refs += [f"{w['helps']} {ids(y.helps)}" if y.helps else ""]
    refs += [f"{w['from_finds']} {ids(y.finds)}" if y.finds else ""]
    if any(refs):
        out.para(". ".join(x for x in refs if x), y.id)
    layout_body(out, y, y.id, "")
    out.field(w["good_here"], joined(y.good), f"{y.id} good")
    out.field(w["not_to_take"], joined(y.not_to_take), f"{y.id} not_to_take")


def screen(out: Writer, s: b.ScreenSheet, book: b.Book, nf: dict[str, b.NotFound]) -> None:
    w, names = _w(), words()
    at = s.number
    tags = [w["main_screen"]] if s.main else []
    tags += [w["depth_short"]] if s.depth == "short" else []
    sheet_head(out, s, tags)
    app_ways(out, at, s.ways, {a.id: a.name for a in book.apps})
    if s.first_question:
        out.para(marked(s.first_question, w["first_question"]), f"{at} first_question")
    if s.content:
        out.label(w["content"], at)
        for i, c in enumerate(s.content):
            out.item(f"{i + 1}. {esc(c.part)}: {marked(c)}", f"{at} content[{i}]")
    if s.buttons:
        out.label(w["buttons"], at)
        for i, x in enumerate(s.buttons):
            more = f" ({w['part_states']}: {joined(x.states)})" if x.states else ""
            more += f" {w['follows']}: {esc(x.follows)}" if x.follows else ""
            out.item(f"{esc(x.button)}: {esc(x.text)}{more} {mark_of(x)}", f"{at} buttons[{i}]")
    states(out, at, s.states)
    lines(out, w["rules"], s.rules, at, "rules")
    lines(out, w["data"], s.data, at, "data")
    lines(out, w["pictures"], s.pictures, at, "pictures")
    lines(out, w["filter_sort"], s.filter_sort, at, "filter_sort")
    if s.components:
        out.label(w["components"], at)
        for i, c in enumerate(s.components):
            when = f" ({w['fits_when']}: {esc(c.fits_when)})" if c.fits_when else ""
            out.item(f"{esc(c.part)}, {esc(c.option)}: {marked(c)}{when}", f"{at} components[{i}]")
    if s.references:
        byid = {y.id: y for y in book.layouts}
        shown = [
            f"{r} ({esc(byid[r].app_name)}, {esc(byid[r].screen)}, {names['layout_marks'][byid[r].mark]})"
            if r in byid
            else esc(r)
            for r in s.references
        ]
        out.para(f"{w['references']}: {'; '.join(shown)}", f"{at} references")
    out.field(w["no_reference"], esc(s.no_reference), f"{at} no_reference")
    if s.layouts:
        out.label(w["proposals"], at)
        for i, ly in enumerate(s.layouts):
            here = f"{at} layouts[{i}]"
            out.gap()
            out.add(f"#### {esc(at)} {esc(ly.name)}", here)
            layout_body(out, ly, at, f"layouts[{i}].")
            out.field(w["fits_when"], esc(ly.fits_when), here)
            out.field(w["borrows"], ids(ly.borrows), here)
            out.field(w["trade_off"], esc(ly.trade_off), here)
    sheet_tail(out, s, nf)
