"""The final checks, each with one planted mistake; the one repair; what stays wrong is taken out and named."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from book.test_sheets_doubles import Scripted, run_with

from mde_research_agent.book.checks import (
    Problem,
    assemble,
    check_book,
    finish,
    loose_figures,
    loose_names,
)
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.loose import checks, figures_missing, names_missing, says_nothing
from mde_research_agent.book.package_text import package_text
from mde_research_agent.calls.book import sheet_mocks as mocks
from mde_research_agent.calls.book.writing import WriteIn
from mde_research_agent.domain import book as b
from mde_research_agent.domain.book import Book
from mde_research_agent.domain.book_run import BookState, BuilderQuestion


def _keys(problems: list[Problem]) -> set[tuple[str, str]]:
    return {(p.code, p.where) for p in problems}


async def _book(
    folder: Path, runner: Scripted | None = None
) -> tuple[BookContext, BookState, Book]:
    ctx, state = await run_with(folder, runner)
    return ctx, state, assemble(ctx, state)


def _sheet(book: Book | BookState, number: str) -> Any:
    sheets = book.sheets if isinstance(book, BookState) else book
    every = [*sheets.features, *sheets.journeys, *sheets.screens]
    return next(s for s in every if s.number == number)


def usual(text: str) -> b.Line:
    return b.Line(text=text, mark="usual")


def advice(text: str, *finds: str) -> b.Line:
    return b.Line(text=text, mark="advice", finds=list(finds))


# ------------------------------------------------------------------------------------------------- the example book
async def test_the_example_book_has_no_problem(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    assert _keys(check_book(ctx, book)) == set()


async def test_assembling_takes_counts_and_sources_from_the_run(tmp_path: Path) -> None:
    ctx, state, book = await _book(tmp_path)
    used = {f.page for f in state.finds} | {y.page for y in state.layouts if y.page}
    assert used <= {q.id for q in book.sources}
    links = {h.link for h in state.sheets.hints}
    assert all(q.id in used or q.url in links for q in book.sources)
    assert book.counts.finds_kept == len(state.finds)
    assert book.counts.finds_dropped == len(state.dropped)
    assert book.counts.pages == len(ctx.pool.pages())
    assert [o.id for o in book.orders] == [o.id for o in state.orders]
    assert all(o.stamp for o in book.orders)
    refs = {rec.ref: n for n, rec in ctx.pack.index().items() if getattr(rec, "ref", "")}
    assert refs and book.refs == refs  # Spec asks by the older ids
    assert (book.package_hash, book.size, book.languages) == (ctx.pack.digest, "small", ["en"])
    assert (book.status, book.gaps, book.country) == ("complete", [], "")


# ------------------------------------------------------------------------------------------------ one planted mistake
def _wrong_quote(k: Book) -> None:
    k.finds[4].quote = "These words were never on that page of the maker."


def _without_find(k: Book) -> None:
    _sheet(k, "F01").steps.append(b.Line(text="Somebody does it so.", mark="found"))


def _unknown_find(k: Book) -> None:
    _sheet(k, "F01").steps.append(advice("One does it so.", "K998"))


def _figure(k: Book) -> None:
    _sheet(k, "F01").steps.append(advice("It keeps the last 45 entries.", "K01"))


def _figure_in_words(k: Book) -> None:
    _sheet(k, "F01").steps.append(usual("After eleven days it is gone for good."))


def _figure_in_a_way_out(k: Book) -> None:
    _sheet(k, "F01").states[0].way_out = "try again after 90 seconds"


def _name(k: Book) -> None:
    _sheet(k, "F01").steps.append(usual("Like in Toolzapp, the list closes by itself."))


def _refused(k: Book) -> None:
    _sheet(k, "S01").advice.append(usual("Show the ratings of people beside the name."))


def _refused_other_name(k: Book) -> None:
    k.look.directions[0].components.append("Stars for neighbours on a wooden sign")


def _empty_praise(k: Book) -> None:
    _sheet(k, "S01").advice.append(usual("Make the design clean, modern and easy to use."))


def _contrast(k: Book) -> None:
    k.look.directions[1].light.quiet_text = "#C9C2B0"


def _no_colour(k: Book) -> None:
    k.look.directions[1].light.line = "light grey"


def _typeface(k: Book) -> None:
    k.look.directions[1].typefaces[0].family = "Comic Handwriting Deluxe"


def _repeated(k: Book) -> None:
    line = _sheet(k, "S02").states[0]
    long = "The picture stays where it is until the answer has come."
    line.text = long
    _sheet(k, "S02").advice.append(usual(long))


def _thin(k: Book) -> None:
    k.layouts[0].zones = k.layouts[0].zones[:1]
    k.layouts[0].zones[0].parts = k.layouts[0].zones[0].parts[:2]


def _one_layout(k: Book) -> None:
    _sheet(k, "S01").layouts = _sheet(k, "S01").layouts[:1]


def _overlap(k: Book) -> None:
    _sheet(k, "S01").layouts[0].zones[1].top = 3


def _upside_down(k: Book) -> None:
    zone = _sheet(k, "S01").layouts[0].zones[0]
    zone.top, zone.bottom = zone.bottom, zone.top


def _missing_step(k: Book) -> None:
    _sheet(k, "P01").steps = _sheet(k, "P01").steps[:2]


def _no_sheet(k: Book) -> None:
    k.features = [s for s in k.features if s.number != "F01"]


def _few_directions(k: Book) -> None:
    k.look.directions = k.look.directions[:2]


@pytest.mark.parametrize(
    ("plant", "code", "where"),
    [
        (_wrong_quote, "quote", "K05"),
        (_without_find, "found_without_find", "F01 steps["),
        (_unknown_find, "unknown_number", "F01 steps["),
        (_figure, "loose_figure", "F01 steps["),
        (_figure_in_words, "loose_figure", "F01 steps["),
        (_figure_in_a_way_out, "loose_figure", "F01 states[0].way_out"),
        (_name, "loose_name", "F01 steps["),
        (_refused, "refused", "S01 advice["),
        (_refused_other_name, "refused", "D01 components["),
        (_empty_praise, "empty_words", "S01 advice["),
        (_contrast, "contrast", "D02 light"),
        (_no_colour, "colour_form", "D02 light"),
        (_typeface, "typeface", "D02 typefaces[0]"),
        (_repeated, "repeated", "S02 "),
        (_thin, "thin_layout", "Y01"),
        (_one_layout, "few_layouts", "S01"),
        (_overlap, "zones", "S01 layouts[0]"),
        (_upside_down, "zones", "S01 layouts[0]"),
        (_missing_step, "missing_step", "P01 steps"),
        (_no_sheet, "no_sheet", "F01"),
        (_few_directions, "few_directions", "look"),
    ],
)
async def test_one_planted_mistake_is_one_problem(
    plant: Callable[[Book], None], code: str, where: str, tmp_path: Path
) -> None:
    ctx, _, book = await _book(tmp_path)
    plant(book)
    new = check_book(ctx, book)
    hits = [p for p in new if p.code == code]
    assert hits and hits[0].where.startswith(where), new
    # a mistake is named once and nothing else is blamed for it (two layouts that share a zone are two places)
    assert {p.code for p in new} == {code}, new
    assert hits[0].text.startswith(hits[0].where)


async def test_a_private_word_is_found_and_not_repeated_in_the_problem(tmp_path: Path) -> None:
    from mde_research_agent.domain.input import PrivateTerm, PrivateTerms

    ctx, _, book = await _book(tmp_path)
    name = "Aunt Berta"  # stands in the user's own sentences only, not in a record of the package
    ctx.pool.private = PrivateTerms(terms=(PrivateTerm(kind="person", text=name),))
    _sheet(book, "F01").steps.append(usual(f"The head line says {name}."))
    [hit] = [p for p in check_book(ctx, book) if p.code == "private"]
    assert name not in hit.text


async def test_a_dark_look_against_the_user_and_a_seen_layout_without_a_picture(
    tmp_path: Path,
) -> None:
    from support.book_world import tool_shelf_export

    export = tool_shelf_export()
    export["brief"]["package"]["look"]["avoid"] = [{"text": "No dark mode", "mark": "said"}]
    ctx, state = await run_with(tmp_path, None, export=export)
    book = assemble(ctx, state)
    book.look.directions[0].dark = book.look.directions[0].light
    y = book.layouts[0]
    y.mark, y.page, y.app = "seen", "", ""
    codes = _keys(check_book(ctx, book))
    assert ("dark", "D01 dark") in codes
    assert ("seen_without_picture", y.id) in codes


# ------------------------------------------------------------------------------------------------ figures and names
def test_what_counts_as_a_figure() -> None:
    package = "At most 3 tools at a time. About 80 tools."
    assert figures_missing("At most three tools for three days.", [package]) == []
    assert (
        figures_missing("One of the two sides, both rows.", [package]) == []
    )  # nothing is counted
    assert figures_missing("After 14 days.", [package]) == ["14"]
    assert figures_missing("After 14 days.", [package, "some lend for 14 days"]) == []
    assert figures_missing("It opens S02 and rests on K17.", [package]) == []  # names of records
    assert figures_missing("Opens feature-7 now.", [package], numbers=["feature-7"]) == []
    assert (
        figures_missing("Text of 17 points, 44 percent of the width.", [package], design=True) == []
    )
    assert figures_missing("Text of 17 points.", [package]) == ["17"]
    assert figures_missing("80 percent of people leave.", ["nothing"], design=True) == ["80"]
    # the number of a record in the package is no figure that would carry anything
    assert figures_missing("After 2 days.", ["S02 One tool, R02"]) == ["2"]


def test_what_counts_as_the_name_of_an_app() -> None:
    known = ["Shedshare shows a tick.", "The shelf is the first screen. My tools"]
    assert names_missing("Like in Toolzapp, the row closes.", known) == ["Toolzapp"]
    assert names_missing("Toolzapp shows a tick.", known) == ["Toolzapp"]
    assert names_missing("Shedshare shows a tick.", known) == []
    assert names_missing("The button shows a tick. Everybody sees it.", known) == []
    assert names_missing('The button says "Like Toolzapp".', known) == []  # words on a button
    assert names_missing("As in iOS, a swipe goes back.", known) == []
    assert names_missing("Then comes Other App.", known, others=["Other App"]) == ["Other App"]


def test_what_says_nothing() -> None:
    assert says_nothing("The design should be clean and modern.")
    assert says_nothing("A great and intuitive user experience!")
    assert not says_nothing("The clear button empties the search field.")
    assert not says_nothing("The list closes.")
    assert not says_nothing('Good: "Saved".')


async def test_the_two_open_checks_work_on_their_own(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    package = package_text(ctx.pack)
    assert loose_figures(book, package) == [] and loose_names(book, package) == []
    assert not any(w in package for w in ctx.pack.words if len(w) > 20)
    _figure(book)
    _name(book)
    assert [p.code for p in loose_figures(book, package)] == ["loose_figure"]
    assert [p.code for p in loose_names(book, package)] == ["loose_name"]
    # sizes in a layout are ours to choose, a figure about people is not
    _sheet(book, "S01").layouts[0].after = [
        "The tile grows by 12 points.",
        "It closes after 33 days.",
    ]
    assert [p.where for p in loose_figures(book, package)][-1] == "S01 layouts[0].after[1]"


def test_every_code_has_its_words() -> None:
    data = checks()
    for code, row in data["codes"].items():
        assert row["says"] and row["taken"], code
    assert set(data["by_code_alone"]) | set(data["holes"]) <= set(data["codes"])


# ------------------------------------------------------------------------------------------------- the one repair


async def test_a_sheet_with_a_problem_is_written_again_once(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    _sheet(state, "F01").steps.append(advice("It keeps the last 45 entries.", "K01"))
    book = await finish(ctx, state)
    [again] = runner.inputs("enhance_sheet.feature")
    assert again.numbers == ["F01"] and "45" in again.orders[0].problems[0]
    assert "PROBLEMS code found" in "\n".join(again.text) and "45 entries" in again.orders[0].draft
    assert not any("45" in x.text for _, x in b.lines_of(_sheet(book, "F01")))
    # the step of the enhanced sheets is not changed by the end of the run
    assert any("45" in x.text for x in _sheet(state, "F01").steps)


async def test_what_stays_wrong_is_taken_out_and_named(tmp_path: Path) -> None:
    def stubborn(inp: WriteIn) -> Any:
        out = mocks.mock_feature(inp)
        out.limits.append(mocks._ours(inp.orders[0], "It keeps the last 45 entries."))
        return out

    runner = Scripted(enhance_sheet__feature=stubborn)
    ctx, state = await run_with(tmp_path, runner)
    _sheet(state, "F01").steps.append(advice("It keeps the last 45 entries.", "K01"))
    book = await finish(ctx, state)
    assert len(runner.inputs("enhance_sheet.feature")) == 1  # one repair, never a second
    assert not any("45" in x.text for _, x in b.lines_of(_sheet(book, "F01")))
    assert any(g.startswith("F01 ") and "a figure that no find carries" in g for g in book.gaps)
    assert not [p for p in check_book(ctx, book) if p.code == "loose_figure"]


async def test_a_worse_second_writing_is_not_taken(tmp_path: Path) -> None:
    def worse(inp: WriteIn) -> Any:
        out = mocks.mock_feature(inp)
        out.steps = [
            mocks._usual(f"After {n} days nothing happens to thing {n}.") for n in (41, 42, 43)
        ]
        return out

    ctx, state = await run_with(tmp_path, Scripted(enhance_sheet__feature=worse))
    before = [x.text for x in _sheet(state, "F01").steps]
    _sheet(state, "F01").steps.append(advice("It keeps the last 45 entries.", "K01"))
    book = await finish(ctx, state)
    assert [x.text for x in _sheet(book, "F01").steps] == before


async def test_a_line_code_can_simply_take_out_costs_no_call(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    _sheet(state, "F01").advice = [usual("The list stays where it is. Make it clean and modern.")]
    book = await finish(ctx, state)
    assert runner.asked == []
    assert [x.text for x in _sheet(book, "F01").advice] == ["The list stays where it is."]


async def test_of_a_sentence_that_stands_twice_the_second_goes(tmp_path: Path) -> None:
    long = "The picture stays where it is until the answer has come."
    ctx, state = await run_with(tmp_path, model=False)
    sheet = _sheet(state, "F01")
    sheet.advice = [usual(f"{long} Then the list opens. {long}")]
    book = await finish(ctx, state)
    assert [x.text for x in _sheet(book, "F01").advice] == [f"{long} Then the list opens."]


async def test_a_broken_quote_takes_its_lines_along(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, Scripted())
    find = state.finds[4]
    find.quote = "These words were never on that page of the maker."
    alone = [x.text for _, x in b.lines_of(state.sheets.features) if x.finds == [find.id]]
    assert alone
    book = await finish(ctx, state)
    assert find.id not in {f.id for f in book.finds}
    left = [x for part in (book.features, book.journeys, book.screens) for _, x in b.lines_of(part)]
    assert not any(find.id in x.finds for x in left)
    assert not set(alone) & {x.text for x in left}
    assert any(g.startswith(f"{find.id} was taken out") for g in book.gaps)
    assert book.counts.finds_kept == len(state.finds) - 1
    assert "unknown_number" not in {p.code for p in check_book(ctx, book)}


async def test_the_look_is_mended_by_code_and_said_so(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, Scripted())
    one, two, three = state.look.directions
    one.typefaces[0].family = "Saira Stencil One"
    two.light.quiet_text = "#C9C2B0"
    three.typefaces = [b.Typeface(family="Nowhere Sans", use="text")]
    book = await finish(ctx, state)
    assert [d.id for d in book.look.directions] == ["D01", "D02"]
    assert [t.family for t in book.look.directions[0].typefaces] == [
        "Inter"
    ]  # the first is not in the list
    assert book.look.directions[1].light.quiet_text != "#C9C2B0"
    assert "contrast" not in {p.code for p in check_book(ctx, book)}
    said = "\n".join(book.gaps)
    assert f"D03 {three.name} was taken out" in said
    assert "a text colour that cannot be read" in said
    assert one.typefaces[0].family == "Saira Stencil One"  # the saved state keeps what was written
    assert book.status == "partial"  # two directions are fewer than three


async def test_a_thin_reference_goes_from_every_screen(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, Scripted())
    thin = next(y for y in state.layouts if y.id == "Y04")
    thin.zones[0].parts = thin.zones[0].parts[:1]
    book = await finish(ctx, state)
    assert "Y04" not in {y.id for y in book.layouts}
    assert not any("Y04" in s.references for s in book.screens)
    known = {y.id: y.app for y in book.layouts}
    for s in book.screens:
        assert len({known[y] for y in s.references}) >= 2 or s.no_reference, s.number
    assert "thin_layout" not in {p.code for p in check_book(ctx, book)}


async def test_an_order_without_a_sheet_is_written_or_named(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path / "a", runner)
    state.sheets.features = [s for s in state.sheets.features if s.number != "F01"]
    book = await finish(ctx, state)
    assert _sheet(book, "F01").steps  # one writing more

    ctx, state = await run_with(tmp_path / "b", None, model=False)
    state.sheets.features = [s for s in state.sheets.features if s.number != "F01"]
    book = await finish(ctx, state)
    [z] = [z for z in book.not_found if "F01" in z.about and z.question]
    assert z.id not in {n.id for n in state.not_found}
    assert book.status == "partial"
    assert any("F01" in g and "nothing was found or written" in g for g in book.gaps)


async def test_a_fallback_and_an_earlier_gap_make_the_book_partial(tmp_path: Path) -> None:
    from mde_research_agent.book.sheets import enhance

    ctx, state = await run_with(tmp_path, Scripted(enhance_sheet__journey=None))
    state.gaps = ["The store search was down."]
    state.sheets = state.sheets.merged(
        await enhance(ctx, state, [o for o in state.orders if o.id == "P01"])
    )
    book = assemble(ctx, state)
    assert book.status == "partial"
    assert book.gaps[0] == "The store search was down."
    assert any(g.startswith("P01: the last writing gave no answer") for g in book.gaps)
    assert book.counts.fallbacks == 1


async def test_a_whole_mock_run_gives_a_book_with_every_part(tmp_path: Path) -> None:
    from mde_research_agent.book.look import write_look, write_summary
    from mde_research_agent.book.sheets import ask_builder, draft, enhance, write_profiles
    from mde_research_agent.domain.book_run import SheetSet

    ctx, state = await run_with(tmp_path)
    state.sheets = SheetSet()
    state.profiles = await write_profiles(ctx, state)
    state.drafts = await draft(ctx, state, state.orders)
    state.builder_first = await ask_builder(ctx, state, state.drafts, state.orders)
    state.sheets = state.drafts.merged(await enhance(ctx, state, state.orders))
    state.look = await write_look(ctx, state)
    state.summary, state.offers = await write_summary(ctx, state)
    book = await finish(ctx, state)
    assert book.status == "complete"
    for part in ("summary", "apps", "features", "journeys", "screens", "layouts", "content", "hints", "offers", "look_ups", "finds", "sources", "orders"):  # fmt: skip
        assert getattr(book, part), part
    assert len(book.look.directions) == 3
    assert all(len(s.layouts) >= 2 for s in book.screens if s.main)
    assert check_book(ctx, book) == []
    assert Book.model_validate_json(book.model_dump_json(by_alias=True)) == book


async def test_a_search_only_run_ends_with_an_honest_book(tmp_path: Path) -> None:
    from mde_research_agent.book.look import write_look, write_summary
    from mde_research_agent.book.sheets import draft, enhance, write_profiles

    ctx, state = await run_with(tmp_path, model=False)
    state.profiles = await write_profiles(ctx, state)
    state.drafts = await draft(ctx, state, state.orders)
    state.sheets = await enhance(ctx, state, state.orders)
    state.look = await write_look(ctx, state)
    state.summary, state.offers = await write_summary(ctx, state)
    book = await finish(ctx, state)
    assert (book.label, book.status) == ("SEARCH-ONLY", "partial")
    assert any("No model wrote this book" in g for g in book.gaps)
    left = {p.code for p in check_book(ctx, book)}
    assert left <= {"few_layouts", "few_directions", "repeated"}


async def test_a_layout_that_nobody_would_read_is_left_out(tmp_path: Path) -> None:
    ctx, state, before = await _book(tmp_path)
    first = before.layouts[0]
    lone = first.model_copy(update={"id": "Y98", "helps": []}, deep=True)
    named = first.model_copy(update={"id": "Y99", "helps": []}, deep=True)
    state.layouts = [*state.layouts, lone, named]
    state.sheets.screens[0].references = [*state.sheets.screens[0].references, "Y99"]
    ids = [y.id for y in assemble(ctx, state).layouts]
    assert "Y99" in ids
    assert "Y98" not in ids


async def test_what_the_developer_still_asks_at_the_end_is_an_open_point_of_its_sheet(
    tmp_path: Path,
) -> None:
    ctx, state, _ = await _book(tmp_path)
    number = state.sheets.screens[0].number
    state.builder_last += [
        BuilderQuestion(
            order=number,
            text="What stands there while it loads?",
            answer_by="spec",
            safe_answer="Three grey shapes.",
        ),
        BuilderQuestion(order=number, text="Who may see it?", answer_by="user"),
    ]
    book = await finish(ctx, state)
    points = {p.question: p for s in book.screens if s.number == number for p in s.open_points}
    assert points["What stands there while it loads?"].belongs_to == "spec"
    assert points["What stands there while it loads?"].until_then == "Three grey shapes."
    assert points["Who may see it?"].belongs_to == "user"
    assert points["Who may see it?"].until_then == ""  # nobody made up a safe answer


# ------------------------------------------------------------------------------- what the first real book taught (no alarm)
def test_a_colour_and_the_day_of_an_example_are_no_figures() -> None:
    assert not figures_missing("Letters in #14263A on #DCE7FB", [""])
    assert not figures_missing("Above it stands “Friday, 15 May”", ["Friday"], design=True)
    assert not figures_missing("Πάνω γράφει «Παρασκευή, 15 Μαΐου»", [""], design=True)
    assert figures_missing("“Friday, 15 May”", [""])  # in a found line the page has to say it
    assert not figures_missing("“You can try again at 14:15.”", [""], design=True)
    assert figures_missing("One can try again at 14:15.", [""], design=True)
    assert not figures_missing("Fields 47 points wide and 56 high", [""], design=True)
    assert not figures_missing("Pale blue (#1D4ED8 at 15 percent on white)", [""], design=True)
    assert figures_missing("15 percent of the flats wait", [""], design=True)
    assert figures_missing("Free until 15 May", [""], design=True)
    assert figures_missing("“Free up to 3 hours before”", [""], design=True)


async def test_a_word_of_the_package_is_not_private_in_the_book(tmp_path: Path) -> None:
    from mde_research_agent.domain.input import PrivateTerm, PrivateTerms

    ctx, _, book = await _book(tmp_path)
    ours = ctx.pack.features[0].name
    ctx.pool.private = PrivateTerms(
        terms=(
            PrivateTerm(kind="address", text=ours),
            PrivateTerm(kind="address", text="Mill Lane"),
        )
    )
    _sheet(book, "S01").advice += [
        advice(f"Show {ours} first."),
        advice("The door in Mill Lane."),
    ]
    assert [p.code for p in check_book(ctx, book)] == ["private"]


async def test_the_same_label_and_the_same_app_text_may_stand_twice(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    words = "The neighbour who asked for this tool"
    for number in ("F01", "S01"):
        sheet = _sheet(book, number)
        sheet.advice += [advice(f"{number} shows “This tool is with somebody else right now.”")]
    path = _sheet(book, "P01")
    path.messages = [
        b.MessageNote(text=f"Text {n}", mark="advice", to=words, when=words) for n in (1, 2)
    ]
    assert "repeated" not in {p.code for p in check_book(ctx, book)}


async def test_a_page_may_be_named_by_its_year(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    find = next(f for f in book.finds if any(q.id == f.page and q.published for q in book.sources))
    year = next(q.published for q in book.sources if q.id == find.page and q.published)
    line = advice(f"A page of {year:%Y} says it too.", find.id)
    _sheet(book, "S01").advice += [line]
    assert not [p for p in check_book(ctx, book) if p.code == "loose_figure"]


def test_a_size_may_be_written_with_a_hyphen() -> None:
    assert not figures_missing("In 28-point letters, 44 points high.", [""], design=True)
    assert figures_missing("In 28-point letters.", [""])


async def test_sentences_that_differ_only_in_the_texts_of_the_app_are_two(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    for number, text in (("F01", "Take it back"), ("S01", "Send it off")):
        line = f"A touch opens the question “{text}?” with the two answers below."
        _sheet(book, number).advice += [advice(line)]
    assert "repeated" not in {p.code for p in check_book(ctx, book)}


async def test_what_one_builds_with_is_no_app(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    book.finds[0].app_name = "Expo Go"
    _sheet(book, "S01").advice += [advice("This map does not run in Expo Go.")]
    assert "loose_name" not in {p.code for p in check_book(ctx, book)}


async def test_every_link_is_opened_once_at_the_end_and_a_dead_one_is_named(tmp_path: Path) -> None:
    from mde_research_agent.book.printer import print_book
    from mde_research_agent.ports.fetch import FetchedPage

    ctx, state, book = await _book(tmp_path)
    dead, asked = book.sources[0].url, list[str]()

    class Site:
        async def fetch(self, url: str) -> FetchedPage:
            asked.append(url)
            if url == book.sources[1].url:
                raise RuntimeError("the network is away")
            gone = url == dead
            return FetchedPage(
                url=url,
                final_url=url,
                text="" if gone else "x",
                reason="not_found" if gone else None,
            )

    ctx.pool.ports.site = Site()
    done = await finish(ctx, state)
    assert sorted(asked) == sorted(q.url for q in done.sources)
    assert [q.url for q in done.sources if q.gone] == [dead]
    assert "no longer opens" in print_book(done).text


async def test_columns_of_a_computer_screen_are_no_overlap(tmp_path: Path) -> None:
    ctx, state, _ = await _book(tmp_path)
    ref = state.layouts[0]
    part = ref.zones[0].parts
    ref.zones = [
        b.Zone(name="Menu, left column", top=0, bottom=100, behaves="fixed", parts=part),
        b.Zone(name="List", top=10, bottom=100, behaves="scrolls", parts=part),
    ]
    ref.idea = "A list beside a menu"
    assert [p.root for p in check_book(ctx, assemble(ctx, state)) if p.code == "zones"] == [ref.id]
    ref.idea = "On a computer: a list beside a menu"
    assert not [p for p in check_book(ctx, assemble(ctx, state)) if p.code == "zones"]
    assert ref.id in [y.id for y in (await finish(ctx, state)).layouts]


async def test_a_repeated_sentence_is_named_as_it_is_written(tmp_path: Path) -> None:
    ctx, _, book = await _book(tmp_path)
    line = "“Not sent yet.” stands under the button until one touches it again."
    book.screens[0].advice = [b.Line(text=line, mark="advice"), b.Line(text=line, mark="advice")]
    [said] = [
        p.text for p in check_book(ctx, book) if p.code == "repeated" and "advice[1]" in p.where
    ]
    assert "“Not sent yet.” stands under the button" in said and "shown" not in said
