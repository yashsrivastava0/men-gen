"""The final checks prove the measure: what is planted is found, what is sound is left alone, and a repair only takes away."""

from __future__ import annotations

from collections import Counter
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from support.book_writing import IN_EXAMPLE, context, evidence, example, fill_pages, work_list
from support.testing import OverrideGateway

from mde_research_agent.book.builder import builder_check
from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import refused_in, strange_names
from mde_research_agent.book.check_numbers import counted, other_units
from mde_research_agent.book.check_parts import repeats, sentences, zone_faults
from mde_research_agent.book.checks import Problem, check_book, repair_book
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.look import write_look
from mde_research_agent.book.profiles import write_profiles
from mde_research_agent.book.sheets import draft_sheets, enhance_sheets
from mde_research_agent.book.summary import write_summary
from mde_research_agent.config import UNTRUSTED_CHARS
from mde_research_agent.domain.book import (
    MUST_STATES,
    BookAbout,
    Line,
    Offer,
    ResearchBook,
    StateLine,
    Zone,
)
from mde_research_agent.domain.book_lines import all_lines


def _world(tmp_path: Path, **more: Any) -> tuple[BookContext, Evidence, ResearchBook]:
    book = example()
    ctx, _ = context(tmp_path, work_list(IN_EXAMPLE), **more)
    return ctx, evidence(book), book


def _with_line(book: ResearchBook, line: Line, part: str = "limits") -> ResearchBook:
    """The line planted at the end of a list of the first feature sheet."""
    first = book.features[0]
    changed = first.model_copy(update={part: [*getattr(first, part), line]})
    return book.model_copy(update={"features": [changed, *book.features[1:]]})


def _rules(problems: list[Problem]) -> set[str]:
    return {p.rule for p in problems}


def test_the_example_book_has_no_problem(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path)
    assert check_book(ctx, ev, book) == []


def _found(text: str, *rests_on: str) -> Line:
    return Line(text=text, mark="found", rests_on=list(rests_on))


# --------------------------------------------------------------------------------------- the three planted inventions


PLANTED = {
    "an invented number": (_found("A tool can be kept for up to 45 days.", "K007"), "number", "45"),
    "a number with a wrong unit": (
        _found("A tool can be kept for 14 weeks.", "K007"),
        "number",
        "14",
    ),
    "a number in words": (
        _found("A household keeps a tool for eleven days.", "K007"),
        "number",
        "eleven",
    ),
    "an app nobody looked at": (
        _found("Tools that are in come first, like in Hammerhive.", "K003"),
        "app_name",
        "Hammerhive",
    ),
    "an app the find is not about": (
        _found("Borrowbarn puts tools that are in first.", "K003"),
        "app_name",
        "Borrowbarn",
    ),
    "a refused feature": (
        Line(
            text="A chat between households helps to find the tool.",
            mark="advice",
            rests_on=["F01"],
        ),
        "refused",
        "Chat between households",
    ),
    "a refused feature by another name": (
        Line(text="Put a message button beside the tool.", mark="advice", rests_on=["F01"]),
        "refused",
        "message button",
    ),
}


@pytest.mark.parametrize(("line", "rule", "named"), PLANTED.values(), ids=PLANTED.keys())
async def test_a_planted_invention_is_found_and_taken_out(
    tmp_path: Path, line: Line, rule: str, named: str
) -> None:
    ctx, ev, book = _world(tmp_path)
    bad = _with_line(book, line)
    problems = check_book(ctx, ev, bad)
    assert [(p.address, p.rule) for p in problems] == [
        (f"F01.limits.{len(bad.features[0].limits)}", rule)
    ]
    assert named.casefold() in problems[0].note.casefold()
    ctx, ev, _ = _world(tmp_path / "again", model=False)
    fixed = await repair_book(ctx, ev, bad, problems)
    assert fixed == book, "exactly the planted line is gone, and nothing stands in its place"


# ------------------------------------------------------------------------------------------------------ the marks


@pytest.mark.parametrize(
    ("line", "rule"),
    [
        (_found("The tool shows its day of return.", "K999"), "unknown_number"),
        (_found("The tool shows its day of return.", "F01"), "found_without_find"),
        (_found("The tool shows its day of return."), "found_without_find"),
        (Line(text="Grey shapes stand where the tools will be.", mark="usual", rests_on=["K001"]), "usual_with_number"),
        (Line(text="Grey shapes stand for 800 ms where the tools will be.", mark="usual"), "number"),
        (Line(text="Put the tools that are in first.", mark="advice"), "advice_on_nothing"),
        (Line(text="The tool shows its day of return.", mark="package", rests_on=["K001"]), "package_without_number"),
        (Line(text="A tool may stay away for 93 days.", mark="package", rests_on=["F01"]), "number"),
        (Line(text="Make everything easy to use and pleasant to look at.", mark="usual"), "fits_any_app"),
        (Line(text="Make sure that the design is consistent across all platforms.", mark="usual"), "fits_any_app"),
        (Line(text="Put the most important button where the thumb is.", mark="advice", rests_on=["S01"]), "fits_any_app"),
    ],
)  # fmt: skip
def test_a_line_keeps_to_its_mark(tmp_path: Path, line: Line, rule: str) -> None:
    ctx, ev, book = _world(tmp_path)
    assert rule in _rules(check_book(ctx, ev, _with_line(book, line)))


@pytest.mark.parametrize(
    "line",
    [
        _found("The longest loan is 14 days.", "K007"),
        Line(text="Three touches lead to a tool: search, row, button.", mark="advice", rests_on=["K002"]),
        Line(text="There is no chat between households, so the tool names its keeper.", mark="advice", rests_on=["F01"]),
        Line(text="Pulling the list down loads it again; a small wheel turns until that is done.", mark="usual"),
        Line(text="The keyboard covers the lower half, so the button moves above it.", mark="usual"),
        Line(text="On S01 the tools stand in one list.", mark="advice", rests_on=["S01"]),
    ],
)  # fmt: skip
def test_ways_of_speaking_are_no_inventions(tmp_path: Path, line: Line) -> None:
    ctx, ev, book = _world(tmp_path)
    assert check_book(ctx, ev, _with_line(book, line)) == []


# ------------------------------------------------------------------------------------------------------ whole parts


def test_a_sheet_does_not_prove_its_own_inventions(tmp_path: Path) -> None:
    """An advice that names its own sheet, or a sheet that names the invented thing twice, is no evidence."""
    ctx, ev, book = _world(tmp_path)
    once = _with_line(book, _found("A tool can be kept for 45 days, like in Hammerhive.", "K007"))
    advice = Line(
        text="Hammerhive shows 45 days beside the tool, so do the same.",
        mark="advice",
        rests_on=["F01"],
    )
    problems = check_book(ctx, ev, _with_line(once, advice, "advice"))
    assert Counter(p.rule for p in problems) == {"number": 2, "app_name": 2}


def test_numbers_of_records_and_colours_are_no_evidence_for_a_number(tmp_path: Path) -> None:
    """The package has a rule R04 and the colour #5A665D: neither allows "04 days" or "665 tools"."""
    ctx, ev, book = _world(tmp_path)
    known = Known.of_book(ctx, book)
    assert not {"04", "665", "98"} & {f.raw for f in known.figures_of("")}
    line = Line(text="The shed holds 665 tools.", mark="advice", rests_on=["F01"])
    assert "number" in _rules(check_book(ctx, ev, _with_line(book, line)))


def _with_screen(book: ResearchBook, **changes: Any) -> ResearchBook:
    return book.model_copy(update={"screens": [book.screens[0].model_copy(update=changes)]})


async def test_what_is_missing_becomes_a_word_that_it_was_not_found(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path, model=False)
    screen = book.screens[0]
    states = [s for s in screen.states if s.state != "offline"]
    bad = _with_screen(book, states=states, our_layouts=[], layout_refs=screen.layout_refs[:1])
    bad = bad.model_copy(update={"answers": []})
    problems = check_book(ctx, ev, bad)
    assert _rules(problems) >= {"state_missing", "few_layouts", "no_sheet"}
    fixed = await repair_book(ctx, ev, bad, problems)
    assert check_book(ctx, ev, fixed) == []
    new = [z for z in fixed.not_found if z not in book.not_found]
    assert {i for z in new for i in z.about} == {"S01", "L01"}
    assert set(fixed.screens[0].not_found) >= {z.id for z in new if "S01" in z.about}
    assert len({z.id for z in fixed.not_found}) == len(fixed.not_found)


@pytest.mark.parametrize(
    ("zones", "whole", "said"),
    [
        ([(0, 40), (40, 100)], True, ""),
        ([(0, 40), (50, 100)], True, "nothing is said"),
        ([(0, 40), (50, 100)], False, ""),
        ([(0, 60), (40, 100)], False, "above the end"),
        ([(0, 40), (40, 80)], True, "below 80"),
        ([(0, 0), (0, 100)], True, "no height"),
        ([], False, "no zones"),
    ],
)
def test_zones_run_from_top_to_bottom(zones: list[tuple[int, int]], whole: bool, said: str) -> None:
    made = [Zone(name=f"z{n}", from_pct=a, to_pct=b) for n, (a, b) in enumerate(zones)]
    fault = zone_faults(made, whole=whole)
    assert (said in fault) if said else fault == ""


async def test_a_palette_nobody_can_read_loses_its_direction(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path, model=False)
    d = book.look.directions[0]
    pale = d.model_copy(
        update={"id": "D09", "light": d.light.model_copy(update={"text": "#DDDDDD"})}
    )
    look = book.look.model_copy(update={"directions": [d, pale]})
    bad = book.model_copy(update={"look": look})
    problems = check_book(ctx, ev, bad)
    assert {(p.address, p.rule) for p in problems} == {("D09", "palette")}
    assert (await repair_book(ctx, ev, bad, problems)).look == book.look


def test_a_dark_palette_is_a_problem_when_the_user_refused_it(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path)
    d = book.look.directions[0]
    look = book.look.model_copy(update={"directions": [d.model_copy(update={"dark": d.light})]})
    problems = check_book(ctx, ev, book.model_copy(update={"look": look}))
    assert [(p.address, p.rule) for p in problems] == [(d.id, "direction")]


def test_an_offer_we_have_already_is_no_offer(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path)
    offer = Offer(
        id="E90", kind="feature", title="Borrow a tool", text="The longest loan is 14 days.",
        mark="found", rests_on=["K007"],
    )  # fmt: skip
    problems = check_book(ctx, ev, book.model_copy(update={"offers": [*book.offers, offer]}))
    assert ("E90", "offer_is_there") in {(p.address, p.rule) for p in problems}


def test_a_sentence_told_twice_is_found_but_a_must_state_is_not(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path)
    line = Line(text="The shed keeper sees every tool that is out, with its day.", mark="usual")
    twice = _with_line(_with_line(book, line, "limits"), line, "goes_wrong")
    assert len(repeats(sentences(twice))) == 1
    state = StateLine(
        text="The shed has no tools yet, says one sentence there.", mark="usual", state="empty"
    )
    more = _with_screen(book, states=[*book.screens[0].states, state])
    first = more.features[0].model_copy(update={"states": [*more.features[0].states, state]})
    assert not repeats(sentences(more.model_copy(update={"features": [first, *more.features[1:]]})))
    del ctx, ev


async def test_a_wrong_line_is_put_right_and_its_sheet_is_not_written_again(tmp_path: Path) -> None:
    book = example()
    ctx, gateway = context(tmp_path, work_list(IN_EXAMPLE))
    ev = evidence(book)
    bad = _with_line(book, _found("A tool can be kept for up to 45 days.", "K007"))
    fixed = await repair_book(ctx, ev, bad, check_book(ctx, ev, bad))
    asked: list[Any] = [i for c, i in gateway.calls if c == "rsch.book.mend"]
    assert [[s.id for s in i.sheets] for i in asked] == [["F01"]]
    assert "45" in asked[0].sheets[0].wrong[0]
    assert "K007" in [f.id for f in asked[0].sheets[0].finds], "what the wrong line rests on"
    assert not [c for c, _ in gateway.calls if c.startswith("rsch.book.enhance_sheet.")]
    assert check_book(ctx, ev, fixed) == []
    assert fixed.screens == book.screens, "sheets without a problem are not touched"


async def test_a_sheet_that_lacks_a_part_is_written_again_once_with_the_part_named(
    tmp_path: Path,
) -> None:
    book = example()
    ctx, gateway = context(tmp_path, work_list(IN_EXAMPLE))
    ev = evidence(book)
    screen = next(s for s in book.screens if s.main)
    state = next(x.state for x in screen.states if x.state in MUST_STATES)
    bad = book.model_copy(
        update={
            "screens": [
                s.model_copy(update={"states": [x for x in s.states if x.state != state]})
                if s.id == screen.id
                else s
                for s in book.screens
            ]
        }
    )
    fixed = await repair_book(ctx, ev, bad, check_book(ctx, ev, bad))
    asked: list[Any] = [i for c, i in gateway.calls if c.startswith("rsch.book.enhance_sheet.")]
    assert [[j.id for j in i.jobs] for i in asked] == [[screen.id]]
    assert state in asked[0].jobs[0].wrong[0]
    assert not [c for c, _ in gateway.calls if c == "rsch.book.mend"]
    assert check_book(ctx, ev, fixed) == []


# ---------------------------------------------------------------------------- the whole writing half on the mock package


async def _whole_run(
    tmp_path: Path, **more: Any
) -> tuple[BookContext, Evidence, ResearchBook, OverrideGateway]:
    ctx, gateway = context(tmp_path, **more)
    ev = evidence(example())
    ev.finds = [n for n in ev.finds if n.find.kind not in ("praise", "problem")]
    late = [n for n in ev.finds if n.find.id in ("K021", "K022", "K025")]
    ev.finds = [n for n in ev.finds if n not in late]
    await fill_pages(ctx, ev)
    ev.apps, new = await write_profiles(ctx, ev)
    ev.finds += new
    draft = await draft_sheets(ctx, ev)
    ev.gaps = await builder_check(ctx, ev, draft, round=1)
    ev.finds += [
        n.model_copy(update={"find": n.find.model_copy(update={"round": 2})}) for n in late
    ]
    sheets = await enhance_sheets(ctx, ev, draft, ev.gaps)
    sheets.look = await write_look(ctx, ev)
    lines, offers = await write_summary(ctx, ev, sheets)
    about = BookAbout(
        run_id="r",
        label="mock",
        status="complete",
        made_on="2026-12-24",
        app=ctx.work.app.sentence,
        size="small",
    )
    book = ResearchBook(
        about=about, summary=lines, apps=ev.apps, must_have=ev.must_have, features=sheets.features,
        paths=sheets.paths, screens=sheets.screens, layouts=ev.layouts, look=sheets.look,
        content=sheets.content, build_hints=sheets.build_hints, answers=sheets.answers,
        figure_checks=sheets.figure_checks, offers=offers, finds=[n.find for n in ev.finds],
        sources=ev.sources(),
    )  # fmt: skip
    return ctx, ev, book, gateway


async def test_the_whole_writing_half_on_the_mock_package(tmp_path: Path) -> None:
    ctx, ev, book, gateway = await _whole_run(tmp_path)
    count = Counter(c.removeprefix("rsch.book.").partition(".")[0] for c, _ in gateway.calls)
    assert count == {"profile": 4, "write_sheet": 12, "builder_check": 3, "enhance_sheet": 11, "look": 1, "summary": 1}  # fmt: skip
    assert max(len(i.text) for _, i in gateway.calls) < UNTRUSTED_CHARS * 0.8  # type: ignore[attr-defined]
    problems = check_book(ctx, ev, book)
    assert _rules(problems) <= {"few_layout_refs"}, "only what the made-up web does not have"
    fixed = await repair_book(ctx, ev, book, problems)
    assert check_book(ctx, ev, fixed) == []
    assert len([*all_lines(fixed)]) == len([*all_lines(book)]), "no line was lost"
    assert len(gateway.calls) == sum(count.values()) == 32, "nothing to write again"
    assert ResearchBook.model_validate_json(fixed.model_dump_json(by_alias=True)) == fixed


async def test_the_whole_writing_half_without_a_model_is_thin_but_true(tmp_path: Path) -> None:
    ctx, ev, book, gateway = await _whole_run(tmp_path, model=False)
    assert gateway.calls == []
    fixed = await repair_book(ctx, ev, book, check_book(ctx, ev, book))
    assert check_book(ctx, ev, fixed) == []
    assert {line.mark for _, line in all_lines(fixed)} <= {"found", "usual", "advice"}
    assert not any(
        line.mark == "advice" and not isinstance(line, Offer) for _, line in all_lines(fixed)
    )
    assert fixed.not_found, "it says itself what is missing"


def test_a_line_speaks_of_a_refused_thing_only_with_the_same_word(tmp_path: Path) -> None:
    ctx, _, book = _world(tmp_path)
    known = replace(Known.of_book(ctx, book), stop=("Comments", "Payment"))
    assert refused_in(known, "The reminder comes 30 minutes before the slot.") == ""
    assert refused_in(known, "Neighbours comment on a booking.") == "Comments"
    assert refused_in(known, "The person pays with a card.") == "Payment"
    assert refused_in(known, "There is no payment in this app.") == ""


def test_a_date_counts_nothing_and_a_record_number_is_no_name(tmp_path: Path) -> None:
    ctx, _, book = _world(tmp_path)
    known = Known.of_book(ctx, book)
    assert not other_units(["Seen there (2026-12-25); times stand on the left."], [])
    assert counted("Published 2026-12-25, 3 days later") == counted("Published ; 3 days later")
    assert strange_names(known, "It is done like K001 shows.") == []
    assert strange_names(known, "It is done like Zorbello shows.") == ["Zorbello"]


def test_a_package_in_another_language_is_compared_in_the_language_of_the_sheets(
    tmp_path: Path,
) -> None:
    """The package says "τρεις εβδομάδες" and "ποδήλατο", the sheet "weeks" and "bicycle": neither is an invention."""
    ctx, ev, book = _world(tmp_path)
    app = ctx.work.app.model_copy(update={"languages": ["el"]})
    order = ctx.work.orders[0]
    work = ctx.work.model_copy(
        update={
            "app": app,
            "orders": [
                order.model_copy(update={"text": "Κάθε ποδήλατο φαίνεται για 6 εβδομάδες."}),
                *ctx.work.orders[1:],
            ],
        }
    )
    greek = replace(ctx, work=work)
    about_all = Line(text="Each bicycle is shown for 6 weeks.", mark="package", rests_on=[order.id])
    idea = Line(
        text="Somebody polishing a bicycle hardly ever complains about dust and rust.",
        mark="advice",
        rests_on=[order.id],
    )
    with_both = _with_line(_with_line(book, about_all), idea)
    ours = {"number", "fits_any_app"}
    assert not _rules(check_book(greek, ev, with_both)) & ours
    assert "fits_any_app" in _rules(check_book(greek, ev, _with_line(book, idea))), (
        "the thing must be told by a line that rests on the package"
    )
    wrong = Line(text="Each bicycle is shown for 6 days.", mark="package", rests_on=[order.id])
    assert "number" not in _rules(check_book(greek, ev, _with_line(book, wrong))), (
        "in doubt nothing is refused"
    )


def test_titles_name_no_app(tmp_path: Path) -> None:
    ctx, _, book = _world(tmp_path)
    known = Known.of_book(ctx, book)
    assert strange_names(known, "Folding groups with a count") == []
    assert strange_names(known, "Tonight's page") == []
    assert strange_names(known, "Hammerhive groups the tools by shed.") == ["Hammerhive"]


def test_a_direction_may_name_its_own_typeface_in_its_words(tmp_path: Path) -> None:
    ctx, ev, book = _world(tmp_path)
    d = book.look.directions[0]
    letters = d.typefaces[0].model_copy(update={"family": "Zorbello Serif"})
    named = d.model_copy(
        update={
            "typefaces": [letters, *d.typefaces[1:]],
            "motion": "Headlines in Zorbello slide in.",
        }
    )
    strange = d.model_copy(update={"motion": "Headlines in Zorbello slide in."})

    def rules(direction: Any) -> set[str]:
        look = book.look.model_copy(update={"directions": [direction, *book.look.directions[1:]]})
        return _rules(check_book(ctx, ev, book.model_copy(update={"look": look})))

    assert rules(named) == set()
    assert rules(strange) == {"app_name"}
