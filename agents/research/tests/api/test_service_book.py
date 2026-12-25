"""An export with a package gets a research book from the service; one without a package runs the older engine, unchanged."""

import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from mde_core.errors import BudgetExceeded, NotFound
from mde_research_agent.api.app import create_app
from mde_research_agent.config import ResearchSettings
from mde_research_agent.service import ResearchService
from support.book_world import PACKAGE, TODAY, BookWorld
from support.compose import build_app_test_service

H = {"Authorization": "Bearer dev-token", "X-Tenant-Id": "t1", "X-User-Id": "u1"}
OLD = (
    Path(__file__).resolve().parents[1]
    / "fixtures"
    / "exports"
    / "quick-yoga-studio-bengaluru.json"
)


def export() -> dict[str, Any]:
    return json.loads(PACKAGE.read_text(encoding="utf-8"))


def service(tmp_path: Path, **more: Any) -> ResearchService:
    settings = ResearchSettings(research_data_dir=tmp_path / "data", **more)
    return build_app_test_service(tmp_path, book_world=BookWorld(), settings=settings, as_of=TODAY)


def client(svc: ResearchService) -> httpx.AsyncClient:
    app = create_app(svc, settings=svc.settings, sweep_seconds=3600)
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test", headers=H
    )


async def test_a_package_gets_a_book_through_the_same_routes(tmp_path: Path) -> None:
    svc = service(tmp_path)
    async with client(svc) as c:
        made = await c.post("/v1/research/runs", json={"brief_export": export()})
        assert made.status_code == 201, made.text
        run = made.json()["run_id"]
        await svc.wait(run, 120)
        row = await svc.get_row("t1", run)
        assert row.status in ("complete", "partial"), row.reason
        result = (await c.get(f"/v1/research/runs/{run}/result")).json()
        assert result["schema"] == "research.book.v1" and result["screens"] and result["finds"]
        latest = (await c.get(f"/v1/research/programs/{row.program_id}/latest?view=compact")).json()
        assert latest == result, "Spec reads the whole book"
        books = (await c.get("/api/books")).json()["books"]
        assert [b["run_id"] for b in books] == [run]
        assert (await c.get(f"/api/books/{run}")).json()["about"]["run_id"] == run
        trail = await c.get(f"/api/books/{run}/trail", params={"address": result["finds"][0]["id"]})
        assert trail.status_code == 200
        assert (await c.get(f"/v1/research/runs/{run}/overview")).status_code == 404
        assert (await c.get("/api/runs")).json()["runs"][0]["book"] is True
    events = await svc.store.events_after(run, 0)
    kinds = {e.type for e in events}
    assert {"run.started", "query.issued", "page.read", "target.covered", "run.finished"} <= kinds
    assert events[-1].type == "run.finished" and events[-1].detail["facts"] == len(result["finds"])
    # the store keeps its own row beside the folder of the book
    folder = tmp_path / "data" / "runs" / run
    assert json.loads((folder / "run.json").read_text())["tenant_id"] == "t1"
    assert (folder / "book" / "research_book.md").is_file()


@pytest.mark.parametrize("off", [True, False])
async def test_the_older_engine_still_runs(tmp_path: Path, off: bool) -> None:
    """With ``RESEARCH_BOOK=off`` for every export; else for one that has no package."""
    svc = service(tmp_path, **({"research_book": "off"} if off else {}))
    given = export() if off else json.loads(OLD.read_text(encoding="utf-8"))
    row = await svc.start_run("t1", None, given)
    await svc.wait(row.run_id, 120)
    result = await svc.result("t1", row.run_id)
    assert result["schema"] != "research.book.v1" and "items" in result
    assert (await svc.overview("t1", row.run_id))["item_count"] >= 0


async def test_an_empty_budget_gives_a_partial_book(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    svc = service(tmp_path)
    made = svc.gateway_factory
    assert made is not None

    def poor(*args: Any, **kwargs: Any) -> Any:
        gateway = made(*args, **kwargs)
        run = gateway.run

        async def with_a_limit(spec: Any, inp: Any, ctx: Any) -> Any:
            if spec.id.startswith("rsch.book.write_sheet"):
                raise BudgetExceeded("the budget is used up")
            return await run(spec, inp, ctx)

        monkeypatch.setattr(gateway, "run", with_a_limit)
        return gateway

    svc.gateway_factory = poor
    row = await svc.start_run("t1", None, export())
    await svc.wait(row.run_id, 120)
    after = await svc.get_row("t1", row.run_id)
    assert after.status == "partial"
    book = await svc.result("t1", row.run_id)
    assert any("budget" in n for n in book["about"]["notes"])
    assert book["finds"] and book["screens"], "what was found is not lost"


async def test_the_user_may_skip_the_rest(tmp_path: Path) -> None:
    svc = service(tmp_path)
    svc.max_concurrent = 0  # the run waits in the queue until we let it go
    row = await svc.start_run("t1", None, export())
    await svc.skip("t1", row.run_id)
    svc.max_concurrent = 1
    await svc._pump()  # pyright: ignore[reportPrivateUsage]
    await svc.wait(row.run_id, 120)
    after = await svc.get_row("t1", row.run_id)
    assert after.status == "partial"
    with pytest.raises(NotFound):
        await svc.overview("t1", row.run_id)
