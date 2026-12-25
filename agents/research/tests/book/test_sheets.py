"""The two writings of a sheet: what goes into a call, what comes back, and what never happens."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_writing import context, evidence, example, fill_pages, work_list
from support.testing import OverrideGateway

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import sheet_problems
from mde_research_agent.book.check_parts import zone_faults
from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheet_build import nothing_found, see_below
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.sheets import by_id, draft_sheets, enhance_sheets
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book import write_sheet_mock as mock
from mde_research_agent.calls.book.wire import (
    AnsweredRec,
    FeatureRec,
    FeaturesAgain,
    FeaturesOut,
    SheetsIn,
)
from mde_research_agent.config import UNTRUSTED_CHARS
from mde_research_agent.domain.book import MUST_STATES, Line
from mde_research_agent.domain.book_lines import lines_of
from mde_research_agent.domain.book_work import GapQuestion, WorkList

LATE = ("K021", "K022", "K025")


async def _world(
    tmp_path: Path, work: WorkList | None = None, *, late: bool = False, **more: Any
) -> tuple[BookContext, Evidence, OverrideGateway]:
    ctx, gateway = context(tmp_path, work, **more)
    ev = evidence(example())
    if late:
        ev.finds = [n for n in ev.finds if n.find.id not in LATE]
    await fill_pages(ctx, ev)
    return ctx, ev, gateway


def _come_late(ev: Evidence) -> None:
    """The finds of the second search round arrive."""
    ev.finds += [
        n.model_copy(update={"find": n.find.model_copy(update={"round": 2})})
        for n in evidence(example()).finds
        if n.find.id in LATE
    ]


def _inputs(gateway: OverrideGateway, prefix: str) -> list[SheetsIn]:
    return [i for c, i in gateway.calls if c.startswith(prefix) and isinstance(i, SheetsIn)]


async def test_every_order_but_the_look_gets_a_draft_without_a_single_problem(
    tmp_path: Path,
) -> None:
    ctx, ev, _ = await _world(tmp_path)
    drafts = await draft_sheets(ctx, ev)
    made = by_id(drafts)
    assert set(made) == {o.id for o in ctx.work.orders if o.kind != "look"}
    known = Known.of_evidence(ctx, ev)
    assert [p for s in made.values() for p in sheet_problems(known, s)] == []
    assert ctx.notes == []


async def test_a_main_screen_has_every_must_state_and_whole_layouts(tmp_path: Path) -> None:
    ctx, ev, _ = await _world(tmp_path)
    screens = {s.id: s for s in (await draft_sheets(ctx, ev)).screens}
    main = screens["S01"]
    assert set(MUST_STATES) <= {x.state for x in main.states}
    assert 2 <= len(main.our_layouts) <= 3
    assert all(zone_faults(y.zones, whole=True) == "" for y in main.our_layouts)
    assert main.layout_refs and main.main and main.size == "full"
    small = screens["S03"]
    assert small.size == "short" and small.our_layouts == []


async def test_main_sheets_stand_alone_in_a_call_and_ordinary_ones_share_one(
    tmp_path: Path,
) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    await draft_sheets(ctx, ev)
    inputs = _inputs(gateway, "rsch.book.write_sheet.")
    for inp in inputs:
        mains = [j for j in inp.jobs if j.main]
        assert len(inp.jobs) == 1 or not mains
        assert len(inp.text) < UNTRUSTED_CHARS * 0.8
    assert any(len(inp.jobs) > 1 for inp in inputs)


async def test_a_call_sees_the_finds_the_package_and_the_neighbours(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    await draft_sheets(ctx, ev)
    [inp] = [i for i in _inputs(gateway, "rsch.book.write_sheet.screen") if i.jobs[0].id == "S01"]
    job = inp.jobs[0]
    assert {f.id for f in job.finds} >= {"K001", "K003"}
    assert job.says and job.near and job.layouts and job.must_have
    assert "Refused by the user" in inp.text and "K001 | X01" in inp.text


async def test_a_feature_sees_the_layouts_of_its_screens_in_one_line_each(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    await draft_sheets(ctx, ev)
    jobs = {j.id: j for inp in _inputs(gateway, "rsch.book.write_sheet") for j in inp.jobs}
    whole = {y.id: y for y in ev.layouts}
    short = [y for j in jobs.values() if j.kind in ("feature", "path") for y in j.layouts]
    assert short and all(y.text == whole[y.id].in_short and y.mark != "basic" for y in short)
    assert any(len(y.text) > len(whole[y.id].in_short) for y in jobs["S01"].layouts)


async def test_a_hundred_long_finds_still_fit_and_the_trace_says_what_was_left_out(
    tmp_path: Path,
) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    one = next(n for n in ev.finds if n.find.id == "K001")
    ev.finds += [
        one.model_copy(
            update={
                "find": one.find.model_copy(
                    update={"id": f"K{n}", "fact": f"Row {n}. " + "It says a lot. " * 60}
                )
            }
        )
        for n in range(200, 340)
    ]
    await draft_sheets(ctx, ev)
    assert max(len(i.text) for i in _inputs(gateway, "rsch.book.write_sheet.")) < UNTRUSTED_CHARS
    assert any(t.name == "finds left out of a call" for t in read_trace(ctx.folder))


async def test_a_figure_check_compares_our_guess_with_the_finds(tmp_path: Path) -> None:
    ctx, ev, _ = await _world(tmp_path)
    checks = {c.id: c for c in (await draft_sheets(ctx, ev)).figure_checks}
    assert checks["R02"].verdict == "differs" and checks["R02"].lines
    assert checks["R02"].ours.startswith("A household may have 3 tools")


async def test_nothing_found_is_said_and_costs_no_call(tmp_path: Path) -> None:
    work = work_list({"L01", "R01", "H01"})
    ctx, ev, gateway = await _world(tmp_path, work)
    ev.finds = []
    sheets = await draft_sheets(ctx, ev)
    assert gateway.calls == []
    assert "How long a household keeps a tool" in sheets.answers[0].in_short.text
    assert sheets.answers[0].in_short.mark == "usual"
    assert sheets.figure_checks[0].verdict == "not_found" and not sheets.figure_checks[0].lines
    assert sheets.build_hints[0].offers == []


async def test_without_a_model_a_sheet_holds_only_finds(tmp_path: Path) -> None:
    ctx, ev, _ = await _world(tmp_path, model=False)
    sheets = await draft_sheets(ctx, ev)
    facts = {n.find.fact for n in ev.finds}
    for i, sheet in by_id(sheets).items():
        by_code = {nothing_found(sheet.name).text, see_below(sheet.name).text}
        for address, line in lines_of(sheet, i):
            assert line.text in facts | by_code, (address, line)
    assert ctx.notes and "S01" in ctx.notes[0]


async def test_a_sheet_the_model_forgets_is_made_from_its_finds(tmp_path: Path) -> None:
    def forgets(inp: SheetsIn) -> Any:
        out = mock.mock_features(inp)
        return out.model_copy(update={"lines": [r for r in out.lines if r.sheet != "F02"],
                                      "states": [r for r in out.states if r.sheet != "F02"]})  # fmt: skip

    ctx, ev, _ = await _world(tmp_path, overrides={"rsch.book.write_sheet.feature": forgets})
    sheet = by_id(await draft_sheets(ctx, ev))["F02"]
    facts = {f.fact for f in ev.finds_for("F02")}
    texts = {line.text for _, line in lines_of(sheet, "F02")}
    assert texts <= {*facts, see_below(sheet.name).text}
    assert "F02" in ctx.notes[0]


# --------------------------------------------------------------------------------------------------- the second writing


async def test_new_finds_come_in_and_the_open_questions_stay_on_the_sheet(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path, late=True)
    draft = await draft_sheets(ctx, ev)
    _come_late(ev)
    gaps = [
        GapQuestion(sheet="F02", question="How many tools at a time?", who="research", round=1),
        GapQuestion(sheet="F02", question="Who may borrow?", who="user", round=1),
        GapQuestion(sheet="P02", question="What does the keeper decide?", who="user", round=1),
    ]
    final = by_id(await enhance_sheets(ctx, ev, draft, gaps))
    used = {i for _, line in lines_of(final["F02"], "F02") for i in line.rests_on}
    assert "K022" in used
    assert [q.question for q in final["F02"].open_points] == ["Who may borrow?"]
    assert [q.who for q in final["P02"].open_points] == ["user"]
    asked = {j.id for i in _inputs(gateway, "rsch.book.enhance_sheet.") for j in i.jobs}
    assert "P02" not in asked, "nothing new, and only the user can answer: no call"
    assert "F02" in asked


async def test_a_question_we_decide_ourselves_gets_a_second_writing_and_stays_open(
    tmp_path: Path,
) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    draft = await draft_sheets(ctx, ev)
    ours = GapQuestion(sheet="P02", question="What does the keeper decide?", who="spec", round=1)
    final = by_id(await enhance_sheets(ctx, ev, draft, [ours]))
    jobs = [j for i in _inputs(gateway, "rsch.book.enhance_sheet.") for j in i.jobs]
    assert "P02" in {j.id for j in jobs}, "the writer may propose an answer as advice"
    assert [q.who for q in final["P02"].open_points] == ["spec"]


async def test_the_second_call_sees_the_draft_and_which_finds_are_new(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path, late=True)
    draft = await draft_sheets(ctx, ev)
    _come_late(ev)
    await enhance_sheets(ctx, ev, draft, [])
    jobs = {j.id: j for i in _inputs(gateway, "rsch.book.enhance_sheet.") for j in i.jobs}
    assert [f.id for f in jobs["R02"].finds if f.new] == ["K022"]
    assert jobs["R02"].draft == sheet_text(by_id(draft)["R02"])


async def test_the_second_call_sees_everything_the_draft_rests_on(tmp_path: Path) -> None:
    """A long draft must not push out its own proof: the finds and layouts it names are there again."""
    ctx, ev, gateway = await _world(tmp_path, late=True)
    draft = await draft_sheets(ctx, ev)
    far = next(n.find for n in ev.finds if "S01" not in n.find.about)
    first = draft.screens[0]
    shown = ev.layouts_for(first.id)[-1].id
    long = [
        Line(text=f"{'A long line of the draft. ' * 60}{n}", mark="found", rests_on=[far.id, shown])
        for n in range(30)
    ]
    draft.screens[0] = first.model_copy(update={"advice": long})
    _come_late(ev)
    await enhance_sheets(ctx, ev, draft, [])
    job = next(
        j
        for i in _inputs(gateway, "rsch.book.enhance_sheet.screen")
        for j in i.jobs
        if j.id == first.id
    )
    assert len(job.draft) > 40_000
    assert far.id in {f.id for f in job.finds}
    assert shown in {y.id for y in job.layouts}


async def test_what_code_found_wrong_in_the_draft_is_told(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    draft = await draft_sheets(ctx, ev)
    bad = draft.features[0].in_short.model_copy(update={"text": "Tools come back within 33 days."})
    draft.features[0] = draft.features[0].model_copy(update={"in_short": bad})
    await enhance_sheets(ctx, ev, draft, [])
    jobs = {j.id: j for i in _inputs(gateway, "rsch.book.enhance_sheet.") for j in i.jobs}
    assert set(jobs) == {draft.features[0].id}
    assert "33" in jobs[draft.features[0].id].wrong[0]


async def test_a_thinner_second_version_is_refused(tmp_path: Path) -> None:
    def one_line(inp: SheetsIn) -> FeaturesAgain:
        return FeaturesAgain(
            lines=[
                FeatureRec(sheet=j.id, part="in_short", mark="usual", text=f"“{j.name}” is short.")
                for j in inp.jobs
            ],
            answered=[AnsweredRec(sheet=j.id, n=1) for j in inp.jobs],
        )

    ctx, ev, _ = await _world(
        tmp_path, late=True, overrides={"rsch.book.enhance_sheet.feature": one_line}
    )
    draft = await draft_sheets(ctx, ev)
    _come_late(ev)
    final = by_id(await enhance_sheets(ctx, ev, draft, []))
    old = by_id(draft)["F02"]
    texts = [line.text for _, line in lines_of(final["F02"], "F02")]
    assert {line.text for _, line in lines_of(old, "F02")} <= set(texts)
    assert any("31 of 40" in t for t in texts), "the new find is added as a plain line"
    assert "F02" in ctx.notes[-1]


async def test_when_the_second_call_fails_the_draft_stays_with_the_new_finds(
    tmp_path: Path,
) -> None:
    def breaks(inp: SheetsIn) -> FeaturesOut:
        raise TimeoutError("the line is down")

    ctx, ev, _ = await _world(
        tmp_path, late=True, overrides={"rsch.book.enhance_sheet.feature": breaks}
    )
    draft = await draft_sheets(ctx, ev)
    _come_late(ev)
    final = by_id(await enhance_sheets(ctx, ev, draft, []))
    texts = {line.text for _, line in lines_of(final["F02"], "F02")}
    assert {line.text for _, line in lines_of(by_id(draft)["F02"], "F02")} < texts


async def test_nothing_new_and_nothing_wrong_costs_nothing(tmp_path: Path) -> None:
    ctx, ev, gateway = await _world(tmp_path)
    draft = await draft_sheets(ctx, ev)
    before = len(gateway.calls)
    final = await enhance_sheets(ctx, ev, draft, [])
    assert len(gateway.calls) == before
    assert isinstance(final, Sheets) and by_id(final) == by_id(draft)
