"""Step 3: every app is taken apart from its own pages: help centre, site, store page, reviews, design stories."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import BookWorld

from mde_research_agent.book import apps
from mde_research_agent.book.cast import choose_cast
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.orders import make_orders
from mde_research_agent.book.quoting import quote_on_page
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.ports.search import SearchRequest

HELP = "https://help.shedshare.example"


async def taken_apart(
    folder: Path, world: BookWorld | None = None, **more: Any
) -> tuple[BookContext, BookState]:
    ctx = open_run(folder, world=world, **more)
    state = BookState()
    state.orders, state.stop = make_orders(ctx)
    await choose_cast(ctx, state)
    await apps.take_apart(ctx, state)
    return ctx, state


async def test_the_help_centre_is_followed_and_never_left(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx, _state = await taken_apart(tmp_path, world)
    helps = {p.url for p in ctx.pool.pages(app="X01") if p.kind == "help"}
    assert helps == {f"{HELP}/", *(f"{HELP}/{x}" for x in ("borrow-a-tool", "bring-back", "late", "shelf"))}  # fmt: skip
    assert not [u for u in world.fetched if "elsewhere.example" in u]
    assert all(p.app for p in ctx.pool.pages() if p.kind == "help")


async def test_every_find_of_an_app_carries_words_that_stand_on_its_page(tmp_path: Path) -> None:
    ctx, state = await taken_apart(tmp_path)
    mine = [f for f in state.finds if f.app == "X01"]
    assert mine
    for f in state.finds:
        assert quote_on_page(f.quote, ctx.pool.text(f.page))
        assert f.orders and set(f.orders) <= {o.id for o in state.orders}
    assert [f.id for f in state.finds] == [f"K{n:02d}" for n in range(1, len(state.finds) + 1)]


async def test_profiles_and_layouts_are_written_from_the_same_pages(tmp_path: Path) -> None:
    _, state = await taken_apart(tmp_path)
    assert [p.id for p in state.profiles] == [a.id for a in state.cast]
    assert state.layouts


async def test_empty_blocked_and_missing_pages_are_passed_over(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    world.add_page(f"{HELP}/late", "", title="When a tool is late")
    world.add_page(f"{HELP}/shelf", "x", title="Read the shelf", reason="blocked")
    ctx, state = await taken_apart(tmp_path, world)
    read = {p.url for p in ctx.pool.pages(app="X01")}
    assert f"{HELP}/borrow-a-tool" in read and f"{HELP}/late" not in read
    assert [f for f in state.finds if f.app == "X01"]


async def test_one_app_that_fails_is_named_and_the_others_go_on(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = apps.pages_of

    async def pages_of(ctx: Any, app: Any, orders: Any, room: int) -> None:
        if app.name == "Shelfmark":
            raise RuntimeError("the page could not be taken apart")
        await real(ctx, app, orders, room)

    monkeypatch.setattr(apps, "pages_of", pages_of)
    _, state = await taken_apart(tmp_path)
    assert state.gaps == ["The pages of Shelfmark could not be finished (RuntimeError)."]
    assert {f.app for f in state.finds} >= {"X01"}
    assert len(state.profiles) == len(state.cast)


async def test_a_help_centre_without_links_is_searched_inside(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    world.add_page(f"{HELP}/", "Shedshare Help. Search our articles about tools.", title="Shedshare Help")  # fmt: skip
    ctx, _ = await taken_apart(tmp_path, world)
    inside = [r for r in world.searches if r.domains == ("help.shedshare.example",)]
    assert inside and all(r.domain_mode == "restrict" for r in inside)
    assert len([p for p in ctx.pool.pages(app="X01") if p.kind == "help"]) >= 4


async def test_the_shelves_of_a_help_centre_lead_to_its_articles(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    shelf = f"{HELP}/en/collections/7-lending"
    world.add_page(f"{HELP}/", "Shedshare Help", title="Shedshare Help",
                   links=[(f"{HELP}/en/", "Home"), (shelf, "Borrow tools 12 articles")])  # fmt: skip
    world.add_page(shelf, "Lending", title="Lending",
                   links=[(f"{HELP}/en/articles/1-borrow", "Borrow a tool"), (f"{HELP}/en/collections/9-more", "More")])  # fmt: skip
    world.add_page(f"{HELP}/en/articles/1-borrow", "You tap Borrow and choose the day. " * 8, title="Borrow a tool")  # fmt: skip
    ctx, _ = await taken_apart(tmp_path, world)
    urls = [p.url for p in ctx.pool.pages(app="X01") if p.kind == "help"]
    assert f"{HELP}/en/articles/1-borrow" in urls and shelf in urls
    assert f"{HELP}/en/" not in urls  # the front page in another address


async def test_an_app_without_a_help_centre_is_read_on_its_own_site(tmp_path: Path) -> None:
    world = BookWorld()
    home = "https://streetshed.com"
    text = "Streetshed is the app for people of one street who borrow tools from a shared shed."
    links = [(f"{home}/how-it-works", "How to borrow a tool"), (f"{home}/privacy", "Privacy"),
             (f"{home}/pricing", "Prices"), ("https://other.example/borrow", "Borrow a tool")]  # fmt: skip
    world.add_page(f"{home}/", text, title="Streetshed | Borrow tools on your street", links=links)
    for url, name in links:
        world.add_page(url, f"{name}. You tap Borrow and choose the day. " * 6, title=name)
    ctx, state = await taken_apart(tmp_path, world)
    assert [a.name for a in state.cast] == ["Streetshed"] and not state.cast[0].help
    own = {p.url for p in ctx.pool.pages(app="X01")}
    assert f"{home}/how-it-works" in own
    assert not {f"{home}/privacy", f"{home}/pricing", "https://other.example/borrow"} & own


async def test_no_app_takes_more_than_its_share_of_the_pages(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    links = [(f"{HELP}/article-{i}", f"Borrow a tool, part {i}") for i in range(60)]
    world.add_page(f"{HELP}/", "Shedshare Help", title="Shedshare Help", links=links)
    for url, text in links:
        world.add_page(url, f"{text}. You tap Borrow and choose the day.", title=text)
    ctx, state = await taken_apart(tmp_path, world, limits={"pages": 60})
    assert len(ctx.pool.pages(app="X01")) <= apps.pages_per_app(ctx, state) <= 60 // 3


def test_links_are_ranked_by_our_orders_and_stay_in_the_centre() -> None:
    words = [(frozenset({"borrow", "tool"}), 3), (frozenset({"set"}), 1)]
    links = [
        ("https://help.a.com/hc/privacy", "Privacy"),
        ("https://help.a.com/hc/set", "Set"),
        ("https://help.a.com/hc/loan#top", "Borrow a tool"),
        ("https://help.a.com/hc/loan", "Borrow a tool again"),
        ("https://www.a.com/hc/loan", "Borrow a tool"),
        ("https://help.a.com/other", "Borrow a tool"),
    ]
    assert apps.rank_links(links, "https://help.a.com/hc", words) == [
        "https://help.a.com/hc/loan", "https://help.a.com/hc/set", "https://help.a.com/hc/privacy",
    ]  # fmt: skip


def test_on_a_host_for_everybody_only_the_pages_below_the_own_one_are_the_makers() -> None:
    mine = "https://sites.google.com/view/shed"
    links = [
        (f"{mine}/borrow", "Borrow"),
        ("https://sites.google.com/view/stranger/borrow", "Borrow"),
    ]
    words = [(frozenset({"borrow"}), 1)]
    assert apps.rank_site(links, mine, words) == [f"{mine}/borrow"]


async def test_without_a_model_pages_and_pictures_are_only_brought_in(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx, state = await taken_apart(tmp_path, world, model=False)
    assert ctx.pool.pages(app="X01") and ctx.pool.pictures_read
    assert state.finds == [] and state.profiles == [] and state.layouts == []


async def test_a_page_that_a_question_found_later_is_not_read_as_a_page_of_the_app(
    tmp_path: Path,
) -> None:
    """A run that goes on in this step must see the same pages as before."""
    ctx, state = await taken_apart(tmp_path)
    rec, hits = await ctx.pool.search(
        SearchRequest(query="new loan rules Borrowbee"), family="design", question="q001"
    )
    hit = next(h for h in hits if "2023/loans" in h.url)
    app = next(a for a in state.cast if a.name == "Borrowbee")
    page = await ctx.pool.page(hit.url, search=rec, kind="maker", app=app.id)
    assert page is not None
    assert page.id not in [p.id for p in apps._own_pages(ctx, app)]


async def test_with_little_room_the_help_centre_comes_before_the_makers_site(
    tmp_path: Path,
) -> None:
    ctx = open_run(tmp_path, world=BookWorld.made_up())
    state = BookState()
    state.orders, state.stop = make_orders(ctx)
    await choose_cast(ctx, state)
    app = next(a for a in state.cast if a.name == "Shedshare")
    assert app.help and app.site
    await apps.pages_of(ctx, app, state.orders, 4)
    kinds = [p.kind for p in ctx.pool.pages(app=app.id)]
    assert kinds.count("help") >= 2 and "maker" not in kinds
