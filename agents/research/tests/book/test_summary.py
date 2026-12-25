"""The first page: code picks the offers, the model gives the reasons."""

from __future__ import annotations

from pathlib import Path

from book.test_sheets_doubles import Scripted, run_with

from mde_research_agent.book.look import write_summary
from mde_research_agent.calls.book.sheet_answers import Row
from mde_research_agent.calls.book.summary import ReasonRow, SummaryIn, SummaryOut, mock_summary
from mde_research_agent.domain.book import MustHave


def _have(feature: str, *seen: str, ours: str = "missing", level: str = "common") -> MustHave:
    return MustHave.model_validate(
        {"feature": feature, "seen_in": list(seen), "of": 3, "ours": ours, "level": level, "finds": ["K12"]}
    )  # fmt: skip


async def test_offers_are_chosen_by_code(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, Scripted())
    state.must_haves = [
        _have("Extend a loan", "X01", "X02"),
        _have("Wish list", "X01", "X02", "X03"),
        _have("Queue", "X01", "X02", level="must_have"),
        _have("Ratings of people", "X01", "X02", "X03"),  # refused
        _have("Stars for neighbours", "X01", "X02", "X03"),  # refused under another name
        _have("Photos of damage", "X01", "X02", "X03"),  # put off by the user
        _have("Only one has it", "X01"),
        _have("We have it", "X01", "X02", ours="there"),
        _have("Put off", "X01", "X02", ours="later"),
        _have("GDPR export", "X01", "X02", "X03"),  # a topic the book leaves out
    ]
    _, offers = await write_summary(ctx, state)
    assert [o.name for o in offers] == ["Queue", "Wish list", "Extend a loan"]
    assert [o.id for o in offers] == ["E01", "E02", "E03"]
    assert offers[1].seen_in == ["X01", "X02", "X03"] and offers[1].of == 3
    assert all(o.why.finds == ["K12"] for o in offers)


async def test_no_more_offers_than_the_limit_and_none_without_a_reason(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, Scripted(), limits={"offers": 3})
    state.must_haves = [_have(f"Thing number {'x' * i}", "X01", "X02") for i in range(1, 9)]
    state.must_haves[0].finds = ["K998"]
    _, offers = await write_summary(ctx, state)
    assert len(offers) == 2


async def test_the_model_cannot_add_an_offer_and_five_lines_are_enough(tmp_path: Path) -> None:
    def answer(inp: SummaryIn) -> SummaryOut:
        return SummaryOut(
            lines=[Row(text=f"Do this on S0{i} first.", mark="usual") for i in range(1, 9)],
            offers=[ReasonRow(offer="E77", text="Mine.", mark="advice", finds=["K12"])],
        )

    ctx, state = await run_with(tmp_path, Scripted(summary=answer))
    state.must_haves = [_have("Extend a loan", "X01", "X02")]
    lines, offers = await write_summary(ctx, state)
    assert len(lines) == 5
    fact = next(f.fact for f in state.finds if f.id == "K12")
    assert [(o.id, o.why.text) for o in offers] == [("E01", fact)]  # its own find is the reason


async def test_a_loose_figure_goes_back_once(tmp_path: Path) -> None:
    def loose(inp: SummaryIn) -> SummaryOut:
        out = mock_summary(inp)
        out.lines[0] = Row(text="Keep it for 99 days.", mark="advice", finds=["K10"])
        out.lines[1] = Row(text="Make a clean and modern design.", mark="usual")
        return out

    runner = Scripted(summary=[loose, mock_summary])
    ctx, state = await run_with(tmp_path, runner)
    lines, _ = await write_summary(ctx, state)
    _, second = runner.inputs("summary")
    assert "99" in second.problems[0] and "nothing one can build" in second.problems[1]
    assert not any("99" in x.text for x in lines)


async def test_the_summary_sees_the_finds_the_sheets_rest_on(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    await write_summary(ctx, state)
    [inp] = runner.inputs("summary")
    assert inp.finds and inp.sheets and inp.look
    assert ctx.pack.app.name.text not in "\n".join(inp.text)


async def test_what_our_app_does_under_another_name_is_no_offer(tmp_path: Path) -> None:
    def answer(inp: SummaryIn) -> SummaryOut:
        out = mock_summary(inp)
        out.offers[0].already_ours = True
        return out

    ctx, state = await run_with(tmp_path, Scripted(summary=answer))
    state.must_haves = [_have("Queue", "X01", "X02"), _have("Extend a loan", "X01", "X02")]
    _, offers = await write_summary(ctx, state)
    assert [(o.id, o.name) for o in offers] == [("E01", "Extend a loan")]
