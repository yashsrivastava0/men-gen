"""What holds on every page: every writer and the developer get it, and it stands in the book."""

from __future__ import annotations

from pathlib import Path

from book.test_checks import _book

from mde_compass_intake.research_book import sheet_for
from mde_research_agent.book.checks import check_book
from mde_research_agent.book.house import TITLE, house_rules, whole_app
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.writing import write_in
from mde_research_agent.calls.book.writing import OrderIn
from mde_research_agent.domain.book import Line


async def test_every_writer_gets_the_rules_and_the_assumptions_of_the_whole_app(
    tmp_path: Path,
) -> None:
    ctx, state, _ = await _book(tmp_path)
    inp = write_in(ctx, state, "screen", [OrderIn(number="S02", kind="screen", name="A page")])
    assert inp.app == whole_app(ctx.pack) and TITLE in inp.app
    assert all(rule in inp.app for rule in house_rules())
    for assumed in ctx.pack.assumed:
        assert f"{assumed.id} {assumed.text}" in inp.app


async def test_the_rules_stand_in_the_book_and_with_every_screen(tmp_path: Path) -> None:
    _, _, book = await _book(tmp_path)
    assert [x.text for x in book.everywhere] == house_rules()
    text = print_book(book).text
    assert all(x.text.split("“")[0][:40] in text for x in book.everywhere)
    screen, feature = book.screens[0].number, book.features[0].number
    data = book.to_json_dict()
    assert house_rules()[0] in sheet_for(data, screen)
    assert house_rules()[0] not in sheet_for(data, feature)


async def test_the_figure_of_a_rule_needs_no_find(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    book.screens[0].advice = [
        Line(text="After 10 seconds S02 says that no answer came.", mark="usual"),
        Line(text="After 11 seconds S02 says that no answer came.", mark="usual"),
    ]
    [loose] = [p.where for p in check_book(ctx, book) if p.code == "loose_figure"]
    assert loose.endswith("advice[1]")
