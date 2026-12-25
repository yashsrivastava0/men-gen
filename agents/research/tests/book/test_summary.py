"""The first page and the offers: chosen from what stands in the sheets, cut and dated by code."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_writing import IN_EXAMPLE, context, evidence, example, fill_pages, work_list

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheets import draft_sheets
from mde_research_agent.book.summary import write_summary
from mde_research_agent.calls.book.summary import OfferRec, SummaryIn, SummaryLine, SummaryOut
from mde_research_agent.domain.book import Line, MustHaveRow, Offer


async def _run(
    tmp_path: Path, answer: Any = None, table: list[MustHaveRow] | None = None, **more: Any
) -> tuple[BookContext, list[Line], list[Offer], SummaryIn]:
    overrides = {"rsch.book.summary": answer} if answer else None
    ctx, gateway = context(tmp_path, overrides=overrides, **more)
    ev: Evidence = evidence(example())
    if table is not None:
        ev.must_have = table
    await fill_pages(ctx, ev)
    sheets: Sheets = await draft_sheets(ctx, ev)
    lines, offers = await write_summary(ctx, ev, sheets)
    seen = [i for _, i in gateway.calls if isinstance(i, SummaryIn)]
    return ctx, lines, offers, seen[0] if seen else SummaryIn(about="", lines=0, offers=0)


def _row(feature: str, ours: Any = "missing", level: Any = "must") -> MustHaveRow:
    return MustHaveRow(
        feature=feature,
        level=level,
        seen_in=["X01", "X02", "X03"],
        not_seen_in=["X04"],
        of=4,
        ours=ours,
        finds=["K014"],
    )


def _offer(
    kind: Any, title: str, text: str, rests_on: list[str], about: list[str] | None = None
) -> OfferRec:
    return OfferRec(
        kind=kind, title=title, about=about or [], rests_on=rests_on, mark="found", text=text
    )


async def test_at_most_five_lines_and_every_one_rests_on_something(tmp_path: Path) -> None:
    ctx, lines, _, inp = await _run(tmp_path)
    assert 1 <= len(lines) <= 5 and all(x.rests_on for x in lines)
    assert {s.sheet for s in inp.said if s.main} >= {"F01", "S01", "P01"}
    assert len(inp.text) < 100_000 and ctx.notes == []


async def test_what_others_have_and_we_miss_is_offered_with_its_count(tmp_path: Path) -> None:
    table = [
        _row("A map of the shelves"),
        _row("Chat", ours="refused"),
        _row("A rare thing", level="special"),
    ]
    _, _, offers, inp = await _run(tmp_path, table=table)
    assert [m.feature for m in inp.missing] == ["A map of the shelves", "A rare thing"]
    features = [o for o in offers if o.kind == "feature"]
    assert [o.title for o in features] == ["A map of the shelves"]
    assert "3 of 4" in features[0].text


async def test_never_more_offers_than_allowed_nothing_refused_nothing_we_have(
    tmp_path: Path,
) -> None:
    def many(inp: SummaryIn) -> SummaryOut:
        names = [
            "Lamp list",
            "River view",
            "Stone row",
            "Cloud page",
            "Horse sign",
            "Paper note",
            "Glass wall",
            "Wheel tab",
            "Bread icon",
        ]
        return SummaryOut(
            offers=[
                _offer("feature", "Chat between households", "People ask each other.", ["K014"]),
                _offer("feature", "Borrow a tool", "Everybody does it.", ["K006"]),
                *[
                    _offer("feature", n, "A thing is borrowed by scanning its code.", ["K014"])
                    for n in names
                ],
            ]
        )

    ctx, _, offers, _ = await _run(tmp_path, many)
    assert len(offers) == ctx.limits.offers
    assert not {"Chat between households", "Borrow a tool"} & {o.title for o in offers}
    assert len({o.id for o in offers}) == len(offers)


async def test_what_the_user_wants_later_is_named_as_later(tmp_path: Path) -> None:
    def later(inp: SummaryIn) -> SummaryOut:
        return SummaryOut(
            offers=[
                _offer(
                    "feature",
                    "Reserve a tool for later",
                    "Seen in one of the tool libraries.",
                    ["K021"],
                )
            ]
        )

    _, _, [offer], _ = await _run(tmp_path, later)
    assert "later" in offer.text and offer.text != "Seen in one of the tool libraries."


async def test_a_guess_that_looks_wrong_comes_with_its_evidence(tmp_path: Path) -> None:
    _, _, offers, _ = await _run(tmp_path)
    [guess] = [o for o in offers if o.kind == "guess"]
    assert guess.about == ["R02"] and guess.rests_on and "5 tools" in guess.text


async def test_two_guesses_that_look_wrong_are_two_warnings(tmp_path: Path) -> None:
    def both(inp: SummaryIn) -> SummaryOut:
        rows = [("R01", "K021", "7 days"), ("R02", "K022", "5 tools"), ("R02", "K022", "5 tools")]
        return SummaryOut(
            offers=[
                _offer(
                    "guess", f"{i} looks different elsewhere", f"Elsewhere it is {what}.", [k], [i]
                )
                for i, k, what in rows
            ]
        )

    _, _, offers, _ = await _run(tmp_path, both)
    assert [o.about for o in offers] == [["R01"], ["R02"]]


async def test_a_warning_about_a_guess_that_fits_is_left_out(tmp_path: Path) -> None:
    def alarms(inp: SummaryIn) -> SummaryOut:
        return SummaryOut(
            offers=[
                _offer(
                    "guess", "The tool is wrong", "The longest loan is 14 days.", ["K007"], ["F01"]
                )
            ]
        )

    assert (await _run(tmp_path, alarms))[2] == []


async def test_two_sources_that_disagree_stand_there_with_their_dates(tmp_path: Path) -> None:
    text = "One app lends a tool for 14 days, the other for 7 days."

    def disagree(inp: SummaryIn) -> SummaryOut:
        return SummaryOut(
            offers=[
                _offer("contradiction", "How long a loan is", text, ["K007", "K015"]),
                _offer(
                    "contradiction", "One source only", "The longest loan is 14 days.", ["K007"]
                ),
            ]
        )

    _, _, offers, _ = await _run(tmp_path, disagree)
    assert [o.title for o in offers] == ["How long a loan is"]
    assert "2026-08-04" in offers[0].text and "2026-03-02" in offers[0].text


async def test_an_invented_number_on_the_first_page_is_left_out(tmp_path: Path) -> None:
    def invents(inp: SummaryIn) -> SummaryOut:
        return SummaryOut(
            lines=[
                SummaryLine(rests_on=["K007"], mark="found", text="Tools come back after 83 days."),
                SummaryLine(rests_on=["K007"], mark="found", text="The longest loan is 14 days."),
            ]
        )

    _, lines, _, _ = await _run(tmp_path, invents)
    assert [x.text for x in lines] == ["The longest loan is 14 days."]


async def test_without_a_model_the_first_page_repeats_only_what_the_sheets_say(
    tmp_path: Path,
) -> None:
    _, lines, offers, _ = await _run(tmp_path, model=False)
    facts = [n.find.fact for n in evidence(example()).finds]
    assert lines and all(any(x.text.endswith(f) for f in facts) for x in lines)
    assert all(o.kind != "contradiction" for o in offers)


async def test_an_offer_can_tell_who_has_it_and_how_it_is_there(tmp_path: Path) -> None:
    """The apps are named with their numbers, and the finds behind a missing feature are shown, not only their numbers."""
    ev = evidence(example())
    ctx, gateway = context(tmp_path, work_list(IN_EXAMPLE))
    book = example()
    await write_summary(ctx, ev, Sheets(features=book.features, screens=book.screens))
    asked: Any = next(i for c, i in gateway.calls if c == "rsch.book.summary")
    missing = [r for r in ev.must_have if r.ours in ("missing", "later")]
    assert missing and len(asked.missing) == len(missing)
    for row in missing:
        for x in row.seen_in:
            assert f"{x} {ev.app_name(x)}" in asked.text
        assert set(row.finds) <= {f.id for f in asked.finds}
    known = {n.find.id for n in ev.finds}
    told = {k for x in asked.said for k in x.rests_on} & known
    assert told and told <= {f.id for f in asked.finds}, "what a line rests on can be read here"
