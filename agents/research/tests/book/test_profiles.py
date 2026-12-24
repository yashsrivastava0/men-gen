"""Profiles: the model names reviews, code counts them; what no page showed is "not seen"."""

from __future__ import annotations

from datetime import date
from pathlib import Path

from book.test_sheets_doubles import Scripted, run_with

from mde_research_agent.book.sheets import write_profiles
from mde_research_agent.calls.book.profile import FeatureRow, ProfileOut, SectionRow, VoiceRow
from mde_research_agent.calls.book.sheet_answers import Row


def _answer(**parts: object) -> ProfileOut:
    empty = Row(text="", mark="usual")
    return ProfileOut.model_validate({"in_short": empty.model_dump(), **parts})


async def test_reviews_are_counted_by_code_not_by_the_model(tmp_path: Path) -> None:
    out = _answer(
        voices=[
            VoiceRow(side="praise", text="One sees who has it.", reviews=[1, 1, 2, 99, -3]).model_dump(),
            VoiceRow(side="hate", text="Nobody said this.", reviews=[99]).model_dump(),
        ]
    )  # fmt: skip
    ctx, state = await run_with(tmp_path, Scripted(profile=out))
    first = (await write_profiles(ctx, state))[0]
    assert [(p.text, p.reviews, p.mark) for p in first.praise] == [
        ("One sees who has it.", 2, "found")
    ]
    assert first.hate == []  # a point without a review that exists and without a find is no point
    r = first.reviews
    assert (r.read, r.low, r.high) == (4, 2, 2)
    assert (r.first, r.last) == (date(2025, 3, 11), date(2026, 11, 2))
    assert (r.rating, r.ratings) == (state.cast[0].rating, state.cast[0].ratings)


async def test_a_find_quoted_from_a_review_is_linked_and_counted(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path)
    page = next(p for p in ctx.pool.pages(app="X01") if p.kind == "reviews")
    from_reviews = [f for f in state.finds if f.page == page.id]
    assert from_reviews
    find = from_reviews[0]
    out = _answer(voices=[VoiceRow(side="hate", text="It is so.", finds=[find.id]).model_dump()])
    ctx.runner = Scripted(profile=out)  # type: ignore[assignment]
    point = (await write_profiles(ctx, state))[0].hate[0]
    assert find.id in point.finds
    assert point.reviews >= 1


async def test_only_shown_finds_and_no_refused_feature(tmp_path: Path) -> None:
    out = _answer(
        rows=[
            SectionRow(section="menu", text="Shelf stands first.", mark="found", finds=["K07"]).model_dump(),
            SectionRow(section="look", text="I remember it is blue.", mark="usual").model_dump(),
            SectionRow(section="words", text="Of another app.", mark="found", finds=["K10"]).model_dump(),
        ],
        features=[
            FeatureRow(name="Borrow a thing", finds=["K01", "K999"]).model_dump(),
            FeatureRow(name="borrow a thing", finds=["K02"]).model_dump(),
            FeatureRow(name="Ratings of people", finds=["K01"]).model_dump(),
            FeatureRow(name="Without a find", finds=[]).model_dump(),
        ],
        not_seen=["how one deletes an entry", "Ratings of people"],
    )  # fmt: skip
    ctx, state = await run_with(tmp_path, Scripted(profile=out))
    first = (await write_profiles(ctx, state))[0]
    assert [x.finds for x in first.menu] == [["K07"]]
    assert first.look == [] and first.words == []  # a memory of the model, a find of another app
    assert [(f.name, f.finds) for f in first.features] == [("Borrow a thing", ["K01", "K02"])]
    assert "how one deletes an entry" in first.not_seen
    assert "Ratings of people" not in first.not_seen
    assert any("looks" in x for x in first.not_seen)  # the empty part is named by code


async def test_an_app_nobody_could_read_gets_a_profile_without_a_call(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    state.cast = [state.cast[0].model_copy(update={"id": "X09", "name": "Nowhere"})]
    [only] = await write_profiles(ctx, state)
    assert runner.asked == []
    assert only.reviews.read == 0 and len(only.not_seen) == 6


async def test_the_prompt_numbers_the_reviews_and_the_fallback_invents_nothing(
    tmp_path: Path,
) -> None:
    runner = Scripted(profile=None)
    ctx, state = await run_with(tmp_path, runner)
    profiles = await write_profiles(ctx, state)
    text = "\n".join(runner.inputs("profile")[0].text)
    assert "1 | " in text and "stars" in text
    known = {f.id: f.fact for f in state.finds}
    for p in profiles:
        assert p.features == [] and p.in_short is None
        for line in (*p.menu, *p.screens, *p.main_path, *p.look, *p.words, *p.limits):
            assert line.text == known[line.finds[0]]
