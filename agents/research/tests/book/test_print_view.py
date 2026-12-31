"""The book as the console gets it: lines without markdown, one entry for every sheet and the way back for every find."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from support.book_example import example_book

from mde_research_agent.api import create_app
from mde_research_agent.api.book_view import book_view
from mde_research_agent.config import ResearchSettings


def test_the_view_has_every_sheet_find_and_no_markdown_left() -> None:
    book = example_book()
    view = book_view(book)
    assert [s["label"] for s in view["sheets"]][:2] == [
        "F01 See what is in the shed",
        "F02 Borrow a tool",
    ]
    assert len(view["sheets"]) == len(book.features) + len(book.journeys) + len(book.screens)
    for sheet in view["sheets"]:
        assert view["lines"][sheet["line"]]["t"].startswith(sheet["label"])
    assert set(view["finds"]) == {f.id for f in book.finds}
    k = view["finds"]["K01"]
    assert k["url"].startswith("https://help.shedshare.example/") and k["query"] and k["read"]
    texts = [x.get("t", "") for x in view["lines"]]
    assert not any("**" in t or "\\|" in t or "&lt;" in t for t in texts)
    row = next(x for x in view["lines"] if x["k"] == "tr" and x["c"][0] == "Shelf with names")
    assert row["c"][5] == "K07, K17"


class Store:
    def __init__(self, result: dict) -> None:
        self.answer = result

    async def result(self, tenant_id: str, run_id: str) -> dict:
        return self.answer

    async def get_row(self, tenant_id: str, run_id: str) -> SimpleNamespace:
        return SimpleNamespace(meta={"yes": {"content_hash": "old"}}, content_hash="new")


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("result", "status"),
    [(example_book().to_json_dict(), 200), ({"schema": "research.v5"}, 404)],
)
async def test_the_route_serves_a_book_from_the_store_and_nothing_else(
    tmp_path: Path, result: dict, status: int
) -> None:
    settings = ResearchSettings()
    app = create_app(Store(result), settings=settings, ui_path=tmp_path)  # type: ignore[arg-type]
    token = settings.research_dev_token.get_secret_value()
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        got = await client.get("/api/runs/rrn_1/book", headers={"Authorization": f"Bearer {token}"})
        anonymous = await client.get("/api/runs/rrn_1/book")
    assert got.status_code == status and anonymous.status_code == 401
    if status == 200:
        assert got.json()["label"] == "MOCK" and got.headers["cache-control"] == "no-store"
        assert got.json()["yes"] is None  # a yes to another book is not a yes to this one
