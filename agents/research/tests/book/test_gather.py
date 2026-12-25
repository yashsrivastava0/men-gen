"""Step 6: the pool first, then the web; every search and page once, also after a stop; a dead service ends nothing."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from support.book_run import World, open_world, question, titles, with_cast
from support.book_world import BookWorld, WorldSearch

from mde_core.errors import BudgetExceeded
from mde_research_agent.book.context import BookPorts, Evidence
from mde_research_agent.book.gather import DOWN, search_and_read
from mde_research_agent.book.page_kind import (
    app_of,
    kind_of,
    of_another_version,
    page_key,
)
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.reading import passages, question_words
from mde_research_agent.book.searching import desk_of
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book.read_page import ReadPageIn, ReadPageOut, handle
from mde_research_agent.domain.book_work import CastApp, PlannedSearch, Question
from mde_research_agent.ports.search import SearchError


def asked(number: str, orders: list[str], text: str, *queries: str, **more: Any) -> Question:
    searches = [PlannedSearch(query=q, family="help") for q in queries]
    return question(number, orders, text, searches=searches, **more)


def some() -> list[Question]:
    return [
        asked(
            "q001",
            ["F02"],
            "How many tools at a time?",
            "how long can I keep a tool rules",
            wants="rule",
            must=True,
        ),
        asked(
            "q002",
            ["F03"],
            "What if a tool comes back broken?",
            "something is broken report",
            wants="steps",
            must=True,
        ),
        asked(
            "q003",
            ["H01"],
            "What does the camera need?",
            "camera permission documentation",
            wants="build",
        ),
    ]


async def test_searching_reading_checking_and_the_whole_trail(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest", "Pedalpoint")
    new = await search_and_read(world.ctx, ev, some())
    assert new == len(ev.finds) > 0
    notes = {n.id: n for n in desk_of(world.ctx).notes()}
    for n in ev.finds:
        page = ev.page(n.page)
        assert page is not None and n.search in page.found_by and n.question in page.answered
        hit = next(h for h in notes[n.search].hits if h.page == page.id)
        assert hit.used
    assert sum(n.finds for n in notes.values()) == len(ev.finds)
    unused = [h for n in notes.values() for h in n.hits if not h.used]
    assert unused and all(h.why_not for h in unused), "every hit that was not read says why"
    kinds = {x.kind for x in read_trace(world.ctx.folder)}
    assert {"search", "page", "call"} <= kinds


async def test_agencies_and_lists_come_last(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    q = asked("q001", ["F02"], "Sharing tools", "how to build a tool sharing app: borrowing apps")
    await search_and_read(world.ctx, ev, [q])
    assert ev.pages and not {p.kind for p in ev.pages} & {"agency", "list"}


async def test_only_agencies_are_better_than_nothing(tmp_path: Path) -> None:
    web = BookWorld()
    web.pages = {u: p for u, p in web.pages.items() if p.get("kind") == "agency"}
    world = open_world(tmp_path, web=web)
    ev = Evidence()
    await search_and_read(world.ctx, ev, [asked("q001", ["F02"], "Tools", "tool sharing app cost")])
    assert [p.kind for p in ev.pages] == ["agency"]


async def test_a_page_of_the_pool_is_asked_only_what_it_was_not_asked(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    await Pool(world.ctx, ev).read("https://help.toolnest.example/borrow")
    q = question(
        "q001",
        ["F02"],
        "Which button do I touch to borrow a tool, and how many tools at a time?",
        wants="rule",
    )
    assert await search_and_read(world.ctx, ev, [q]) > 0
    assert world.searches == [], "the pool had the answer and the question had no search"
    calls = world.gateway.count("rsch.book.read_page")
    await search_and_read(world.ctx, ev, [q])
    assert world.gateway.count("rsch.book.read_page") == calls


async def test_an_exact_question_goes_to_a_page_that_said_something_else_about_its_order(
    tmp_path: Path,
) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    await Pool(world.ctx, ev).read("https://help.toolnest.example/borrow")
    text = "Which button do I touch to borrow a tool, and how many tools at a time?"
    await search_and_read(world.ctx, ev, [question("q001", ["F02"], text, wants="rule")])
    calls = world.gateway.count("rsch.book.read_page")
    again = question("q002", ["F02"], text, wants="rule")
    await search_and_read(world.ctx, ev, [again])
    assert world.gateway.count("rsch.book.read_page") == calls, (
        "a wide question is answered already"
    )
    exact = again.model_copy(update={"id": "q003", "round": 2})
    await search_and_read(world.ctx, ev, [exact])
    assert world.gateway.count("rsch.book.read_page") == calls + 1


async def test_a_page_of_the_pool_is_asked_when_its_kind_and_a_passage_fit(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    world.ctx.limits.searches = 0
    ev = with_cast(world, "Toolnest")
    await Pool(world.ctx, ev).read("https://help.toolnest.example/borrow")
    text = "Which button do I touch to borrow a tool, and how many tools at a time?"
    official = PlannedSearch(query="button documentation", family="build")
    await search_and_read(world.ctx, ev, [question("q001", ["F02"], text, searches=[official])])
    assert world.gateway.count("rsch.book.read_page") == 0, "a help page is no official paper"
    far = question(
        "q002", ["F02"], "What does the picture of the camera show at night on the wall?"
    )
    await search_and_read(world.ctx, ev, [far])
    assert world.gateway.count("rsch.book.read_page") == 0, "no passage speaks of it"


def test_a_question_in_another_language_is_known_by_its_searches(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    greek = question("q001", ["F02"], "Πόσα εργαλεία μπορεί να δανειστεί κάποιος;")
    query = "maximum tools borrowed at a time limit"
    searched = greek.model_copy(update={"searches": [PlannedSearch(query=query, family="help")]})
    more = question_words(world.ctx, searched) - question_words(world.ctx, greek)
    assert more, "an English page shares these words, and none of the question's own"


async def test_the_extra_searches_are_for_holes_in_main_orders_only(tmp_path: Path) -> None:
    def nothing(_: ReadPageIn) -> ReadPageOut:
        return ReadPageOut(finds=[])

    world = open_world(tmp_path, overrides={"rsch.book.read_page": nothing})
    world.ctx.limits.searches, world.ctx.limits.searches_extra = 4, 1
    world.ctx.limits.gap_rounds = 0
    three = ("borrow tool one", "borrow tool two", "borrow tool three")
    main = asked("q001", ["F02"], "How?", *three, must=True)
    other = asked("q002", ["F04"], "When?", "reminder one", "reminder two", "reminder three")
    await search_and_read(world.ctx, with_cast(world, "Toolnest"), [main, other])
    assert "borrow tool three" in world.searches, "a hole in a must-have"
    assert "reminder three" not in world.searches
    assert len(world.searches) == 5


async def test_the_limits_hold_and_main_questions_go_first(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    limits = world.ctx.limits
    limits.searches, limits.searches_extra, limits.gap_rounds, limits.pages = 3, 0, 0, 2
    rows = [asked(f"q{n:03d}", ["F04"], "When?", f"reminder tool {n}") for n in range(1, 6)]
    rows.append(asked("q006", ["F02"], "How?", "borrow a tool now", must=True))
    ev = with_cast(world, "Toolnest")
    await search_and_read(world.ctx, ev, rows)
    assert len(world.searches) == 3 and world.searches[0] == "borrow a tool now"
    assert len([u for u in world.web.fetcher.fetched if not u.endswith(".png")]) == 2
    said = [x.gives for x in read_trace(world.ctx.folder) if x.kind == "note"]
    assert "6 wanted, 3 left for this round" in said


async def test_pages_are_kept_for_the_gap_rounds(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Shelfwise")
    limits = world.ctx.limits
    limits.pages, limits.gap_rounds = 40, 2
    assert Pool(world.ctx, ev).left() == 40, "outside the rounds the whole limit counts"
    assert [Pool(world.ctx, ev, round=n).left() for n in (1, 2, 3)] == [34, 37, 40]


async def test_the_reserve_answers_when_the_first_service_is_out_of_credits(tmp_path: Path) -> None:
    web = BookWorld()
    reserve_web = BookWorld()
    web.fail = lambda _: SearchError("quota", "402")
    world = open_world(tmp_path, web=web)
    reserve = WorldSearch(reserve_web)
    reserve.name = "reserve"
    world.ctx.ports = BookPorts(web.web, web.store, web.fetcher, reserve)
    ev = with_cast(world, "Toolnest")
    assert await search_and_read(world.ctx, ev, some()) > 0
    assert len(web.web.requests) <= len(some()), "asked no more once it said so"
    assert {n.service for n in desk_of(world.ctx).notes()} == {"reserve"}
    assert DOWN not in world.ctx.notes


async def test_nobody_answers_the_run_goes_on_and_says_so(tmp_path: Path) -> None:
    web = BookWorld(fail=lambda _: SearchError("network", "down"))
    world = open_world(tmp_path, web=web)
    ev = with_cast(world, "Toolnest")
    assert await search_and_read(world.ctx, ev, some()) == 0
    assert world.ctx.notes == [DOWN]
    assert all(n.problem for n in desk_of(world.ctx).notes()) and desk_of(world.ctx).used == 0


async def test_a_private_or_refused_search_never_leaves(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    name = world.ctx.work.app.name
    rows = [
        asked("q001", ["F02"], "a", f"{name} help"),
        asked("q002", ["F02"], "b", "messenger for tools"),
        asked("q003", ["F02"], "c", "market size of tool apps"),
        asked("q004", ["F02"], "d", world.ctx.work.app.sentence),
    ]
    await search_and_read(world.ctx, with_cast(world, "Toolnest"), rows)
    assert world.searches == []
    trace = (tmp_path / "trace.jsonl").read_text(encoding="utf-8")
    assert "search not sent" in trace and f"{name} help" not in trace


def stop_after(n: int) -> dict[str, Any]:
    """A budget that is used up at the n-th page call."""
    left = [n]

    def read(inp: ReadPageIn) -> ReadPageOut | Exception:
        left[0] -= 1
        return handle(inp) if left[0] >= 0 else BudgetExceeded("the budget is used up")

    return {"rsch.book.read_page": read}


async def test_a_stopped_round_goes_on_without_asking_anything_twice(tmp_path: Path) -> None:
    web = BookWorld()
    first = open_world(tmp_path / "run", web=web, overrides=stop_after(2))
    with pytest.raises(BudgetExceeded):
        await search_and_read(first.ctx, with_cast(first, "Toolnest", "Pedalpoint"), some())
    searches, fetched = list(first.searches), list(web.fetcher.fetched)
    assert searches and fetched and first.gateway.count("rsch.book.read_page") > 2

    again = open_world(tmp_path / "run", web=web)
    ev = with_cast(again, "Toolnest", "Pedalpoint")
    assert await search_and_read(again.ctx, ev, some()) > 0
    assert again.searches == searches, "no search is sent twice"
    assert web.fetcher.fetched == fetched, "no page and no picture is fetched twice"
    whole = open_world(tmp_path / "whole")
    other = with_cast(whole, "Toolnest", "Pedalpoint")
    await search_and_read(whole.ctx, other, some())
    assert [n.find for n in ev.finds] == [n.find for n in other.finds], "the same as in one go"
    assert (
        again.gateway.count("rsch.book.read_page") == whole.gateway.count("rsch.book.read_page") - 2
    )
    assert titles(ev.pages) == titles(other.pages)


async def test_a_failed_search_is_tried_again_by_the_next_start(tmp_path: Path) -> None:
    web = BookWorld(fail=lambda _: SearchError("timeout", "slow"))
    first = open_world(tmp_path, web=web)
    await search_and_read(first.ctx, with_cast(first, "Toolnest"), some())
    web.fail = None
    again: World = open_world(tmp_path, web=web)
    ev = with_cast(again, "Toolnest")
    assert await search_and_read(again.ctx, ev, some()) > 0
    ids = [n.id for n in desk_of(again.ctx).notes()]
    assert ids == ["s001", "s002", "s003"], "under the same numbers"


def test_a_long_page_is_cut_to_the_passages_that_fit() -> None:
    filler = "\n\n".join(f"Paragraph {n} speaks about the weather and the sea." for n in range(400))
    page = f"# Loans\n\nStart.\n\n{filler}\n\nThe longest loan of a hedge trimmer is 14 days.\n\n{filler}"
    out = passages(page, {"hedg", "trimmer", "loan"}, chars=3000, window=400)
    assert len(out) <= 3000 and out.startswith("# Loans") and "hedge trimmer is 14 days" in out
    assert "[...]" in out and passages("short", (), chars=100, window=50) == "short"


@pytest.mark.parametrize(
    ("url", "title", "kind"),
    [
        ("https://help.a.example/x", "How do I pay back?", "help"),
        ("https://a.example/support/articles/1", "Loans", "help"),
        ("https://blog.b.example/x", "How to build an app like this: cost and features", "agency"),
        ("https://c.example/p", "The 10 best apps for sharing", "list"),
        ("https://forum.d.example/t/1", "My shed", "people"),
        ("https://docs.e.example/camera", "Camera documentation", "docs"),
        ("https://f.example/p", "Something", "other"),
    ],
)
def test_the_kind_of_a_page(url: str, title: str, kind: str) -> None:
    assert kind_of(url, title) == kind


def test_papers_of_another_version_are_known() -> None:
    for old in ("0.62/access", "versions/v50.0.0/sdk/x", "next/access", "7.x/links", "v5/links"):
        assert of_another_version("docs", f"https://docs.frame.example/{old}"), old
    for current in ("access", "versions/latest/sdk/x", "guides/v1-of-the-api", "2/3"):
        assert not of_another_version("docs", f"https://docs.frame.example/{current}"), current
    assert not of_another_version("help", "https://shed.example/v2/help")


def test_whose_page_it_is_also_on_the_site_of_a_help_service() -> None:
    app = CastApp(
        id="X01", name="Tool Nest", kind="rival", why="", home="https://www.toolnest.example/"
    )
    for url in (
        "https://help.toolnest.example/a",
        "https://toolnest.desk.example/hc/articles/1",
        "https://support.desk.example/tool-nest/en/a",
    ):
        assert app_of([app], url) is app, url
    for other in (
        "https://toolnest.dev/contact",  # another firm with this name
        "https://tool-nest.shop/",  # the same with a hyphen
        "https://solutions.example/toolnest",  # and a page of its builder
    ):
        assert app_of([app], other) is None, other
    assert app_of([app], "https://desk.example/other/en/a", "A review of Tool Nest") is None


def test_a_store_page_is_one_page_in_every_country_and_on_every_device() -> None:
    first = "https://apps.shop.example/us/app/shelf-wise/id6814963900?uo=4"
    assert page_key(first) == page_key("https://apps.shop.example/ye/app/shelf-wise/id6814963900")
    assert page_key("https://play.shop.example/store/apps/details?hl=en&id=com.shelf.wise") == (
        page_key("https://play.shop.example/store/apps/details?id=com.shelf.wise&gl=US")
    )
    reviews = "https://apps.shop.example/us/app/6814963900?platform=iphone&see-all=reviews"
    assert page_key(reviews) != page_key(first)
    assert page_key("https://help.shelfwise.example/a?id=1") != page_key(
        "https://help.shelfwise.example/a?id=2"
    )
