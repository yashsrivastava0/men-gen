"""Writing the free half: the layouts of a wave, the names of missing components, and the judge who sends back what fits
any app or does not fit this one."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence

from mde_spec_agent.lanes.book import screen_given, screen_write
from mde_spec_agent.lanes.book.character.text import character_text
from mde_spec_agent.lanes.book.judging import Candidate, Verdict, judge
from mde_spec_agent.lanes.book.screen_keep import find, put
from mde_spec_agent.lanes.book.screen_layout_build import OF_COURSE, build_looks, one_recommended
from mde_spec_agent.lanes.book.screen_layouts.schema import ScreenLayoutsIn, ScreenLayoutsOut
from mde_spec_agent.lanes.book.screen_layouts.spec import CALL as LAYOUTS
from mde_spec_agent.lanes.book.screen_names import ask_names, put_names
from mde_spec_agent.lanes.book.screen_write import AGAIN, FIRST, Orders, Questions, Writer
from mde_spec_agent.lanes.book.sorting import chunks
from mde_spec_core.book.checks_screens import touch_height
from mde_spec_core.book.screens import Layout, Placed, ScreenLooks, ScreenWorks, Touch

CHECKS = (10, 11)  # a place for everything; different in structure
LEAST = 2  # layouts a screen always keeps


def _given(w: Writer, screens: list[str], questions: Questions) -> ScreenLayoutsIn:
    run, book, g = w.run, w.book, screen_given
    rows = screen_write.numbered(screens, questions)
    size = run.limits.looks
    counts = [size.layouts_main if book.brief(s).main else size.layouts_ordinary for s in screens]
    sheets = [book.work(s) for s in screens]
    looks = [x for s in screens if (x := find(book.screen_looks, s))]
    many = [f"{s}: {n} layouts" for s, n in zip(screens, counts, strict=True)]
    if rows:  # one that went stays away: nobody has to write it again
        many = [f"{x.id}: {len(x.layouts)} layouts stand, all of them below" for x in looks]
    length, most = screen_write.room(run, screens, "layouts", looks if rows else ())
    return ScreenLayoutsIn(
        order="\n".join(
            x
            for x in (
                g.order_text(book, screens),
                *many,
                length,
                g.places_text(book, screens, back=True),
            )
            if x
        ),
        most=most,
        screens=screens,
        counts=counts,
        pieces=["\n".join(g.pieces(x)) for x in sheets],
        moments="\n\n".join(
            x for x in (g.on_every_screen(book), *(g.moments_text(y) for y in sheets)) if x
        ),
        content=g.content_text(run, screens),
        forms=g.forms_text(book, screens),
        character=character_text(book.character, wishes=True),
        looks=g.looks_text(book),
        patterns=g.patterns_text(book),
        components="\n".join(g.components_list(book)),
        roles=g.roles_text(book),
        touch=touch_height(book, run.limits),
        research=g.layouts_text(run, screens),
        standing="\n\n".join(g.looks_sheet(x) for x in looks) if rows else "",
        questions=screen_write.asked_text(rows),
        asked=[q for q, _, _ in rows],
    )


async def layouts(w: Writer, orders: Orders, *, round: int, wave: str, questions: Questions | None = None) -> None:  # fmt: skip
    """The free half of screens whose sheet stands. With ``questions`` only what is asked about changes."""
    asked = questions or {}
    orders = orders if asked else w.keep.without_kept(orders)
    pairs = await w.ask(LAYOUTS, orders, lambda b: _given(w, b, asked), round)
    todo = [(w.keep.rest(got, batch), got) for batch, got in pairs]
    if (
        asked
    ):  # a failed second writing changes nothing: the layouts that stand are better than stand-ins
        todo = [(mine, got) for mine, got in todo if not got.flagged]
    rows = [(n, r) for n, (mine, got) in enumerate(todo) for r in got.output.needs_names if r.screen in mine]  # fmt: skip
    names = await ask_names(w.run, [(r.screen, "component", r.needs, r.why, r.placeholder) for _, r in rows], wave=wave)  # fmt: skip
    for n, (mine, got) in enumerate(todo):
        made: list[str] = []
        for s in mine:
            own = {r.placeholder: name for (k, r), name in zip(rows, names, strict=True) if k == n and r.screen == s}  # fmt: skip
            out: ScreenLayoutsOut = put_names(got.output, own)
            before = find(w.book.screen_looks, s)
            after = build_looks(w.run, s, out, before if asked else None)
            put(w.book.screen_looks, after)
            made += _changed(before, after)
        if made:
            w.run.made(got, made)


def _changed(before: ScreenLooks | None, after: ScreenLooks) -> list[str]:
    old = {x.id: x for x in (*before.layouts, *before.touches)} if before else {}
    return [x.id for x in (*after.layouts, *after.touches) if old.get(x.id) != x]


# ------------------------------------------------------------------------------------------------------------ the judge
def _head(w: Writer, screen: str) -> str:
    """What holds for every layout of a screen: what the person came for, the fixed words of its buttons and what keeps
    them safe, how many there are of what it shows, and what the parts named in the layouts are. No layout is to blame for
    any of it."""
    book = w.book
    b, looks, works = book.brief(screen), book.looks_of(screen), book.work(screen)
    out = [f"{screen} “{b.name}”. The person came for: {looks.came_for or works.job}"]
    out += [f"Fixed for all of them: “{a.label}”" + (f", safe because: {_labels(works, a.danger)}" if a.danger else "") for a in works.actions if a.label]  # fmt: skip
    out += [f"How many: {t.name}, {t.how_many}" for t in book.things if screen in t.screens and t.how_many]  # fmt: skip
    used = {p.component for x in looks.layouts for z in x.zones for p in z.parts}
    out += [f"The part {c.name}: {c.job}" for c in book.components if c.name in used and c.job]
    look = next((x for x in book.looks if x.recommended), None)
    fonts = look.fonts[0].uses if look and look.fonts else []
    out += (
        ["Letters in points: " + ", ".join(f"{u.role} {u.points}" for u in fonts)] if fonts else []
    )
    return "\n".join(out)


def _labels(works: ScreenWorks, text: str) -> str:
    """A sheet points at its own rows with their keys ("as take_back"); the judge does not have the sheet."""
    words = {a.id.rpartition(".")[2]: f"“{a.label}”" for a in works.actions if a.label}
    return re.sub(r"[a-z]+(?:_[a-z0-9]+)+", lambda m: words.get(m[0], m[0].replace("_", " ")), text)


def _placed(p: Placed) -> str:
    """One piece as the judge reads it: what, where, its words and how large they are."""
    large = f" in {p.text_role}" if p.text_role in ("display", "title", "heading", "number") else ""
    words = p.content if p.content[:1] in '“"„«' else f"“{p.content}”"
    out = f"{p.component} {p.place}".strip() + (f" {words}{large}" if p.content else "")
    out += f" (only when {p.only_when})" if p.only_when else ""
    return out + (f" (touch: {p.touch})" if p.touch else "")


def _layout_words(x: Layout) -> str:
    """What the judge sees of a layout: the idea, the structure, what stands where."""
    out = [f"{x.name}: {x.idea}"]
    out.append(f"Leads: {x.leads}. Grouped: {x.grouping}. Main action: {x.action_place}. Open or folded: {x.open_or_folded}.")  # fmt: skip
    for z in x.zones:
        shown = "; ".join(map(_placed, z.parts))
        where = "below the first view" if z.below else f"{z.from_percent} to {z.to_percent}%"
        out.append(f"{where} {z.name}{' (stays)' if z.stays else ''}: {shown}")
    out += [f"Moves: {m.what} ({m.why})" for m in x.moves]
    out += [f"Opens: {x.opens}"] if x.opens else []
    out += [f"Only a phone: {x.only_a_phone}"] if x.only_a_phone else []
    out += [f"One remembers: {x.remembered_for}"] if x.remembered_for else []
    return "\n".join(out)


def _by_name(text: str, layouts: Sequence[Layout]) -> str:
    """The judge sees the layouts in an order and with letters of its own, so "as in A" would point to another one."""
    names = {x.id.rsplit(".", 1)[-1]: x.name for x in layouts}
    beside = re.compile(rf"\b(in|than|as|to|with|like|at|then) ([{''.join(names)}])\b(?=\s*(?:[.;:,)]|$))", re.M)  # fmt: skip
    return beside.sub(lambda m: f"{m[1]} “{names[m[2]]}”", text) if names else text


async def _judged(w: Writer, screens: Sequence[str], round: int) -> dict[str, list[tuple[Layout | Touch, Verdict]]]:  # fmt: skip
    """What the judge sends back, for each screen. Several screens share a call: layouts are compared with others."""
    out: dict[str, list[tuple[Layout | Touch, Verdict]]] = {}
    for part in chunks(list(screens), w.run.limits.portions.critic_screens):
        about = "+".join(part)
        items: dict[str, tuple[str, Layout | Touch]] = {}
        for kind in ("layouts", "touches"):
            cards: list[Candidate] = []
            for s in part:
                for x in getattr(w.book.looks_of(s), kind):
                    words = _by_name(_layout_words(x), w.book.looks_of(s).layouts) if isinstance(x, Layout) else f"{x.idea} Without it: {x.without}"  # fmt: skip
                    cards.append(Candidate(id=x.id, text=words))
                    items[x.id] = (s, x)
            heads = {s: _head(w, s) for s in part}
            for v in await judge(w.run, kind, cards, about=about, round=round, heads=heads) if cards else []:  # fmt: skip
                if v.keep and isinstance(items[v.id][1], Layout):
                    items[v.id][1].mend = v.mend  # type: ignore[union-attr]
                if not v.keep:
                    screen, item = items[v.id]
                    out.setdefault(screen, []).append((item, v))
    return out


def _as_question(item: Layout | Touch, v: Verdict) -> str:
    if isinstance(item, Layout):
        return f"{item.id} “{item.name}” does not hold: {v.reason} Write this layout anew; what the reason calls strong may stay."
    return f"{item.id} “{item.idea}” does not hold: {v.reason} Give all touches of this screen again, with a better one in its place or without it."  # fmt: skip


def mends(w: Writer, screens: Sequence[str]) -> dict[str, list[str]]:
    """What the judge would mend in the layouts it kept, as questions to their writer."""
    out: dict[str, list[str]] = {}
    for s in screens:
        for x in w.book.looks_of(s).layouts:
            if x.mend:
                out.setdefault(s, []).append(f"{x.id} “{x.name}” is good and stays. Mend only this: {x.mend}")  # fmt: skip
    return out


def standing(w: Writer, screens: Sequence[str]) -> dict[str, Layout]:
    return {x.id: x.model_copy(deep=True) for s in screens for x in w.book.looks_of(s).layouts}


def mended(w: Writer, before: Mapping[str, Layout]) -> None:
    """A remark whose layout was written again has done its work; the others stay for whoever builds it."""
    for s in dict.fromkeys(i[:7] for i in before):
        for x in w.book.looks_of(s).layouts:
            x.mend = x.mend if x == before.get(x.id) else ""


def _send_back(w: Writer, screen: str, back: Sequence[tuple[Layout | Touch, Verdict]]) -> None:
    looks = w.book.looks_of(screen)
    for item, v in back:
        name = item.name if isinstance(item, Layout) else item.idea
        looks.rejected.append(f"{item.id} “{name}”: {v.reason}")
        if v.do_anyway and isinstance(item, Touch):
            course = f"{OF_COURSE} {item.idea} Without it: {item.without}" + (f" But: {v.mend}" if v.mend else "")  # fmt: skip
            looks.same_in_all += [course] if course not in looks.same_in_all else []


def _forget(layouts: Sequence[Layout], gone: Layout) -> None:
    """The layouts that stay name the one that went: "then A" leads nowhere now, and "as in A" gets its name."""
    letter = gone.id.rsplit(".", 1)[-1]
    then = re.compile(rf"\s*[:;,.]?\s*\b[Tt]hen {letter}\b(?=\s*(?:[.;,]|$))")
    beside = re.compile(rf"\b(in|than|as|to|with|like|at) {letter}\b(?=\s*(?:[.;:,)]|$))")
    for x in layouts:
        for field in ("good_when", "weak_when"):
            text = beside.sub(
                rf"\1 “{gone.name}” (not taken)", then.sub("", getattr(x, field))
            ).strip()
            setattr(x, field, text if not text or text[-1] in ".!?…" else f"{text}.")


def _let_go(w: Writer, screen: str, back: Sequence[tuple[Layout | Touch, Verdict]]) -> None:
    """Sent back twice: a touch goes; a layout goes too while two others stand, else it stays and is flagged."""
    looks = w.book.looks_of(screen)
    for item, v in sorted(back, key=lambda x: -x[1].place):
        if not isinstance(item, Layout):
            looks.touches = [t for t in looks.touches if t.id != item.id]
        elif len(looks.layouts) > LEAST:
            looks.layouts = [x for x in looks.layouts if x.id != item.id]
            _forget(looks.layouts, item)
        else:
            w.run.flag("judge", item.id, f"The judge sent “{item.name}” back twice: {v.reason}", f"screen_layouts:{screen}")  # fmt: skip
    one_recommended(looks)


async def layouts_of_wave(w: Writer, orders: Orders, *, wave: str, careful: bool = False) -> None:
    """First writing, judge for the main screens, and one new writing of what does not hold. ``careful`` (the anchors):
    every hole is closed at once; elsewhere holes wait for the deepening unless a layout is written again anyway."""
    await layouts(w, orders, round=FIRST, wave=wave)
    screens = [s for o in orders for s in o]
    main = [s for s in screens if w.book.brief(s).main and not w.keep.settled(s)]
    back = await _judged(w, main, FIRST)
    questions = {s: [_as_question(x, v) for x, v in rows] for s, rows in back.items()}
    for s, rows in back.items():
        _send_back(w, s, rows)
    for s, found in w.holes("screen_layouts", CHECKS, screens).items():
        if (careful or s in questions) and not w.keep.settled(s):
            questions.setdefault(s, []).extend(found)
    if not questions:
        return
    for s, rows in mends(w, list(questions)).items():
        questions[s].extend(rows)
    before = standing(w, list(questions))
    await layouts(w, [[s] for s in screens if s in questions], round=AGAIN, wave=f"{wave}, again", questions=questions)  # fmt: skip
    mended(w, before)
    for s, rows in (await _judged(w, [s for s in main if s in back], AGAIN)).items():
        _send_back(w, s, rows)
        _let_go(w, s, rows)
