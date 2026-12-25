"""The final sheets: written again as a whole, with the questions, the neighbours and the layouts."""

from __future__ import annotations

from pathlib import Path

from book.test_sheets_doubles import Scripted, run_with

from mde_research_agent.book.sheets import draft, enhance
from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.domain.book_run import BuilderQuestion, SheetSet

EMPTY = a.Row(text="", mark="usual")


def _part(zone: str, what: str = "thing") -> a.PartRow:
    return a.PartRow(zone=zone, what=what, width=50, height=10)


async def test_the_final_call_sees_draft_questions_and_neighbours(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    state.builder_first = [
        BuilderQuestion(order="S02", text="Which days can be chosen?", answer_by="research"),
        BuilderQuestion(order="S01", text="Of another sheet?", answer_by="spec"),
    ]
    out = await enhance(ctx, state, [o for o in state.orders if o.id == "S02"])
    [inp] = runner.inputs("enhance_sheet.screen")
    text = "\n".join(inp.text)
    assert (inp.stage, inp.main) == ("final", True)
    assert "Which days can be chosen?" in text and "Of another sheet?" not in text
    assert "the first draft" in text and "layout references" in text
    neighbours = inp.orders[0].neighbours
    shelf = state.drafts.sheet("S01")
    assert shelf and shelf.in_short and any(shelf.in_short.text in n for n in neighbours)
    [sheet] = out.screens
    assert len(sheet.layouts) == 2 and sheet.main
    assert all(z.parts for y in sheet.layouts for z in y.zones)


async def test_layouts_come_from_flat_rows(tmp_path: Path) -> None:
    y = a.LayoutRow(
        name="One",
        idea="One thing at a time.",
        zones=[
            a.ZoneRow(name="Header", top=0, bottom=10, behaves="fixed"),
            a.ZoneRow(name="The picture", top=10, bottom=80, behaves="scrolls"),
            a.ZoneRow(name="Button", top=85, bottom=95, behaves="floats", above="the picture"),
        ],
        parts=[_part("header", "title"), _part("picture", "photo"), _part("??", "lost"), _part("Button")],
        borrows=["Y01", "K01", "Y77", "K998"],
    )  # fmt: skip
    nothing = a.LayoutRow(name="Empty", idea="No zones at all.")
    out = a.FinalScreenOut(
        in_short=EMPTY, first_question=EMPTY, references=["Y01", "Y77"], layouts=[y, nothing]
    )
    ctx, state = await run_with(tmp_path, Scripted(enhance_sheet__screen=out))
    [sheet] = (await enhance(ctx, state, [o for o in state.orders if o.id == "S02"])).screens
    [own] = sheet.layouts
    assert [[p.what for p in z.parts] for z in own.zones] == [
        ["title"],
        ["photo", "lost"],
        ["thing"],
    ]
    assert own.borrows == ["Y01", "K01"]
    assert sheet.references == ["Y01"]
    assert sheet.no_reference  # one app only: the sheet says why


async def test_without_an_answer_the_draft_stays(tmp_path: Path) -> None:
    fails = {f"enhance_sheet__{k}": None for k in ("feature", "journey", "screen", "short")}
    ctx, state = await run_with(tmp_path, Scripted(**fails))
    out = await enhance(ctx, state, state.orders)
    for s in (*out.features, *out.journeys, *out.screens):
        assert s == state.drafts.sheet(s.number)


async def test_content_and_hints_are_written_with_the_final_screens_beside_them(
    tmp_path: Path,
) -> None:
    """A hint or a hard case never lets the app behave in another way than its page. A draft has no such page yet."""
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    orders = [o for o in state.orders if o.kind in ("content", "hints", "screen")]
    await draft(ctx, state, orders)
    first = [x.orders[0] for k in ("content", "hints") for x in runner.inputs(f"write_sheet.{k}")]
    assert first and not any(o.screen_facts for o in first)
    out = await enhance(ctx, state, orders)
    days = {x.orders[0].card.splitlines()[0] for x in runner.inputs("write_sheet.content")}
    assert len(days) == 1 and str(ctx.as_of.year) in days.pop(), "all samples are told on one day"
    for kind in ("content", "hints"):
        *_, inp = runner.inputs(f"write_sheet.{kind}")
        facts = "\n".join(inp.orders[0].screen_facts)
        assert any(f"{s.number}, {x.state}: " in facts for s in out.screens for x in s.states)
        assert "what its screens do and say" in "\n".join(inp.text)


async def test_look_ups_are_not_asked_again_without_new_finds(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path)
    state.sheets, state.drafts, state.builder_first = SheetSet(), SheetSet(), []
    whole = [o for o in state.orders if o.kind == "look_up"]
    first = await draft(ctx, state, whole)
    saved = sorted(p.name for p in (ctx.folder / "calls").glob("*.json"))
    assert first.look_ups and await enhance(ctx, state, whole) == first
    assert sorted(p.name for p in (ctx.folder / "calls").glob("*.json")) == saved


async def test_a_language_with_another_script_reaches_the_call(tmp_path: Path) -> None:
    from support.book_world import tool_shelf_export

    export = tool_shelf_export()
    export["brief"]["package"]["app"]["languages"] = {"text": "Greek and English", "mark": "said"}
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner, export=export)
    await enhance(ctx, state, [o for o in state.orders if o.id == "S02"])
    assert ctx.languages == ("el", "en")
    assert runner.inputs("enhance_sheet.screen")[0].languages == ["Greek (el)", "English (en)"]
