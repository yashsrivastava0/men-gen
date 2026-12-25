"""The other parts of the book: apps, the must-have table, the look, content, build hints, offers, finds and sources."""

from __future__ import annotations

from collections.abc import Mapping

from mde_research_agent.book.print_md import (
    block,
    esc,
    ids,
    link,
    mark,
    numbered,
    plain_block,
    single,
    table,
)
from mde_research_agent.book.print_sheets import heading, tail
from mde_research_agent.domain.book import (
    Answer,
    AppProfile,
    BuildHint,
    ContentSheet,
    FigureCheck,
    LookDirection,
    LookSheet,
    MustHaveRow,
    NotFound,
    Offer,
    Palette,
    ResearchBook,
)

LEVELS = {"must": "Must have", "common": "Common", "special": "Special"}
OURS = {"there": "there", "later": "later", "refused": "refused", "missing": "missing"}
RUNS_IN = {
    "expo_go": "runs in Expo Go",
    "development_build": "needs a development build",
    "not_stated": "whether it runs in Expo Go is not stated",
}
CONTENT_KINDS = {
    "usual": "usual value",
    "list": "list",
    "longest": "longest",
    "hard_case": "hard case",
}
VERDICTS = {"fits": "fits", "differs": "differs", "mixed": "mixed", "not_found": "not found"}


def app(a: AppProfile) -> list[str]:
    facts = [
        ("Kind", a.kind),
        ("Why chosen", a.why),
        ("Category", a.category),
        ("Rating", a.rating),
    ]
    out = [f"### {esc(a.id)} {esc(a.name)}", ""]
    out += [f"**{k}:** {esc(v)}  " for k, v in facts if v]
    links = [
        link(u, label) for u, label in ((a.store_url, "store page"), (a.help_url, "help")) if u
    ]
    if links:
        out.append(f"**Links:** {', '.join(links)}  ")
    if a.reviews_read:
        out.append(
            f"**Reviews:** {a.reviews_read} read, from {esc(a.reviews_from)} to {esc(a.reviews_to)}  "
        )
    if a.sources:
        out.append(f"**Pages:** {ids(a.sources)}  ")
    out.append("")
    for title, key, lines in (
        ("Main menu", "main_menu", a.main_menu),
        ("Main screens", "main_screens", a.main_screens),
        ("Main path, step by step", "main_path", a.main_path),
        ("Look", "look", a.look),
        ("Words it uses", "words", a.words),
        ("Limits and figures", "limits", a.limits),
        ("Features seen", "features", a.features),
    ):
        out += plain_block(title, key, lines)
    for title, key, rows in (
        ("People praise", "praised", a.praised),
        ("People hate", "hated", a.hated),
    ):
        body = [f"{esc(x.text)} ({x.count} of {x.of} reviews) {mark(x)}" for x in rows]
        out += block(title, key, numbered(body))
    return out


def must_have(rows: list[MustHaveRow]) -> list[str]:
    head = ["Feature", "Level", "Seen in", "Perhaps in", "Not seen in", "In our app", "Finds"]
    body = [
        [
            esc(r.feature),
            LEVELS[r.level],
            f"{len(r.seen_in)} of {r.of} ({ids(r.seen_in)})",
            f"{ids(r.maybe_in)}: {ids(r.maybe_finds)}" if r.maybe_in else "-",
            ids(r.not_seen_in) or "-",
            OURS[r.ours] + (f" ({ids(r.ours_ids)})" if r.ours_ids else ""),
            ids(r.finds) or "-",
        ]
        for r in rows
    ]
    says = [
        '"Not seen" never means "not there".',
        '"Perhaps": a fact on the same number of our package speaks of this app; read it before you count the app out.',
    ]
    return [*says, "", *table(head, body)]


def _palette(light: Palette, dark: Palette | None) -> list[str]:
    roles = list(Palette.model_fields)
    head = ["Role", "Light"] + (["Dark"] if dark else [])
    rows = [
        [role.replace("_", " "), esc(getattr(light, role))]
        + ([esc(getattr(dark, role))] if dark else [])
        for role in roles
    ]
    return table(head, rows)


def direction(d: LookDirection) -> list[str]:
    out = [f"### {esc(d.id)} {esc(d.name)}", "", f"{esc(d.text)} {mark(d)}", ""]
    out += _palette(d.light, d.dark)
    faces = []
    for t in d.typefaces:
        extra = ", ".join(esc(x) for x in (t.licence, ", ".join(t.scripts)) if x)
        faces.append(f"- {esc(t.family)}: {esc(t.use)}" + (f" ({extra})" if extra else ""))
    out += block("Typefaces", "", faces)
    for name, value in (
        ("Shapes", d.shapes),
        ("Density", d.density),
        ("Pictures", d.pictures),
        ("Icons", d.icons),
        ("Components", d.components),
        ("Motion", d.motion),
        ("The one thing to remember", d.moment),
        ("How it keeps to the user's choice", d.keeps),
    ):
        out += [f"**{name}:** {esc(value)}  "] if value else []
    out.append("")
    body = [
        f"- {esc(c.pair)}: {esc(c.ratio)} to 1, {'ok' if c.ok else 'too low'}" for c in d.contrasts
    ]
    out += block("Contrast", "", body)
    return out


def look(sheet: LookSheet) -> list[str]:
    out: list[str] = []
    for title, key, lines in (
        ("What all do", "look.all_do", sheet.all_do),
        ("What nobody does", "look.nobody_does", sheet.nobody_does),
    ):
        out += plain_block(title, key, lines)
    if sheet.directions:
        out += ["Each direction is complete. Never mix parts of two.", ""]
    for d in sheet.directions:
        out += direction(d)
    return out


def content(s: ContentSheet) -> list[str]:
    values = []
    for v in s.values:
        lead = f"{esc(v.field)}, {CONTENT_KINDS[v.kind]}" + (
            f" ({esc(v.language)})" if v.language else ""
        )
        values.append(f"**{lead}:** {esc(v.text)} {mark(v)}")
    figures = []
    for f in s.figures:
        span = ", ".join(f"{k} {esc(v)}" for k, v in (("lowest", f.low), ("highest", f.high)) if v)
        figures.append(
            f"**{esc(f.what)}:** {esc(f.text)}" + (f" ({span})" if span else "") + f" {mark(f)}"
        )
    words = []
    for w in s.words:
        more = ", ".join(esc(x) for x in (w.language, w.meaning) if x)
        words.append(
            f"**{esc(w.word)}**" + (f" ({more})" if more else "") + f": {esc(w.text)} {mark(w)}"
        )
    return [
        *heading(s, f"about {esc(s.thing)}"),
        *block("Values", "values", numbered(values)),
        *block("Figures", "figures", numbered(figures)),
        *block("Words people use", "words", numbered(words)),
        *tail(s),
    ]


def build_hint(s: BuildHint) -> list[str]:
    facts = [RUNS_IN[s.runs_in]]
    facts += [f"official page {esc(s.official)}"] if s.official else []
    facts += [f"read on {esc(s.read_on)}"] if s.read_on else []
    facts += [f"helps {ids(s.helps)}"] if s.helps else []
    return [
        *heading(s),
        "A hint, not a fixed version: " + "; ".join(facts) + ".",
        "",
        *plain_block("What is offered", "offers", s.offers),
        *plain_block("Known problems and ways out", "problems", s.problems),
        *plain_block("Advice", "advice", s.advice),
        *tail(s),
    ]


def offers(rows: list[Offer]) -> list[str]:
    if not rows:
        return []
    out = ["### Offers, guesses that look wrong, contradictions", ""]
    for o in rows:
        about = f" (about {ids(o.about)})" if o.about else ""
        out += [f"- **{esc(o.id)} {esc(o.title)}** ({o.kind}){about}: {esc(o.text)} {mark(o)}"]
    return [*out, ""]


def figure_checks(rows: list[FigureCheck]) -> list[str]:
    if not rows:
        return []
    out = ["### Guessed figures against what was found", ""]
    for s in rows:
        out += [
            f"#### {esc(s.id)} {esc(s.name)}: {VERDICTS[s.verdict]}",
            "",
            f"Ours: {esc(s.ours)}",
            "",
        ]
        out += plain_block("Found", "lines", s.lines)
        out += tail(s)
    return out


def answers(rows: list[Answer]) -> list[str]:
    if not rows:
        return []
    out = ["### Answers to the look-ups", ""]
    for s in rows:
        out += [f"#### {esc(s.id)} {esc(s.name)}", "", f"Question: {esc(s.question)}", ""]
        out += single("In short", "in_short", s.in_short)
        out += plain_block("Lines", "lines", s.lines)
        out += [f"Helps {ids(s.helps)}.", ""] if s.helps else []
        out += tail(s)
    return out


def not_found(rows: list[NotFound]) -> list[str]:
    if not rows:
        return []
    out = ["### Not found", ""]
    for z in rows:
        tried = f" Searches tried: {'; '.join(esc(t) for t in z.tried)}." if z.tried else ""
        out.append(f"- **{esc(z.id)}** ({ids(z.about)}): {esc(z.what)}{tried}")
    return [*out, ""]


def finds(book: ResearchBook, names: Mapping[str, str]) -> list[str]:
    if not book.finds:
        return []
    sources = {s.id: s for s in book.sources}
    head = ["No.", "Fact", "Quote", "App", "Page", "Date"]
    rows = []
    for f in book.finds:
        src = sources.get(f.source)
        rows.append(
            [
                esc(f.id),
                esc(f.fact),
                f'"{esc(f.quote)}"',
                esc(names.get(f.app, f.app)) or "-",
                link(src.url, f.source) if src else esc(f.source),
                esc(f.published or f.read_on) or "-",
            ]
        )
    return table(head, rows)


def sources(book: ResearchBook, names: Mapping[str, str]) -> list[str]:
    out = []
    for s in book.sources:
        bits = [s.kind]
        bits += [esc(names.get(s.app, s.app))] if s.app else []
        bits += [f"read {esc(s.read_on)}"] if s.read_on else []
        bits += [f"published {esc(s.published)}"] if s.published else []
        out.append(f"- {esc(s.id)} {link(s.url, s.title or s.url)} ({', '.join(bits)})")
    return [*out, ""] if out else []
