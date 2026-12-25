"""Step 3: each app is taken apart once: help centre, store, reviews, story, pictures; then one reading for all orders."""

from __future__ import annotations

import struct
from dataclasses import replace
from pathlib import Path

from support.book_run import open_world, titles, with_cast
from support.book_world import BookWorld, picture

from mde_research_agent.book.apps import _help_centre, gather_apps
from mde_research_agent.book.layouts import read_pictures
from mde_research_agent.book.pages import picture_bytes
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.pool_pictures import keep_pictures, pictures_for_bare_apps
from mde_research_agent.book.question_store import known_questions
from mde_research_agent.book.searching import desk_of
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.domain.book_work import CastApp, PageNote, PictureNote
from mde_research_agent.ports.fetch import FetchedPage


async def test_an_app_is_collected_from_all_its_places(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    m = ev.material[0]
    pages = [p for p in ev.pages if p.id in m.pages]
    assert {p.kind for p in pages} == {"store", "help", "story"}
    assert {"How do I borrow a tool?", "Giving a tool back and reporting damage"} <= set(
        titles(pages)
    )
    reviews = ev.page(m.review_pages[0])
    assert reviews is not None and reviews.kind == "review" and reviews.app == "X01"
    assert ev.cast[0].help_url == "https://help.toolnest.example/"
    assert all(p.app == "X01" for p in pages)


async def test_links_are_followed_one_level_and_only_inside_the_help_centre(tmp_path: Path) -> None:
    web = BookWorld()
    index = web.pages["https://help.toolnest.example/"]
    index["links"] += [
        {"url": "https://www.elsewhere.example/borrow-tools", "text": "Borrow tools elsewhere"},
        {"url": "https://help.toolnest.example/messenger", "text": "The messenger"},
    ]
    web.pages["https://help.toolnest.example/borrow"]["links"] = [
        {"url": "https://help.toolnest.example/deep", "text": "Borrow a tool, more"}
    ]
    world = open_world(tmp_path, web=web)
    await gather_apps(world.ctx, with_cast(world, "Toolnest"))
    fetched = " ".join(web.fetcher.fetched)
    assert "elsewhere.example" not in fetched, "another site"
    assert "/deep" not in fetched, "a second level"
    assert "/messenger" not in fetched, "a refused thing is not even opened"


async def test_a_list_of_articles_belongs_to_the_index(tmp_path: Path) -> None:
    web, site = BookWorld(), "https://help.toolnest.example"
    article = web.pages[f"{site}/borrow"]
    names = (
        "Borrow a tool",
        "Bring a tool back",
        "Report damage",
        "Reminders",
        "Your loans",
        "Codes",
    )
    links = [{"url": f"{site}/articles/{n}", "text": w} for n, w in enumerate(names)]
    web.pages[f"{site}/"]["links"] = [
        {"url": f"{site}/lists/{n}", "text": w} for n, w in enumerate(names)
    ]
    for n in range(len(names)):
        text = "\n".join(f"- [{x['text']}]({x['url']})" for x in links)
        web.pages[f"{site}/lists/{n}"] = article | {
            "text": f"List {n} of our articles\n{text}",
            "links": links,
        }
        web.pages[f"{site}/articles/{n}"] = article | {"text": f"{article['text']}\nArticle {n}."}
    world = open_world(tmp_path, web=web)
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    fetched = [u for u in web.fetcher.fetched if u.startswith(site)]
    assert sum("/articles/" in u for u in fetched) >= 5, "the articles behind the lists are read"
    assert 0 < sum("/lists/" in u for u in fetched) <= 3, "only the first ones, they are all alike"
    asked = {p.url for p in ev.pages if p.answered}
    assert not any("/lists/" in u for u in asked), "nobody pays for reading a list of links"


async def test_a_help_centre_that_moved_to_another_site_is_followed(tmp_path: Path) -> None:
    web = BookWorld()
    web.pages["https://help.toolnest.example/"]["links"] = [
        {"url": "https://toolnest.desk.example/a/borrow", "text": "How do I borrow a tool?"}
    ]
    old = web.pages["https://help.toolnest.example/borrow"]
    web.pages["https://toolnest.desk.example/a/borrow"] = old | {"text": old["text"] + "\nNew."}
    world = open_world(tmp_path, web=web)
    fetch = web.fetcher.fetch

    async def moved(url: str) -> FetchedPage:
        page = await fetch(url)
        there = "https://toolnest.desk.example/"
        return replace(page, final_url=there) if url == "https://help.toolnest.example/" else page

    web.fetcher.fetch = moved  # type: ignore[method-assign]
    await gather_apps(world.ctx, with_cast(world, "Toolnest"))
    assert "https://toolnest.desk.example/a/borrow" in web.fetcher.fetched


async def test_help_is_read_in_english_or_in_a_language_of_our_app(tmp_path: Path) -> None:
    web, site, old = BookWorld(), "https://www.toolnest.example", "https://help.toolnest.example"
    index, article = web.pages[f"{old}/"], web.pages[f"{old}/borrow"]
    web.pages[f"{site}/ja/faq"] = index | {"url": f"{site}/ja/faq"}
    links = [
        {"url": f"{site}/en/faq/borrow", "text": "Borrow a tool"},
        {"url": f"{site}/ja/faq/borrow", "text": "Borrow a tool, borrow it"},
    ]
    web.pages[f"{site}/en/faq"] = index | {"url": f"{site}/en/faq", "links": links}
    for u in (x["url"] for x in links):
        web.pages[u] = article | {"url": u, "text": f"{article['text']}\n{u}"}
    world = open_world(tmp_path, web=web)
    ev = with_cast(world, "Toolnest")
    ev.cast[0].help_url = f"{site}/ja/faq"
    web.fetcher.fetched.clear()
    await _help_centre(world.ctx, desk_of(world.ctx), Pool(world.ctx, ev), ev.cast[0], [], 5)
    assert f"{site}/en/faq/borrow" in web.fetcher.fetched
    assert not [u for u in web.fetcher.fetched if "/ja/" in u]


async def test_pictures_are_saved_at_once_help_first_and_adverts_stay_closed(
    tmp_path: Path,
) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest", "Borrowbarn")
    await gather_apps(world.ctx, ev)
    saved = [p for p in ev.pictures if p.state == "saved"]
    assert saved[0].kind == "help" and all(picture_bytes(world.ctx.folder, p) for p in saved)
    assert all(p.helps for p in saved) and "label" in saved[0].near
    advert = next(p for p in ev.pictures if "adnet" in p.url)
    assert advert.state == "advert" and advert.url not in world.web.fetcher.fetched
    assert ev.material[0].pictures == [p.id for p in saved if p.app == "X01"]


async def test_the_limit_of_pictures_is_shared_by_the_apps(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    world.ctx.limits.pictures = 2
    ev = with_cast(world, "Toolnest", "Borrowbarn")
    await gather_apps(world.ctx, ev)
    assert {p.app for p in ev.pictures if p.state == "saved"} == {"X01", "X02"}


async def test_pictures_that_do_not_open_make_room_for_the_next_ones(tmp_path: Path) -> None:
    web = BookWorld()
    page = next(p for u, p in web.pages.items() if "help.toolnest" in u and p.get("images"))
    good = page["images"][0]["url"]
    shut = [f"https://pics.shut.example/{n}.png" for n in range(9)]
    page["images"] = [
        *({"url": u, "alt": f"Step number {n} of it"} for n, u in enumerate(shut)),
        {"url": good, "alt": "The page of one tool"},
        {"url": good + "?dark", "alt": "The page of one tool"},
    ]
    world = open_world(tmp_path, web=web)
    fetch = web.fetcher.fetch

    async def closed(url: str) -> FetchedPage:
        if "shut.example" in url:
            web.fetcher.fetched.append(url)
            return FetchedPage(url=url, final_url=url, reason="robots")
        return await fetch(url)

    web.fetcher.fetch = closed  # type: ignore[method-assign]
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    saved = [p.url for p in ev.pictures if p.state == "saved"]
    assert good in saved, "eight closed pictures did not take the place of this one"
    assert good + "?dark" not in web.fetcher.fetched, "the same screen in dark is not looked at"
    assert shut[8] not in web.fetcher.fetched, "a host that lets nobody in is not asked again"


async def test_a_logo_is_no_screen_and_store_pictures_come_large(tmp_path: Path) -> None:
    web = BookWorld()
    small = "https://img.store.example/a/320x480bb.jpg"
    large = "https://img.store.example/a/660x1434bb.jpg"
    logo = "https://img.store.example/sign.png"
    web.raw["stores"][0]["screenshots"] = [small, logo]
    world = open_world(tmp_path, web=web)
    fetch = web.fetcher.fetch

    async def with_logo(url: str) -> FetchedPage:
        if url not in (large, logo):
            return await fetch(url)
        web.fetcher.fetched.append(url)
        raw = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + struct.pack(">II", 300, 40)
        raw = raw + bytes(60) if url == logo else picture("list")
        return FetchedPage(url=url, final_url=url, picture=raw, content_type="image/png")

    web.fetcher.fetch = with_logo  # type: ignore[method-assign]
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    by_url = {p.url: p for p in ev.pictures}
    assert by_url[large].state == "saved" and small not in web.fetcher.fetched
    assert by_url[logo].state == "not_opened" and "300 x 40" in by_url[logo].reason


async def test_one_reading_of_each_page_for_all_orders(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    read = [i.text.split("\n")[0] for s, i in world.gateway.calls if s == "rsch.book.read_page"]  # type: ignore[attr-defined]
    assert len(read) == len(set(read)), "no page is paid twice"
    assert ev.finds and all(n.find.round == 0 for n in ev.finds)
    asked = known_questions(world.ctx)
    for n in ev.finds:
        assert n.question in asked and ev.page(n.page), "the trail is whole"
    helped = {i for n in ev.finds for i in n.find.about}
    assert {"F01", "F02", "S01"} <= helped
    assert not any("speech bubble" in n.find.fact for n in ev.finds), "the refused chat"


async def test_every_page_is_read_from_the_web_once(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    await gather_apps(world.ctx, with_cast(world, "Toolnest", "Borrowbarn", "Shelfwise"))
    fetched = world.web.fetcher.fetched
    assert len(fetched) == len(set(fetched))


async def test_without_a_model_pages_are_kept_and_nothing_is_claimed(tmp_path: Path) -> None:
    world = open_world(tmp_path, model=False)
    ev = with_cast(world, "Toolnest")
    await gather_apps(world.ctx, ev)
    assert ev.material[0].pages and ev.finds == []
    assert not [x for x in read_trace(world.ctx.folder) if x.kind == "call"]


async def test_no_cast_no_work(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world)
    await gather_apps(world.ctx, ev)
    assert world.searches == [] and ev.pages == []


async def test_an_app_without_a_picture_gets_those_of_its_store_page_later(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest", "Borrowbarn")
    ev.cast[0].store = None  # known from the web only
    await pictures_for_bare_apps(world.ctx, ev)
    assert {p.app for p in ev.pictures if p.state == "saved"} == {"X01", "X02"}
    asked = len(world.web.store.requests)
    await pictures_for_bare_apps(world.ctx, ev)
    assert len(world.web.store.requests) == asked, "an app that has pictures is left alone"


async def test_a_file_seen_under_another_address_is_not_looked_at_again(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = with_cast(world, "Toolnest")
    await pictures_for_bare_apps(world.ctx, ev)
    await read_pictures(world.ctx, ev)
    old = ev.pictures[0]
    ev.pictures.append(old.model_copy(update={"id": "I099", "state": "saved"}))
    assert await read_pictures(world.ctx, ev) == []
    assert ev.pictures[-1].state == old.state and old.id in ev.pictures[-1].reason


async def test_the_limit_of_pictures_holds_for_the_whole_run(tmp_path: Path) -> None:
    """A picture that was looked at in an earlier round counts like one that waits to be looked at."""
    world = open_world(tmp_path)
    world.ctx.limits.pictures = 3
    ev = with_cast(world, "Toolnest", "Borrowbarn")
    ev.pictures = [
        PictureNote(id=f"I90{n}", url=f"https://x.example/{n}.png", kind="help", state="read")
        for n in range(2)
    ]
    stores: list[tuple[CastApp, PageNote | None]] = [(a, None) for a in ev.cast]
    new = await keep_pictures(world.ctx, ev, Pool(world.ctx, ev), [], stores=stores)
    assert [p.state for p in new if p.state != "advert"] == ["saved"]
