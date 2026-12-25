"""What failed and may work the next time: pages, pictures and searches are asked for once more, and never more than that."""

from __future__ import annotations

import gzip
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import BookWorld

from mde_core.errors import BudgetExceeded
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.director import run_book
from mde_research_agent.book.pool_files import looked_at
from mde_research_agent.book.reading import Reader
from mde_research_agent.book.steps import StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.domain.book_run import BookState, PlannedSearch, Question
from mde_research_agent.ports.fetch import FetchedPage, FetchedPicture, SkipReason
from mde_research_agent.ports.search import SearchError, SearchErrorKind, SearchRequest

PAGE = "https://help.shedshare.example/borrow-a-tool"
PICTURE = "https://img.shedshare.example/shelf-1.png"


class Net:
    """Pages and pictures fail with ``reason`` while it is set. It notes what was asked for."""

    def __init__(self, ctx: BookContext, reason: SkipReason | None, status: int | None = None, only: str = "") -> None:  # fmt: skip
        self.reason: SkipReason | None = reason
        self.status, self.only = status, only
        self.asked: list[str] = []
        self.inner: Any = ctx.pool.ports.fetch
        ctx.pool.ports.fetch = ctx.pool.ports.pictures = self

    def _fails(self, url: str) -> bool:
        self.asked.append(url)
        return self.reason is not None and self.only in url

    async def fetch(self, url: str) -> FetchedPage:
        if self._fails(url):
            return FetchedPage(url=url, final_url=url, status=self.status, reason=self.reason)
        return await self.inner.fetch(url)

    async def fetch_picture(self, url: str) -> FetchedPicture:
        if self._fails(url):
            return FetchedPicture(url, reason=self.reason)
        return await self.inner.fetch_picture(url)


def tries(folder: Path, kind: str, word: str) -> list[tuple[str, str]]:
    """Each time something was really asked for: its number and what went wrong."""
    return [(x.id, x.error) for x in read_trace(folder) if x.kind == kind and not x.cached and word in x.went_in]  # fmt: skip


# --- pages and pictures ----------------------------------------------------------------------------------------------------
async def test_a_page_that_timed_out_is_read_in_a_later_step_and_keeps_its_number(
    tmp_path: Path,
) -> None:
    ctx = open_run(tmp_path)
    net = Net(ctx, "timeout")
    assert await ctx.pool.page(PAGE, orders=["F02"]) is None
    net.reason = None
    assert await ctx.pool.page(PAGE) is None, "not twice in one step"
    ctx.pool.next_step()
    page = await ctx.pool.page(PAGE, orders=["S02"])
    assert page is not None and page.orders == ["F02", "S02"]
    assert ctx.pool.text(page.id) and len(ctx.pool.pages()) == 1
    assert tries(tmp_path, "page", PAGE) == [(page.id, "timeout"), (page.id, "")]
    ctx.pool.next_step()
    await ctx.pool.page(PAGE)
    assert net.asked == [PAGE, PAGE], "what was read is never read again"


async def test_a_page_and_a_picture_are_tried_at_most_twice_also_after_a_stop(
    tmp_path: Path,
) -> None:
    asked: list[str] = []
    for _ in range(4):
        ctx = open_run(tmp_path)
        net = Net(ctx, "timeout")
        for _ in range(2):
            assert await ctx.pool.page(PAGE) is None
            assert await ctx.pool.picture(PICTURE) is None
        asked += net.asked
    assert (asked.count(PAGE), asked.count(PICTURE)) == (2, 2)
    assert [e for _, e in tries(tmp_path, "picture", PICTURE)] == ["timeout", "timeout"]


@pytest.mark.parametrize(
    ("reason", "status", "times"),
    [
        ("error", 503, 2),
        ("blocked", 429, 2),  # too many requests: that passes
        ("blocked", 403, 1),
        ("not_found", 404, 1),
        ("robots", None, 1),
        ("paywall", 402, 1),
        ("no_content", 200, 1),
    ],
)
async def test_only_a_failure_that_passes_by_itself_is_tried_again(
    tmp_path: Path, reason: SkipReason, status: int | None, times: int
) -> None:
    ctx = open_run(tmp_path)
    net = Net(ctx, reason, status)
    for _ in range(3):
        await ctx.pool.page(PAGE)
        ctx.pool.next_step()
    assert net.asked == [PAGE] * times


async def test_a_folder_from_before_the_tries_were_counted_is_read(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    Net(ctx, "timeout")
    await ctx.pool.page(PAGE)
    await ctx.pool.picture(PICTURE)
    for path in (tmp_path / "pool").rglob("*.gz"):
        data = json.loads(gzip.decompress(path.read_bytes()))
        data = {k: v for k, v in data.items() if k not in ("tries", "id")}
        path.write_bytes(gzip.compress(json.dumps(data).encode()))
    ctx = open_run(tmp_path)
    assert await ctx.pool.page(PAGE) and await ctx.pool.picture(PICTURE)


async def test_a_help_centre_that_was_away_in_one_step_is_there_in_the_run_that_goes_on(
    tmp_path: Path,
) -> None:
    straight = await run_book(open_run(tmp_path / "straight"), until="apps")
    ctx = open_run(tmp_path / "run")
    Net(ctx, "timeout", only="help.shedshare")
    out = await run_book(ctx, until="apps")
    assert len(out.state.finds) < len(straight.state.finds)
    StepStore(tmp_path / "run").forget_from("apps")
    out = await run_book(open_run(tmp_path / "run"), until="apps")
    assert {f.fact for f in out.state.finds} == {f.fact for f in straight.state.finds}


# --- pictures whose files are gone -------------------------------------------------------------------------------------------
async def test_a_picture_nobody_looked_at_is_loaded_again_when_its_file_is_gone(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    pool = open_run(tmp_path, world=world, limits={"pictures": 1}).pool
    first = await pool.picture(PICTURE)
    pool.forget_pictures()
    again = await pool.picture(PICTURE)
    assert first is not None and again == first and pool.picture_bytes(first)
    assert pool.pictures_read == 1 and world.loaded == [PICTURE, PICTURE]
    ids = {i for i, _ in tries(tmp_path, "picture", PICTURE)}
    assert len(ids) == 1, "it is one picture, also in the counts of the book"
    # once it was looked at, nobody needs the file any more
    entry = {first.sha256: {"id": "Y01", "app": "X01", "url": PICTURE}}
    (tmp_path / "layouts-seen.json").write_text(json.dumps({"pictures": entry}), encoding="utf-8")
    pool.forget_pictures()
    assert await pool.picture(PICTURE) == first
    assert len(world.loaded) == 2


async def test_a_stop_before_the_pictures_were_looked_at_loses_none(tmp_path: Path) -> None:
    def new_pages(world: BookWorld) -> None:
        """Help articles that only the second search turns up."""
        for host in ("help.shedshare.example", "help.borrowbee.example"):
            text = "# My loans while loading\n\nMy loans: the screen shows loading, empty, offline mobile app settings. My loans opens with every tool you have, who has what and until when."  # fmt: skip
            picture = f"https://img.{host}/loading.png"
            world.add_page(f"https://{host}/loading", text, title="My loans loading empty offline mobile app Settings", images=[(picture, "My loans", "My loans: every tool you have")])  # fmt: skip
            world.pictures[picture] = "screen"

    async def seen(folder: Path, stopped: bool) -> list[str]:
        world = BookWorld.made_up()
        await run_book(open_run(folder, world=world), until="builder")
        new_pages(world)
        if stopped:
            ctx = open_run(folder, world=world)
            real = ctx.call

            async def call(cs: Any, inp: Any, **more: Any) -> Any:
                if "see_screen" in cs.id:
                    raise BudgetExceeded("the cap is reached")
                return await real(cs, inp, **more)

            ctx.call = call  # type: ignore[method-assign]
            assert "budget" in (await run_book(ctx)).reason
            assert not list(folder.rglob("*.png"))  # noqa: ASYNC240
        await run_book(open_run(folder, world=world))
        return sorted(x["url"] for x in looked_at(folder).values())

    straight = await seen(tmp_path / "straight", stopped=False)
    assert [u for u in straight if u.endswith("loading.png")]
    assert await seen(tmp_path / "stopped", stopped=True) == straight


# --- searches ------------------------------------------------------------------------------------------------------------------
def reader(folder: Path, world: BookWorld, *queries: tuple[str, ...]) -> Reader:
    """A round of questions, one for each row of searches."""
    questions = [
        Question(id=f"q{n:03d}", orders=["F02"], text=f"Which {row[0]}?", searches=[PlannedSearch(query=q) for q in row])
        for n, row in enumerate(queries, 1)
    ]  # fmt: skip
    ctx = open_run(folder, world=world)
    return Reader(ctx, BookState(questions=questions), questions)


def failing(world: BookWorld, *bad: str, kind: SearchErrorKind = "timeout", times: int = 99) -> Callable[[], list[str]]:  # fmt: skip
    """Searches with one of these words fail so many times. Returns what was asked so far."""
    left = dict.fromkeys(bad, times)

    def fail(request: SearchRequest) -> SearchError | None:
        word = next((w for w in bad if w in request.query and left[w] > 0), None)
        if word is None:
            return None
        left[word] -= 1
        return SearchError(kind)

    world.fail_search = fail
    return lambda: [r.query for r in world.searches]


async def test_one_search_that_times_out_at_the_end_is_made_again_and_the_searching_goes_on(
    tmp_path: Path,
) -> None:
    world = BookWorld()
    asked = failing(world, "alpha", times=1)
    r = reader(tmp_path, world, ("alpha hooks", "beta hooks"))
    await r.search(list(r.work.values()))
    assert asked() == ["alpha hooks", "alpha hooks", "beta hooks"]
    assert r.outcome.down == "" and r.work["q001"].tried == ["alpha hooks", "beta hooks"]
    lines = tries(tmp_path, "search", "alpha")
    assert [e for _, e in lines] == ["timeout", ""] and len({i for i, _ in lines}) == 1
    assert r.ctx.pool.searches_used == 2


async def test_a_search_is_tried_once_more_and_then_the_next_one_goes_out(tmp_path: Path) -> None:
    world = BookWorld()
    asked = failing(world, "alpha")
    r = reader(tmp_path, world, ("alpha hooks", "beta hooks"), ("gamma hooks", "delta hooks"))
    await r.search(list(r.work.values()))
    assert asked().count("alpha hooks") == 2 and asked().count("beta hooks") == 1
    assert r.outcome.down == "" and r.work["q001"].tried == ["beta hooks"]


async def test_a_search_that_is_refused_is_not_tried_again(tmp_path: Path) -> None:
    world = BookWorld()
    asked = failing(world, "alpha", kind="bad_request")
    r = reader(tmp_path, world, ("alpha hooks", "beta hooks"))
    await r.search(list(r.work.values()))
    assert asked() == ["alpha hooks", "beta hooks"]


WORDS = ("one", "two", "three", "four", "five", "six")


@pytest.mark.parametrize(
    ("questions", "bad", "down", "waves"),
    [
        (6, 4, True, 1),  # more than half of the wave, and more than two
        (6, 3, False, 0),  # half of it
        (3, 2, False, 0),  # more than half, but only two
        (3, 3, True, 1),
        (2, 2, True, 2),  # the whole wave, twice in a row
        (1, 1, False, 0),  # one search that fails twice is no outage: the next one goes out
    ],
)
async def test_when_the_service_counts_as_down(
    tmp_path: Path, questions: int, bad: int, down: bool, waves: int
) -> None:
    world = BookWorld()
    asked = failing(world, *(f"{w} hooks" for w in WORDS[:bad]))
    r = reader(tmp_path, world, *((f"{w} hooks shed", f"{w} pegs shed") for w in WORDS[:questions]))  # fmt: skip
    await r.search(list(r.work.values()))
    assert r.outcome.down == ("timeout" if down else "")
    if down:
        assert len(asked()) == waves * questions, "nothing goes out after that"
    else:
        assert len([q for q in asked() if "pegs" in q]) == questions


async def test_a_search_that_failed_in_one_step_may_go_out_in_a_later_one(tmp_path: Path) -> None:
    world = BookWorld()
    asked = failing(world, "alpha", times=1)
    pool = open_run(tmp_path, world=world, limits={"searches": 1}).pool
    request = SearchRequest("alpha hooks")
    assert (await pool.search(request))[0].error == "timeout"
    assert (await pool.search(request))[0].error == "timeout"
    pool.next_step()
    assert (await pool.search(request))[0].error == "", "it was counted when it was first asked"
    pool.next_step()
    await pool.search(request, again=True)
    assert len(asked()) == 2, "a search that succeeded is never repeated"
