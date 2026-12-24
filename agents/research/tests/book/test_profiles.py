"""The profiles: the model says which reviews say something; code counts, dates and quotes."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_writing import context, evidence, example, fill_pages

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import record_problems
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.profiles import read_reviews, write_profiles
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book.profile import ProfileIn, ProfileOut, ProfileRec, ReviewRec


async def _world(tmp_path: Path, answer: Any = None, **more: Any) -> tuple[BookContext, Evidence]:
    overrides = {"rsch.book.profile": answer} if answer else None
    ctx, _ = context(tmp_path, overrides=overrides, **more)
    ev = evidence(example())
    ev.finds = [n for n in ev.finds if n.find.kind not in ("praise", "problem")]
    ev.apps = []
    await fill_pages(ctx, ev)
    return ctx, ev


async def test_every_app_gets_a_profile_and_its_reviews_become_finds(tmp_path: Path) -> None:
    ctx, ev = await _world(tmp_path)
    profiles, new = await write_profiles(ctx, ev)
    assert [p.id for p in profiles] == ["X01", "X02", "X03", "X04"]
    first = profiles[0]
    assert first.reviews_read > 0 and first.reviews_from <= first.reviews_to
    assert first.rating == example().apps[0].rating
    assert first.praised and first.hated and first.sources
    ev.apps, ev.finds = profiles, [*ev.finds, *new]
    known = Known.of_evidence(ctx, ev)
    assert [p for a in profiles for p in record_problems(known, a, a.id, within=a.id)] == []


async def test_code_counts_and_copies_the_quote(tmp_path: Path) -> None:
    def answer(inp: ProfileIn) -> ProfileOut:
        if inp.id != "X01":
            return ProfileOut()
        return ProfileOut(
            reviews=[
                ReviewRec(side="praise", reviews=[1, 2, 2, 99], text="People like it.", helps=["F01", "F77"]),
                ReviewRec(side="hate", reviews=[98], text="A review that does not exist.", helps=[]),
            ]
        )  # fmt: skip

    ctx, ev = await _world(tmp_path, answer)
    profiles, new = await write_profiles(ctx, ev)
    [line] = profiles[0].praised
    material = next(m for m in ev.material if m.app.id == "X01")
    reviews = read_reviews(ctx, ev, material)
    assert (line.count, line.of) == (2, len(reviews)), "each review counts once, unknown ones never"
    assert profiles[0].hated == []
    [note] = new
    assert note.find.quote in {r.text for r in reviews[:2]}
    assert (note.find.kind, note.find.about) == ("praise", ["F01"])
    assert line.rests_on == [note.find.id]


async def test_a_number_that_no_named_review_holds_is_not_written(tmp_path: Path) -> None:
    def answer(inp: ProfileIn) -> ProfileOut:
        text = "The app lost 734 loans."
        return ProfileOut(reviews=[ReviewRec(side="hate", reviews=[1], text=text, helps=[])])

    ctx, ev = await _world(tmp_path, answer)
    profiles, new = await write_profiles(ctx, ev)
    assert new == [] and all(not p.hated for p in profiles)
    assert any("no review it names can be quoted" in t.gives for t in read_trace(ctx.folder))


async def test_a_statement_about_something_refused_is_left_out(tmp_path: Path) -> None:
    def answer(inp: ProfileIn) -> ProfileOut:
        text = "People love the direct messages."
        return ProfileOut(reviews=[ReviewRec(side="praise", reviews=[1], text=text, helps=[])])

    ctx, ev = await _world(tmp_path, answer)
    assert (await write_profiles(ctx, ev))[1] == []


async def test_a_line_needs_a_find_of_this_app(tmp_path: Path) -> None:
    def answer(inp: ProfileIn) -> ProfileOut:
        return ProfileOut(
            lines=[
                ProfileRec(part="limits", rests_on=["K999"], text="Nobody said this."),
                ProfileRec(part="limits", rests_on=["K007"], text="The longest loan is 14 days."),
            ]
        )

    ctx, ev = await _world(tmp_path, answer)
    profiles, _ = await write_profiles(ctx, ev)
    assert [x.rests_on for x in profiles[0].limits] == [["K007"]]
    assert profiles[1].limits == [], "K007 is a find about the first app only"


async def test_without_a_model_a_profile_is_its_finds(tmp_path: Path) -> None:
    ctx, ev = await _world(tmp_path, model=False)
    profiles, new = await write_profiles(ctx, ev)
    assert new == [] and len(profiles) == 4
    facts = {n.find.fact for n in ev.finds}
    parts = ("main_menu", "main_screens", "main_path", "look", "words", "limits", "features")
    said = [x.text for p in profiles for part in parts for x in getattr(p, part)]
    assert said and set(said) <= facts
