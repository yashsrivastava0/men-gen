"""The look: what all do, what nobody does, three or four complete directions.

The user's style and colours are the frame. Code puts the user's own colour codes into every light palette, works out each
contrast, moves a text colour that cannot be read to the nearest shade that can, and drops a direction that cannot be saved.
Parts of two directions are never mixed.
"""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import line_problems, refused_in
from mde_research_agent.book.check_parts import TEXT_PAIRS
from mde_research_agent.book.context import BookContext, Evidence, short_line
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import say, writing
from mde_research_agent.book.sheet_input import about_app, find_row, fit, look_text
from mde_research_agent.book.sheet_text import app_text
from mde_research_agent.calls.book.look import (
    SPEC,
    DirectionRec,
    FaceRec,
    FaceRow,
    LayoutLook,
    LookIn,
    LookOut,
    PaletteRec,
)
from mde_research_agent.catalog import load_catalog
from mde_research_agent.core.contrast import (
    TEXT_LEAST,
    clean_colour,
    contrast,
    nearest_passing,
    ratio_text,
)
from mde_research_agent.domain.book import (
    Contrast,
    Find,
    LayoutReference,
    Line,
    LookDirection,
    LookSheet,
    Palette,
    Typeface,
)
from mde_research_agent.domain.book_work import LOOK_ORDER

ROLES = tuple(Palette.model_fields)
SAID = (
    "name",
    "text",
    "shapes",
    "density",
    "pictures",
    "icons",
    "components",
    "motion",
    "moment",
    "keeps",
)
SPARE_SCRIPT = "Latin"
"""Numbers, addresses and code words are written in it in every app."""


def scripts_of(ctx: BookContext) -> list[str]:
    """The scripts the letters need, by the languages of the app. A language we do not know is said, not guessed."""
    known = load_catalog().languages
    out = [SPARE_SCRIPT]
    for code in ctx.work.app.languages:
        info = known.get(code) or known.get(code.partition("-")[0])
        if info is None:
            ctx.notes.append(say("unknown_script", language=code))
        elif info.script not in out:
            out.append(info.script)
    return out


def _fixed(ctx: BookContext) -> dict[str, str]:
    """The colours the user decided: they stand in every light palette, unless the user left the colours to us."""
    look = ctx.work.app.look
    if look.colours_free:
        return {}
    return {r: code for r in ROLES if (code := clean_colour(look.palette.get(r, "")))}


def _look_finds(ev: Evidence) -> list[Find]:
    rows = {f.id: f for f in ev.finds_for(LOOK_ORDER)}
    rows.update({n.find.id: n.find for n in ev.finds if n.find.kind == "look"})
    return list(rows.values())


def _about_look(y: LayoutReference) -> str:
    colours = "; ".join(f"{c.role} = {c.colour}" for c in y.colours)
    return " | ".join(p for p in (y.screen, colours, y.letters, y.density) if p)


async def write_look(ctx: BookContext, ev: Evidence) -> LookSheet:
    """Inside the frame the user chose; contrasts are worked out by code (at least 4.5 to 1 for text)."""
    w = writing()
    scripts = scripts_of(ctx)
    faces = {name: has for name, has in w.typefaces.items() if set(scripts) <= set(has)}
    fixed = _fixed(ctx)
    frame = ctx.work.app.look
    rows = [find_row(ev, f) for f in _look_finds(ev)]
    layouts = [y for y in ev.layouts if y.mark != "basic" and (y.colours or y.letters or y.density)]
    result = await ctx.ask.ask(
        SPEC,
        LookIn(
            about=about_app(ctx),
            frame=look_text(frame),
            fixed=fixed,
            dark=not frame.dark_refused,
            most=w.most_directions,
            least=w.least_directions,
            scripts=scripts,
            screens=[short_line(o) for o in ctx.work.of("screen") if o.main],
            finds=fit(rows, ("look", "praise", "problem"), w.sheet_chars // 2),
            apps=[line for a in ev.apps for line in app_text(a, ("look",))],
            layouts=[
                LayoutLook(id=y.id, app=ev.app_name(y.app), text=_about_look(y))
                for y in layouts[: w.layouts_for_look]
            ],
            faces=[FaceRow(family=name, scripts=has) for name, has in faces.items()],
        ),
        orders=[LOOK_ORDER],
        takes=f"{len(rows)} finds, {len(layouts)} layouts",
    )
    return _sheet(ctx, Known.of_evidence(ctx, ev), result.output, fixed, faces)


def _sheet(
    ctx: BookContext,
    known: Known,
    out: LookOut,
    fixed: dict[str, str],
    faces: dict[str, list[str]],
) -> LookSheet:
    lines: dict[str, list[Line]] = {"all_do": [], "nobody_does": []}
    for r in out.lines:
        line = Line(text=r.text.strip(), mark=r.mark, rests_on=ids(r.rests_on))
        wrong = line_problems(known, f"look.{r.part}", line)
        if line.text and not wrong:
            lines[r.part].append(line)
        else:
            _left_out(ctx, r.text, wrong[0].note if wrong else "no words")
    directions: list[LookDirection] = []
    for rec in out.directions[: writing().most_directions]:
        made = _direction(ctx, known, rec, out, fixed, faces)
        if made is not None:
            directions.append(made)
    if not directions:
        ctx.notes.append(say("no_look"))
    elif len(directions) < writing().least_directions:
        ctx.notes.append(say("few_directions", n=len(directions)))
    return LookSheet(
        all_do=lines["all_do"], nobody_does=lines["nobody_does"], directions=directions
    )


def _left_out(ctx: BookContext, what: str, why: str) -> None:
    ctx.trace.note("left out of the look", f"{what[:80]}: {why}", orders=[LOOK_ORDER])


def _direction(
    ctx: BookContext,
    known: Known,
    rec: DirectionRec,
    out: LookOut,
    fixed: dict[str, str],
    faces: dict[str, list[str]],
) -> LookDirection | None:
    """One whole direction, or nothing: a hole is never filled from another one."""
    letter = rec.direction.strip().casefold()
    mine = [p for p in out.palettes if p.direction.strip().casefold() == letter]
    light = _palette(ctx, rec, [p for p in mine if p.theme == "light"], fixed)
    typefaces = _typefaces(
        ctx, [f for f in out.typefaces if f.direction.strip().casefold() == letter], faces
    )
    words = {name: getattr(rec, name) for name in SAID}
    if refused := refused_in(known, "\n".join(words.values())):
        _left_out(ctx, rec.name, f"it proposes what the user refused: {refused}")
        return None
    if light is None or not typefaces:
        _left_out(
            ctx, rec.name, "no light palette that can be read" if typefaces else "no typeface"
        )
        return None
    dark = None
    if not ctx.work.app.look.dark_refused:
        dark = _palette(ctx, rec, [p for p in mine if p.theme == "dark"], {})
        if dark is None:
            _left_out(ctx, rec.name, "it has no dark palette that can be read")
    return LookDirection(
        id=ctx.numbers.new("D"),
        mark="advice",
        rests_on=ids(rec.rests_on) or [LOOK_ORDER],  # every direction rests on the user's frame
        light=light,
        dark=dark,
        typefaces=typefaces,
        contrasts=[*contrasts(light, "light"), *(contrasts(dark, "dark") if dark else [])],
        **words,
    )


def _palette(
    ctx: BookContext, rec: DirectionRec, given: Sequence[PaletteRec], fixed: dict[str, str]
) -> Palette | None:
    if not given:
        return None
    roles = {r: clean_colour(getattr(given[0], r)) for r in ROLES} | fixed
    if not all(roles.values()):
        return None
    return readable(ctx, rec.name, roles)


def readable(ctx: BookContext, name: str, roles: dict[str, str]) -> Palette | None:
    """The palette with every text colour moved, as little as possible, until it can be read on all it stands on."""
    grounds: dict[str, list[str]] = {}
    for front, back in TEXT_PAIRS:
        grounds.setdefault(front, []).append(roles[back])
    moved = dict(roles)
    for front, backs in grounds.items():
        shade = nearest_passing(roles[front], backs)
        if shade is None:
            return None
        if shade != roles[front]:
            ctx.trace.note(
                "colour moved", f"{name}: {front} {roles[front]} to {shade}", orders=[LOOK_ORDER]
            )
        moved[front] = shade
    return Palette(**moved)


def contrasts(palette: Palette, theme: str) -> list[Contrast]:
    out = []
    for front, back in TEXT_PAIRS:
        ratio = contrast(getattr(palette, front), getattr(palette, back))
        pair = f"{front.replace('_', ' ')} on {back}, {theme}"
        out.append(Contrast(pair=pair, ratio=ratio_text(ratio), ok=ratio >= TEXT_LEAST))
    return out


def _typefaces(
    ctx: BookContext, given: Sequence[FaceRec], faces: dict[str, list[str]]
) -> list[Typeface]:
    """Only typefaces of our own checked list; licence and scripts come from there."""
    names = {name.casefold(): name for name in faces}
    out: list[Typeface] = []
    for f in given:
        name = names.get(f.family.strip().casefold())
        if name is None:
            _left_out(ctx, f.family, "it is not in the list of typefaces that have every script")
            continue
        out.append(Typeface(family=name, use=f.use, licence=writing().licence, scripts=faces[name]))
    return out
