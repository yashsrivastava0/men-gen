"""The look directions; the summary and the offers stand in ``book/summary.py``.

The model proposes, code judges: contrast, typefaces, the colours the user chose, a dark look the user refused. What is
wrong goes back once with the problems named. What is still wrong then is not hidden: the final check (``book/checks.py``)
names it, mends a text colour or takes the direction out, and says so in the gaps of the book.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import lru_cache

from mde_research_agent.book import colour
from mde_research_agent.book.answers import Shown, clean, cleaned
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.places import scripts_for
from mde_research_agent.book.sheet_text import cut, layout_text
from mde_research_agent.book.steering import load
from mde_research_agent.book.summary import write_summary
from mde_research_agent.book.writing import (
    cast_line,
    choose_finds,
    find_in,
    language_names,
    layout_in,
    most,
    text_of,
    words,
)
from mde_research_agent.calls.book import look as call
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import Direction, Find, LookPart, Palette, Typeface
from mde_research_agent.domain.book_run import BookState, Order
from mde_research_agent.intake.pack import Pack
from mde_research_agent.intake.pack_cards import app_card, look_card, screens_card

__all__ = ["dark_refused", "typeface", "write_look", "write_summary"]
KINDS = ("sans", "serif", "display", "mono", "handwriting")


# ------------------------------------------------------------------------------------------------------ the frame
@dataclass(frozen=True)
class Frame:
    """What the user decided. ``palette`` holds their colours by role."""

    text: str
    colours_open: bool
    dark_refused: bool
    palette: dict[str, str]
    scripts: tuple[str, ...]


def dark_refused(pack: Pack) -> bool:
    """The user said no to a dark look: in what the look stays away from, in their own words about it, or by refusing it."""
    data, lk = words()["dark"], pack.look
    if any(names_refused(r, data["names"]) for r in pack.refused()):
        return True
    said = [
        x.text for x in lk.avoid
    ] + [lk.style.own_words, lk.style.label, lk.colours.own_words, lk.colours.label]  # fmt: skip
    said += [
        f"no {x.text}" for x in lk.avoid
    ]  # "Dark ground" under "stay away from" means no dark ground
    for text in said:
        for pattern in data["refused"]:
            m = re.search(pattern, text, re.IGNORECASE)
            if m and not re.match(data["but_a_colour"], text[m.end() :], re.IGNORECASE):
                return True
    return False


@lru_cache(maxsize=64)
def _scripts(languages: tuple[str, ...]) -> tuple[str, ...]:
    return scripts_for(languages) or ("Latin",)


def scripts_of(ctx: BookContext) -> tuple[str, ...]:
    """The scripts of the languages of this app."""
    return _scripts(tuple(ctx.languages))


def frame_of(ctx: BookContext) -> Frame:
    pack, lk = ctx.pack, ctx.pack.look
    decided = bool(lk.colours) and lk.colours.mark == "said"
    return Frame(
        text=look_card(pack) or text_of("frame_free"),
        colours_open=not decided,
        dark_refused=dark_refused(pack),
        palette=dict(lk.palette) if decided else {},
        scripts=scripts_of(ctx),
    )


def typeface(family: str, scripts: Iterable[str]) -> tuple[str, tuple[str, ...]] | None:
    """The name as the list spells it and its scripts; None when it is not in the list or lacks one of these scripts."""
    faces = load("typefaces")["typefaces"]
    name = next((n for n in faces if n.casefold() == family.strip().casefold()), None)
    if name is None:
        return None
    can = tuple(str(x) for x in faces[name][1:])
    return (name, can) if set(scripts) <= set(can) else None


def allowed_faces(scripts: Iterable[str]) -> list[call.FaceIn]:
    faces, need = load("typefaces")["typefaces"], set(scripts)
    fit = {n: str(v[0]) for n, v in faces.items() if need <= {str(x) for x in v[1:]}}
    kinds = [*KINDS, *sorted(set(fit.values()) - set(KINDS))]
    groups = [(k, [n for n, kind in fit.items() if kind == k]) for k in kinds]
    return [call.FaceIn(kind=k, names=names) for k, names in groups if names]


# ------------------------------------------------------------------------------------------------------- the call
def _input(ctx: BookContext, state: BookState, frame: Frame, finds: list[Find]) -> call.LookIn:
    screens = {o.id for o in state.orders if o.main}
    ys = sorted(state.layouts, key=lambda y: (y.mark != "seen", not screens & set(y.helps)))
    return call.LookIn(
        app=app_card(ctx.pack),
        look=frame.text,
        screens=screens_card(
            ctx.pack, [s.id for s in ctx.pack.screens if s.id in screens][: most("screens_look")]
        ),
        palette=frame.palette,
        colours_open=frame.colours_open,
        dark_refused=frame.dark_refused,
        languages=language_names(ctx.languages),
        typefaces=allowed_faces(frame.scripts),
        cast=[cast_line(a) for a in state.cast],
        finds=[find_in(ctx, state, f) for f in finds],
        layouts=[
            layout_in(y).model_copy(update={"body": cut(layout_text(y), 1500)})
            for y in ys[: most("layouts_look")]
        ],
    )


def _finds(ctx: BookContext, state: BookState) -> list[Find]:
    """Finds made for the look, and everything found about design."""
    view = state.model_copy(
        update={
            "finds": [
                f.model_copy(update={"orders": ["look"]})
                for f in state.finds
                if f.kind == "design" or "look" in f.orders
            ]
        }
    )
    order = state.order("look") or Order(id="look", kind="look", name="The look of the app")
    known = {f.id: f for f in state.finds}
    return [known[f.id] for f, _ in choose_finds(ctx, view, order, ctx.limits.finds_per_sheet)]


async def write_look(ctx: BookContext, state: BookState) -> LookPart:
    """Three to four complete directions inside the user's style and colours."""
    frame, finds = frame_of(ctx), _finds(ctx, state)
    inp = _input(ctx, state, frame, finds)
    ids = {y.id for y in inp.layouts}
    shown = Shown(
        finds={f.id: f for f in finds},
        layouts={y.id: y for y in state.layouts if y.id in ids},
        apps={a.id: a.name for a in state.cast},
        numbers=frozenset(ctx.pack.index()),
    )
    res = await ctx.call(call.SPEC, inp, orders=["look"], note="the look")
    out, bad = res.output, problems(res.output, frame, ctx.pack.refused())
    if bad and not res.used_fallback:
        asked = call.LookIn.model_validate(
            {**inp.model_dump(), "before": out.model_dump_json(indent=1), "problems": bad}
        )
        again = await ctx.call(call.SPEC, asked, orders=["look"], note="repair")
        if not again.used_fallback and len(problems(again.output, frame, ctx.pack.refused())) <= len(bad):  # fmt: skip
            out = again.output
    return LookPart(
        frame=clean(out.frame) or cut(" ".join(frame.text.splitlines()), most("line_chars")),
        colours_open=frame.colours_open,
        all_do=shown.lines(out.all_do),
        nobody_does=shown.lines(out.nobody_does),
        directions=[
            _direction(f"D{i:02d}", d, frame, shown)
            for i, d in enumerate(out.directions[: most("directions")], 1)
        ],
    )


def _palette(p: call.PaletteOut) -> Palette:
    return Palette(**{k: str(v).strip().upper() for k, v in p.model_dump().items()})


def _direction(number: str, d: call.DirectionOut, frame: Frame, shown: Shown) -> Direction:
    faces = []
    for t in d.typefaces:
        known = typeface(t.family, frame.scripts)
        # a name that is not in the list stays as it is, without scripts: the final check names it and takes it out
        family, can = known or (clean(t.family, 60), ())
        scripts = [s for s in frame.scripts if s in can]
        faces.append(Typeface(family=family, use=clean(t.use), scripts=scripts, why=clean(t.why)))
    texts = {
        k: clean(getattr(d, k), 900)
        for k in ("name", "idea", "fits", "shapes", "density", "pictures", "icons", "moment")
    }
    return Direction(
        id=number,
        light=_palette(d.light),
        dark=_palette(d.dark) if d.dark and not frame.dark_refused else None,
        typefaces=faces,
        components=cleaned(d.components),
        motion=cleaned(d.motion),
        borrows=[x for x in dict.fromkeys(d.borrows) if x in shown.finds or x in shown.layouts],
        keep_away=cleaned(d.keep_away),
        **texts,
    )


# ------------------------------------------------------------------------------------------------------- the judge
def palette_problems(p: Palette) -> list[str]:
    if wrong := colour.broken(p):
        return [f"{', '.join(wrong)}: no colour of the form #RRGGBB"]
    return [
        f"{t} {getattr(p, t)} on {g} {getattr(p, g)} has a contrast of only {c}, at least {colour.MIN_CONTRAST} is needed"
        for t, g, c in colour.unreadable(p)
    ]


def problems(out: call.LookOut, frame: Frame, refused: Sequence[str] = ()) -> list[str]:
    """Everything code can judge about an answer, in words the second try can use."""
    bad: list[str] = []
    least = load("checks")["least_directions"]
    if len(out.directions) < least:
        bad.append(f"only {len(out.directions)} directions, at least {least} are needed")
    seen: dict[tuple[str, ...], str] = {}
    limit = float(words()["colour_frame_degrees"])
    for d in out.directions:
        light = _palette(d.light)
        bad += [f"{d.name}, light: {x}" for x in palette_problems(light)]
        if d.dark is not None and not frame.dark_refused:
            bad += [f"{d.name}, dark: {x}" for x in palette_problems(_palette(d.dark))]
        elif d.dark is None and not frame.dark_refused:
            bad.append(f"{d.name}: the dark palette is missing")
        if not d.typefaces:
            bad.append(f"{d.name}: no typeface")
        for t in d.typefaces:
            if typeface(t.family, frame.scripts) is None:
                bad.append(f"{d.name}: the typeface {t.family} is not in the list")
        chosen = [frame.palette[r] for r in ("main", "second", "ground") if r in frame.palette]
        if chosen and colour.is_hex(light.main):
            apart = colour.hue_apart(light.main, chosen)
            if apart is not None and apart > limit:
                bad.append(f"{d.name}: the main colour {light.main} leaves the user's colours {', '.join(chosen)}")  # fmt: skip
        for part in [d.name, d.idea, d.pictures, d.moment, *d.components, *d.motion]:
            named = [r for r in refused if names_refused(part, [r])]
            if named:
                bad.append(f'{d.name}: names what the user refused ({", ".join(named)}): "{cut(part, 160)}"')  # fmt: skip
        for empty in ("idea", "shapes", "density", "pictures", "icons", "moment"):
            if not getattr(d, empty).strip():
                bad.append(f"{d.name}: {empty} is empty")
        key = (d.idea.strip().casefold(),)
        same = (light.main, light.ground, *sorted(t.family for t in d.typefaces), d.density)
        for k in (key, same):
            if k in seen:
                bad.append(f"{d.name} and {seen[k]} are the same direction")
            seen.setdefault(k, d.name)
    return bad
