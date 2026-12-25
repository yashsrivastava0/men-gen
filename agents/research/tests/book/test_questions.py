"""Steps 5 and 10: every order is asked about, every search is neutral, short, and may be sent."""

from __future__ import annotations

from pathlib import Path

from support.book_run import export, open_world, with_cast

from mde_research_agent.book.data_files import book_data
from mde_research_agent.book.fill import says
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.question_store import known_questions
from mde_research_agent.book.questions import make_questions
from mde_research_agent.calls.book.questions import (
    QuestionsIn,
    QuestionsOut,
    WrittenQuestion,
    WrittenSearch,
)
from mde_research_agent.domain.book_work import GapQuestion


def written(orders: list[str], *queries: str, family: str = "help") -> WrittenQuestion:
    return WrittenQuestion(
        orders=orders,
        text="What does the button say when the limit is reached?",
        view="goes_wrong",
        wants="state",
        searches=[WrittenSearch(query=q, family=family, language="") for q in queries],
    )


async def test_without_a_model_every_order_gets_questions_with_good_searches(
    tmp_path: Path,
) -> None:
    world = open_world(tmp_path, model=False)
    ctx = world.ctx
    questions = await make_questions(ctx, with_cast(world, "Toolnest", "Borrowbarn"), round=1)
    assert {i for q in questions for i in q.orders} == {o.id for o in ctx.work.orders}
    guard, queries = Guard(ctx.work, ctx.private), []
    for q in questions:
        assert 1 <= len(q.searches) <= ctx.limits.searches_per_question, q.text
        queries += [s.query for s in q.searches]
        for s in q.searches:
            assert not guard.problem(s.query, [ctx.work.order(i) for i in q.orders]), s.query
            assert len(s.query.split()) <= 20 and "{" not in s.query
            assert s.country == "", "there is no default country"
    assert len({q.casefold() for q in queries}) == len(queries), "no search twice"
    assert any(q.startswith("Toolnest ") for q in queries), "a name and one exact thing"
    assert any(q.startswith("Borrowbarn ") for q in queries), "the apps take turns"
    main = [q for q in questions if q.must]
    assert len({q.view for q in main if q.orders == ["F02"]}) == 2, "two points of view"


async def test_a_country_only_where_the_answer_depends_on_it(tmp_path: Path) -> None:
    world = open_world(tmp_path, model=False)
    app = world.ctx.work.app
    app.countries, app.place_open = ["pt"], False
    r01 = world.ctx.work.order("R01")
    assert r01 is not None
    r01.place_matters = True
    questions = await make_questions(world.ctx, with_cast(world, "Toolnest"), round=1)
    with_country = {i for q in questions for s in q.searches if s.country for i in q.orders}
    assert with_country == {"R01"}
    q = next(q for q in questions if q.orders == ["R01"])
    assert all("portugal" in s.query.casefold() and s.country == "pt" for s in q.searches)


async def test_what_the_model_writes_is_checked(tmp_path: Path) -> None:
    app = export()["brief"]["package"]

    def write(inp: QuestionsIn) -> QuestionsOut:
        first = inp.orders[0].id
        return QuestionsOut(
            questions=[
                written([first, "F99"], "limit reached button grey", "limit reached button grey"),
                written(["F99"], "nobody asked"),
                written(
                    [first],
                    "messenger in the shed app",
                    "how many tools at once",
                    family="nonsense",
                ),
            ]
        )

    world = open_world(tmp_path, overrides={"rsch.book.questions": write})
    ctx = world.ctx
    questions = await make_questions(ctx, with_cast(world, "Toolnest"), round=1)
    ids = {o.id for o in ctx.work.orders}
    assert app and all(set(q.orders) <= ids for q in questions)
    queries = [s.query for q in questions for s in q.searches]
    assert "nobody asked" not in queries and not any("messenger" in q for q in queries)
    assert queries.count("limit reached button grey") == 1
    families = set(book_data("search_families")["families"])
    assert {s.family for q in questions for s in q.searches} <= families
    assert {i for q in questions for i in q.orders} == ids, (
        "an order the model forgot gets a plain question"
    )


async def test_the_call_gets_small_groups_and_what_is_known(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    await make_questions(world.ctx, with_cast(world, "Toolnest"), round=1)
    inputs = [i for s, i in world.gateway.calls if s == "rsch.book.questions"]
    assert len(inputs) >= 3
    for inp in inputs:
        assert isinstance(inp, QuestionsIn)
        assert len(inp.orders) <= 6 and "Toolnest" in inp.text and inp.searches >= 2
        assert len(inp.views) == 5 and inp.refused
    room = sum(i.searches for i in inputs if isinstance(i, QuestionsIn))
    assert room <= world.ctx.limits.searches, "all groups together stay inside the limit"


async def test_a_gap_round_asks_only_what_research_can_answer(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    gaps = [
        GapQuestion(
            sheet="S01", question="What does a row show when a tool is in repair?", who="research"
        ),
        GapQuestion(sheet="F02", question="Who decides about the longest loan?", who="user"),
        GapQuestion(
            sheet="H01",
            question="Which permission does the camera need?",
            who="research",
            wants="build",
        ),
    ]
    questions = await make_questions(world.ctx, with_cast(world, "Toolnest"), round=2, gaps=gaps)
    assert {tuple(q.orders) for q in questions} == {("S01",), ("H01",)}
    assert all(q.round == 2 for q in questions)
    camera = next(q for q in questions if q.orders == ["H01"])
    assert all(s.family == "build" and "Toolnest" not in s.query for s in camera.searches)
    assert set(known_questions(world.ctx)) == {q.id for q in questions}
    other = open_world(tmp_path / "other")
    assert await make_questions(other.ctx, with_cast(other), round=2, gaps=gaps[1:2]) == []


async def test_a_round_that_stopped_after_its_questions_goes_on_with_them(tmp_path: Path) -> None:
    gaps = [GapQuestion(sheet="S01", question="What does a row show in repair?", who="research")]
    first = open_world(tmp_path)
    asked = await make_questions(first.ctx, with_cast(first, "Toolnest"), round=2, gaps=gaps)
    again = open_world(tmp_path)  # a new start in the same folder, with fewer searches left
    again.ctx.limits.searches = 1
    assert await make_questions(again.ctx, with_cast(again), round=2, gaps=[]) == asked
    assert again.gateway.count("rsch.book.questions") == 0
    assert again.ctx.numbers.new("q") not in {q.id for q in asked}


def test_a_model_reads_what_the_package_says_and_a_search_does_not(tmp_path: Path) -> None:
    work = open_world(tmp_path).ctx.work
    path = next(o for o in work.orders if o.kind == "path")
    assert says(path).startswith("1. ") and not says(path).endswith(" 2.")
    feature = next(o for o in work.orders if o.kind == "feature")
    assert says(feature) == feature.text.splitlines()[0]
    assert all(len(says(o)) <= 205 for o in work.orders)
    assert all(says(o) not in w for o in work.of("feature", "path") for w in o.search_words)
