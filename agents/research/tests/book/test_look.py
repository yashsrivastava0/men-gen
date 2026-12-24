"""The look: whole directions inside the user's frame, colours that can be read, typefaces that have every script."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_writing import context, evidence, example, work_list

from mde_research_agent.book.check_parts import look_sound, palette_faults
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.look import scripts_of, write_look
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book.look import LookIn, LookOut, handle
from mde_research_agent.domain.book_work import LookFrame, WorkList

NAMES = ("ground", "card", "text", "quiet_text", "main", "text_on_main", "second", "text_on_second")


def _work(**app: Any) -> WorkList:
    work = work_list()
    look = app.pop("look", None)
    changed = work.app.model_copy(update={**app, **({"look": look} if look else {})})
    return work.model_copy(update={"app": changed})


def _world(
    tmp_path: Path, work: WorkList | None = None, change: Any = None
) -> tuple[BookContext, Evidence, Any]:
    overrides = {"rsch.book.look": lambda inp: change(inp, handle(inp))} if change else None
    ctx, gateway = context(tmp_path, work, overrides=overrides)
    return ctx, evidence(example()), gateway


async def test_three_whole_directions_with_the_colours_of_the_user(tmp_path: Path) -> None:
    ctx, ev, _ = _world(tmp_path)
    look = await write_look(ctx, ev)
    assert len(look.directions) == 3 and look.all_do and ctx.notes == []
    chosen = ctx.work.app.look.palette
    for d in look.directions:
        assert {n: getattr(d.light, n) for n in NAMES} == {n: chosen[n].upper() for n in NAMES}
        assert d.dark is None, "the user refused a dark look"
        assert d.typefaces and all(c.ok for c in d.contrasts)
        assert d.id.startswith("D") and d.mark == "advice"
    assert [*look_sound(ctx, look)] == []


async def test_free_colours_get_a_dark_palette_too(tmp_path: Path) -> None:
    free = LookFrame(style="Calm", colours_free=True)
    ctx, ev, _ = _world(tmp_path, _work(look=free))
    look = await write_look(ctx, ev)
    assert all(d.dark is not None for d in look.directions)
    assert {c.pair.rpartition(", ")[2] for d in look.directions for c in d.contrasts} == {
        "light",
        "dark",
    }
    assert [*look_sound(ctx, look)] == []


async def test_a_colour_that_cannot_be_read_is_moved_and_the_trace_says_so(tmp_path: Path) -> None:
    def pale(inp: LookIn, out: LookOut) -> LookOut:
        rows = [p.model_copy(update={"warning": "#F2C14E"}) for p in out.palettes]
        return out.model_copy(update={"palettes": rows})

    ctx, ev, _ = _world(tmp_path, change=pale)
    look = await write_look(ctx, ev)
    assert len(look.directions) == 3
    assert all(
        d.light.warning != "#F2C14E" and not palette_faults(d.light) for d in look.directions
    )
    assert any(t.name == "colour moved" for t in read_trace(ctx.folder))


async def test_a_direction_with_a_hole_is_dropped_never_filled_from_another(tmp_path: Path) -> None:
    def holes(inp: LookIn, out: LookOut) -> LookOut:
        return out.model_copy(
            update={
                "palettes": [p for p in out.palettes if p.direction != "a"],
                "typefaces": [
                    f.model_copy(update={"family": "Wonder Sans"}) if f.direction == "b" else f
                    for f in out.typefaces
                ],
            }
        )

    ctx, ev, _ = _world(tmp_path, change=holes)
    look = await write_look(ctx, ev)
    assert [d.name for d in look.directions] == ["Soft"]
    assert ctx.notes and "1" in ctx.notes[0]


async def test_a_direction_that_brings_back_something_refused_is_dropped(tmp_path: Path) -> None:
    def chats(inp: LookIn, out: LookOut) -> LookOut:
        first = out.directions[0].model_copy(update={"moment": "The message button glows."})
        return out.model_copy(update={"directions": [first, *out.directions[1:]]})

    ctx, ev, _ = _world(tmp_path, change=chats)
    assert [d.name for d in (await write_look(ctx, ev)).directions] == ["Bold", "Soft"]


async def test_the_typefaces_have_every_script_of_the_languages(tmp_path: Path) -> None:
    ctx, ev, gateway = _world(tmp_path, _work(languages=["ar", "en"]))
    assert set(scripts_of(ctx)) == {"Latin", "Arabic"}
    look = await write_look(ctx, ev)
    [inp] = [i for c, i in gateway.calls if c == "rsch.book.look"]
    assert inp.faces and all({"Latin", "Arabic"} <= set(f.scripts) for f in inp.faces)
    for d in look.directions:
        assert all({"Latin", "Arabic"} <= set(t.scripts) for t in d.typefaces)
        assert all(t.licence == writing().licence for t in d.typefaces)


async def test_a_language_nobody_knows_is_said(tmp_path: Path) -> None:
    ctx, _, _ = _world(tmp_path, _work(languages=["zz"]))
    assert scripts_of(ctx) == ["Latin"]
    assert "zz" in ctx.notes[0]


async def test_a_line_about_all_apps_needs_its_find(tmp_path: Path) -> None:
    def invents(inp: LookIn, out: LookOut) -> LookOut:
        line = out.lines[0].model_copy(
            update={"text": "All 17 apps use blue.", "rests_on": ["K020"]}
        )
        return out.model_copy(update={"lines": [line]})

    ctx, ev, _ = _world(tmp_path, change=invents)
    assert (await write_look(ctx, ev)).all_do == []


async def test_without_a_model_there_is_no_look_and_the_book_says_so(tmp_path: Path) -> None:
    ctx, _ = context(tmp_path, model=False)
    look = await write_look(ctx, evidence(example()))
    assert look.directions == [] and look.all_do == [] and len(ctx.notes) == 1
