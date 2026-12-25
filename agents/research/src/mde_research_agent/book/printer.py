"""``research_book.md`` from the JSON, by code, in the order of the eleven parts. Sheets name finds by their numbers; the finds
themselves stand once, with quote, app, link and date, in part 11. Every line of the text has an address: the record it
comes from (``S02 states[1]``), "" for a heading or a gap, which ``why`` follows back."""

from __future__ import annotations

from dataclasses import dataclass

from mde_research_agent.book import printer_sheets as sheets
from mde_research_agent.book.printer_base import (
    Writer,
    esc,
    ids,
    joined,
    link,
    mark_of,
    marked,
    words,
)
from mde_research_agent.domain import book as b


@dataclass(frozen=True)
class Printed:
    text: str
    addresses: tuple[
        str, ...
    ]  # for every line of the text the record it comes from ("S02 states[1]"), "" for a heading


def print_book(book: b.Book) -> Printed:
    out = Writer()
    names = {a.id: a.name for a in book.apps}
    missing = {z.id: z for z in book.not_found}
    _head(out, book)
    _summary(out, book)
    _apps(out, book)
    _must_haves(out, book)
    w = words()["parts"]
    if book.everywhere:
        out.heading(3, w["everywhere"])
        for i, line in enumerate(book.everywhere):
            out.item(f"{esc(line.text)} {mark_of(line)}", f"everywhere[{i}]")
    if book.features:
        out.heading(2, w["features"])
        for f in book.features:
            sheets.feature(out, f, names, missing)
    if book.journeys:
        out.heading(2, w["journeys"])
        for j in book.journeys:
            sheets.journey(out, j, names, missing)
    if book.screens or book.layouts:
        out.heading(2, w["screens"])
        if book.layouts:
            out.heading(3, w["refs"])
            for y in book.layouts:
                sheets.reference(out, y)
        for s in book.screens:
            sheets.screen(out, s, book, missing)
    _look(out, book)
    _content(out, book)
    _hints(out, book)
    _offers(out, book)
    _sources(out, book)
    text = out.text()
    return Printed(text=text, addresses=tuple(out.addresses))


def _head(out: Writer, book: b.Book) -> None:
    all_ = words()
    head = all_["head"]
    out.add(f"# {all_['title']}")
    out.add("")
    out.add(f"**{all_['labels'].get(book.label, esc(book.label))}**")
    out.add("")
    out.field(head["date"], str(book.as_of), "as_of")
    out.field(head["status"], all_["status"][book.status], "status")
    out.field(head["size"], esc(book.size), "size")
    out.field(head["languages"], ids(book.languages), "languages")
    out.field(head["country"], esc(book.country) or all_["country_open"], "country")
    for i, gap in enumerate(book.gaps):
        out.field(head["gaps"], esc(gap), f"gaps[{i}]")
    c = book.counts.model_dump()
    out.para(head["counts"].format(cost=f"{c.pop('cost_micros') / 1_000_000:.2f}", **c), "counts")
    out.gap()
    for text in all_["how_to_read"]:
        out.item(text, "")
    out.heading(2, all_["contents"])
    for key, items in (
        ("features", book.features),
        ("journeys", book.journeys),
        ("screens", book.screens),
    ):
        for s in items:
            out.item(f"{all_['parts'][key]}: {esc(s.number)} {esc(s.name)}", s.number)


def _summary(out: Writer, book: b.Book) -> None:
    out.heading(2, words()["parts"]["summary"])
    for i, line in enumerate(book.summary):
        out.item(marked(line), f"summary[{i}]")


def _apps(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    out.heading(2, all_["parts"]["apps"])
    if book.no_rival:
        out.field(w["no_rival"], esc(book.no_rival), "no_rival")
    if not book.apps:
        out.add(w["no_apps"])
    for a in book.apps:
        at = a.id
        out.heading(3, f"{a.id} {esc(a.name)}")
        out.field(w["kind"], all_["app_kinds"][a.kind], at)
        out.field(w["why"], esc(a.why), at)
        out.field(w["platforms"], ids(a.platforms), at)
        for key, url in (("site", a.site), ("store", a.store), ("help", a.help)):
            out.field(w[key], link(url), at)
        if a.in_short:
            out.para(marked(a.in_short, w["in_short"]), f"{at} in_short")
        for key, title in (
            ("menu", w["menu"]),
            ("screens", w["screens"]),
            ("main_path", w["main_path"]),
            ("states", w["app_states"]),
            ("look", w["look"]),
            ("words", w["words_used"]),
            ("limits", w["limits"]),
        ):
            sheets.lines(out, title, getattr(a, key), at, key)
        for key in ("praise", "hate"):
            points = getattr(a, key)
            if points:
                out.label(w[key], at)
                for i, p in enumerate(points):
                    count = f" ({w['reviews_word']}: {p.reviews})" if p.reviews else ""
                    out.item(f"{marked(p)}{count}", f"{at} {key}[{i}]")
        if a.features:
            out.label(w["features_seen"], at)
            for i, f in enumerate(a.features):
                finds = f" [{ids(f.finds)}]" if f.finds else ""
                out.item(f"{esc(f.name)}{finds}", f"{at} features[{i}]")
        r = a.reviews
        if r.read or r.ratings:
            out.para(
                w["review_stats"].format(
                    read=r.read,
                    low=r.low,
                    high=r.high,
                    first=r.first or "?",
                    last=r.last or "?",
                    rating=esc(r.rating) or "?",
                    ratings=r.ratings,
                ),
                f"{at} reviews",
            )
        out.field(w["not_seen"], joined(a.not_seen), f"{at} not_seen")


def _must_haves(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    out.heading(2, all_["parts"]["must_haves"])
    if not book.must_haves:
        out.add(w["no_apps"])
        return
    head = [w["table_feature"], w["table_seen"], w["table_level"], w["table_ours"]]
    head += [w["table_numbers"], w["table_finds"]]
    out.table(
        head,
        (
            (
                [
                    esc(m.feature),
                    f"{len(m.seen_in)} {w['of']} {m.of} ({ids(m.seen_in)})",
                    all_["levels"][m.level],
                    all_["ours"][m.ours],
                    ids(m.numbers),
                    ids(m.finds),
                ],
                f"must_haves[{i}]",
            )
            for i, m in enumerate(book.must_haves)
        ),
    )


def _look(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    look = book.look
    if not (look.frame or look.directions or look.all_do or look.nobody_does):
        return
    out.heading(2, all_["parts"]["look"])
    out.field(w["frame"], esc(look.frame), "look.frame")
    out.para(w["colours_open"] if look.colours_open else w["colours_fixed"], "look.colours_open")
    if look.directions:
        out.para(w["first_direction"].format(first=look.directions[0].id), "look.directions")
    for key in ("all_do", "nobody_does"):
        items = getattr(look, key)
        if items:
            out.label(w[key], "look")
            for i, line in enumerate(items):
                out.item(marked(line), f"look.{key}[{i}]")
    for d in look.directions:
        at = d.id
        out.heading(3, f"{d.id} {w['direction']}: {esc(d.name)}")
        out.para(f"{w['idea']}: {esc(d.idea)}", at)
        out.field(w["fits"], esc(d.fits), at)
        dark = d.dark
        roles = list(b.Palette.model_fields)
        out.table(
            [w["role"], w["light"], w["dark"]],
            (
                (
                    [
                        role.replace("_", " "),
                        esc(getattr(d.light, role)),
                        esc(getattr(dark, role)) if dark else w["no_dark"],
                    ],
                    f"{at} light.{role}",
                )
                for role in roles
            ),
        )
        for i, t in enumerate(d.typefaces):
            scripts = f"; {w['scripts']}: {ids(t.scripts)}" if t.scripts else ""
            why = f": {esc(t.why)}" if t.why else ""
            out.item(
                f"{w['typefaces']}: {esc(t.family)} ({esc(t.use)}{scripts}){why}",
                f"{at} typefaces[{i}]",
            )
        for key in ("shapes", "density", "pictures", "icons"):
            out.field(w[key], esc(getattr(d, key)), at)
        for key, rows in (("parts_list", "components"), ("motion", "motion")):
            out.field(w[key], w["one_by_one"] if getattr(d, rows) else "", f"{at} {rows}")
            for i, text in enumerate(getattr(d, rows)):
                out.item(esc(text), f"{at} {rows}[{i}]", indent=1)
        out.field(w["moment"], esc(d.moment), f"{at} moment")
        out.field(w["borrows"], ids(d.borrows), f"{at} borrows")
        out.field(w["keep_away"], joined(d.keep_away), f"{at} keep_away")


def _content(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    if not book.content:
        return
    out.heading(2, all_["parts"]["content"])
    for c in book.content:
        at = c.id
        out.heading(3, f"{c.id} {esc(c.thing)}")
        out.field(w["about"], ids(c.about), at)
        out.field(w["language"], esc(c.language), at)
        for key, title in (
            ("entries", w["entries"]),
            ("samples", w["samples"]),
            ("longest", w["longest"]),
            ("hard_cases", w["hard_cases"]),
            ("words", w["words_people"]),
        ):
            sheets.lines(out, title, getattr(c, key), at, key)
        if c.figures:
            out.label(w["figures"], at)
            for i, f in enumerate(c.figures):
                span = f"{esc(f.low)} to {esc(f.high)}" if f.high else esc(f.low)
                out.item(
                    f"{esc(f.text)}: {span} {esc(f.unit)} ({f.sources} {w['sources_n']}) {mark_of(f)}",
                    f"{at} figures[{i}]",
                )


def _hints(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    if not book.hints:
        return
    out.heading(2, all_["parts"]["hints"])
    for h in book.hints:
        at = h.id
        out.heading(3, f"{h.id} {esc(h.part)}")
        out.field(w["about"], ids(h.about), at)
        sheets.lines(out, w["offers_line"], h.offers, at, "offers")
        note = f": {esc(h.runs_note)}" if h.runs_note else ""
        out.para(f"{w['runs']}: {all_['runs_in'][h.runs_in]}{note}", f"{at} runs_in")
        sheets.lines(out, w["problems"], h.problems, at, "problems")
        out.gap()
        out.field(w["link"], link(h.link), f"{at} link")
        out.field(w["date_read"], str(h.read) if h.read else "", f"{at} read")


def _offers(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    wrong = [
        (s.number, i, g)
        for s in b.sheets_of(book)
        for i, g in enumerate(s.guesses)
        if g.verdict == "differs"
    ]
    if not (book.offers or wrong or book.contradictions or book.look_ups or book.not_found):
        return
    out.heading(2, all_["parts"]["offers"])
    if book.offers:
        out.label(w["offers"])
        for o in book.offers:
            out.item(
                f"{o.id} {esc(o.name)}: {marked(o.why)}; {w['offered_seen']} {len(o.seen_in)} "
                f"{w['of']} {o.of} ({ids(o.seen_in)}); {w['about']} {ids(o.about)}",
                o.id,
            )
    if wrong:
        out.label(w["wrong_guesses"])
        for number, i, g in wrong:
            out.item(f"{esc(number)}: {esc(g.number)} {esc(g.guess)}", f"{number} guesses[{i}]")
    if book.contradictions:
        out.label(w["contradictions"])
        for i, c in enumerate(book.contradictions):
            about = f" ({ids(c.about)})" if c.about else ""
            out.item(f"{esc(c.topic)}{about}", f"contradictions[{i}]")
            for j, side in enumerate(c.sides):
                when = f", {side.when}" if side.when else ""
                out.item(
                    f"{esc(side.text)} [{esc(side.find)}{when}]",
                    f"contradictions[{i}].sides[{j}]",
                    indent=1,
                )
    if book.look_ups:
        out.label(w["look_ups"])
        for lu in book.look_ups:
            helps = f" ({w['helps']} {ids(lu.helps)})" if lu.helps else ""
            out.item(f"{esc(lu.number)} {esc(lu.question)}{helps}", lu.number)
            for i, line in enumerate(lu.answer):
                out.item(marked(line), f"{lu.number} answer[{i}]", indent=1)
            for i, z in enumerate(lu.not_found):
                out.item(f"{w['not_found']}: {esc(z)}", f"{lu.number} not_found[{i}]", indent=1)
    if book.not_found:
        out.label(w["warnings"])
        for z in book.not_found:
            about = f" ({ids(z.about)})" if z.about else ""
            out.item(
                f"{z.id} {esc(z.question)}{about}; {w['searches_tried']}: {joined(z.searches)}",
                z.id,
            )


def _sources(out: Writer, book: b.Book) -> None:
    all_ = words()
    w = all_["words"]
    if not (book.finds or book.sources):
        return
    out.heading(2, all_["parts"]["sources"])
    pages = {q.id: q for q in book.sources}
    if book.finds:
        out.heading(3, all_["parts"]["finds"])
        for f in book.finds:
            q = pages.get(f.page)
            where = f"{f.page} {link(q.url)}, {w['read']} {q.read}" if q else esc(f.page)
            where += f", {w['gone']}" if q and q.gone else ""
            app = (
                f", {w['app']} {esc(f.app)} {esc(f.app_name)}".rstrip()
                if f.app or f.app_name
                else ""
            )
            out.item(f"{f.id} ({all_['find_kinds'][f.kind]}{app}; {where}): {esc(f.fact)}", f.id)
            out.add(f'  {w["quote"]}: "{esc(f.quote)}"', f.id)
            extra = [
                f"{w['orders']} {ids(f.orders)}" if f.orders else "",
                f"{w['question_id']} {esc(f.question)}" if f.question else "",
                f"{w['language']} {esc(f.language)}" if f.language else "",
                f"{w['against']} {ids(f.against)}" if f.against else "",
                f"{w['note']}: {esc(f.note)}" if f.note else "",
            ]
            if any(extra):
                out.add("  " + "; ".join(x for x in extra if x), f.id)
    if book.sources:
        out.heading(3, all_["parts"]["pages"])
        head = [w["table_page"], w["table_title"], w["table_link"], w["table_kind"], w["table_app"]]
        head += [w["table_dates"], w["table_search"]]
        out.table(
            head,
            (
                (
                    [
                        q.id,
                        f"{esc(q.title)} ({esc(q.site)})",
                        link(q.url) + (f" ({w['gone']})" if q.gone else ""),
                        all_["page_kinds"][q.kind],
                        esc(q.app),
                        f"{q.published or '?'} / {q.read} ({esc(q.language)}, {q.words} {w['words_n']})",
                        f"{esc(q.search)} {esc(q.query)}".strip(),
                    ],
                    q.id,
                )
                for q in book.sources
            ),
        )


__all__ = ["Printed", "mark_of", "print_book"]
