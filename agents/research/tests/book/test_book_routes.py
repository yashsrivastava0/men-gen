"""The read-only routes of the books: the token, the list, one book, the trail, and no way out of the runs folder."""

from pathlib import Path

import httpx
import pytest
from book.test_trail import make_run
from fastapi import FastAPI

from mde_research_agent.api.book_routes import make_book_router
from mde_research_agent.api.errors import install_error_handlers
from mde_research_agent.config import ResearchSettings

H = {"Authorization": "Bearer dev-token"}


@pytest.fixture
def app(tmp_path: Path) -> FastAPI:
    data = tmp_path / "data"
    make_run(data / "runs" / "rrn_one")
    (data / "runs" / "rrn_empty").mkdir()
    (data / "runs" / "rrn_broken").mkdir()
    (data / "runs" / "rrn_broken" / "research_book.json").write_text("{", encoding="utf-8")
    outside = make_run(tmp_path / "outside")
    (data / "runs" / "rrn_link").symlink_to(outside, target_is_directory=True)
    app = FastAPI()
    app.state.settings = ResearchSettings(research_data_dir=data)
    install_error_handlers(app)
    app.include_router(make_book_router())
    return app


async def get(app: FastAPI, path: str, headers: dict[str, str] | None = H) -> httpx.Response:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        return await client.get(path, headers=headers)


@pytest.mark.parametrize(
    "path", ["/api/books", "/api/books/rrn_one", "/api/books/rrn_one/trail?address=S01"]
)
async def test_every_route_needs_the_token(app: FastAPI, path: str) -> None:
    assert (await get(app, path, None)).status_code == 401
    assert (await get(app, path, {"Authorization": "Bearer wrong"})).status_code == 401
    assert (await get(app, path)).status_code == 200


async def test_the_list_holds_only_runs_with_a_readable_book_inside_the_folder(
    app: FastAPI,
) -> None:
    books = (await get(app, "/api/books")).json()["books"]
    assert [b["run_id"] for b in books] == ["rrn_one"]
    assert books[0]["label"] == "mock" and books[0]["sheets"] == 5 and books[0]["finds"] == 28


async def test_one_book_and_the_trail_of_a_line(app: FastAPI) -> None:
    book = (await get(app, "/api/books/rrn_one")).json()
    assert book["schema"] == "research.book.v1"
    trail = (await get(app, "/api/books/rrn_one/trail?address=S01.states.4")).json()
    assert trail["lines"][0]["rests_on"] == ["K005"]
    assert trail["evidence"][0]["find"]["search"]["id"] == "s001"


async def test_an_unknown_address_names_near_ones(app: FastAPI) -> None:
    r = await get(app, "/api/books/rrn_one/trail?address=S99")
    assert r.status_code == 404 and "Near: S01" in r.json()["message"]


@pytest.mark.parametrize(
    "run_id",
    ["rrn_link", "rrn_empty", "rrn_nothing", "..", "%2e%2e", "..%2foutside", "a.b", "x" * 90],
)
async def test_a_run_id_never_leads_out(app: FastAPI, run_id: str) -> None:
    for path in (f"/api/books/{run_id}", f"/api/books/{run_id}/trail?address=S01"):
        r = await get(app, path)
        assert r.status_code == 404 or (r.status_code == 200 and "books" in r.json()), path
        assert "research.book.v1" not in r.text


async def test_a_broken_book_is_not_found_and_never_a_crash(app: FastAPI) -> None:
    assert (await get(app, "/api/books/rrn_broken")).status_code == 404
