"""An app that only turned up while the questions were searched gets its place among the apps."""

from __future__ import annotations

from pathlib import Path

from support.book_world import TODAY, BookWorld

from mde_research_agent.book.ask import Asker
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.late_guests import take_in
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace
from mde_research_agent.domain.book import Find, SourceKind
from mde_research_agent.domain.book_work import (
    AppBrief,
    BookLimits,
    CastApp,
    FindNote,
    PageNote,
    StoreFacts,
    WorkList,
)


def context(tmp_path: Path) -> BookContext:
    folder = RunFolder(tmp_path)
    trace = Trace(folder)
    ctx = BookContext(
        work=WorkList(app=AppBrief(kind_words=["tool lending app", "shared tools"]), orders=[]),
        limits=BookLimits(apps=5, searches=1, searches_extra=0, pages=1, gap_rounds=1, pictures=1),
        ports=BookWorld().ports(),
        ask=Asker(None, folder, trace),
        folder=folder,
        trace=trace,
        today=TODAY,
        label="mock",
    )
    ctx.numbers.seen(["X01"])
    return ctx


def page(n: int, url: str, title: str = "", kind: SourceKind = "help", app: str = "") -> PageNote:
    return PageNote(id=f"Q{n:03}", url=url, title=title, kind=kind, app=app)


def finds(source: str, count: int, *, app: str = "", start: int = 1) -> list[FindNote]:
    return [
        FindNote(
            find=Find(
                id=f"K{n:03}",
                fact=f"The loan of a tool ends after {n} days.",
                quote="q",
                source=source,
                app=app,
                read_on="2026-12-24",
            )
        )
        for n in range(start, start + count)
    ]


def evidence(pages: list[PageNote], notes: list[FindNote]) -> Evidence:
    store = StoreFacts(store="appstore", url="https://apps.phones.example/app/id1")
    cast = [CastApp(id="X01", name="Toolnest", kind="rival", why="w", store=store)]
    return Evidence(cast=cast, pages=pages, finds=notes)


async def test_many_facts_from_the_help_of_one_site_make_it_an_app(tmp_path: Path) -> None:
    ev = evidence(
        [
            page(1, "https://shed.example/help/loans", "How long lending a tool lasts | Shed"),
            page(2, "https://www.shed.example/blog/late", "Late again", kind="other"),
        ],
        [*finds("Q001", 7), *finds("Q002", 4, start=8)],
    )
    ctx = context(tmp_path)
    (guest,) = await take_in(ctx, ev)
    assert (guest.id, guest.name, guest.kind) == ("X02", "Shed", "rival")
    assert "11 facts" in guest.why and guest.help_url == "https://shed.example/help/loans"
    assert [a.id for a in ev.cast] == ["X01", "X02"] and [a.id for a in ev.apps] == ["X02"]
    assert ev.apps[0].sources == ["Q001", "Q002"]
    assert {n.find.app for n in ev.finds} == {"X02"} == {p.app for p in ev.pages}
    assert await take_in(ctx, ev) == []  # once


async def test_who_does_not_become_an_app(tmp_path: Path) -> None:
    ev = evidence(
        [
            page(1, "https://few.example/help/a"),
            page(2, "https://news.example/a", kind="other"),  # no help page: a magazine, a club
            page(3, "https://help.phones.example/a"),  # its site holds the store
            page(4, "https://toolnest.example/help/a", app="X01"),
            page(5, "https://people.example/t/1", kind="people"),
        ],
        [
            *finds("Q001", 5),
            *finds("Q002", 20, start=20),
            *finds("Q003", 20, start=50),
            *finds("Q004", 20, app="X01", start=80),
            *finds("Q005", 20, start=110),
        ],
    )
    assert await take_in(context(tmp_path), ev) == []
    assert [a.id for a in ev.cast] == ["X01"] and not ev.apps


async def test_a_site_whose_titles_hold_no_name_is_called_by_its_address(tmp_path: Path) -> None:
    ev = evidence([page(1, "https://bird-house.example/help/a", "Fair rules")], finds("Q001", 12))
    (guest,) = await take_in(context(tmp_path), ev)
    assert guest.name == "birdhouse"
