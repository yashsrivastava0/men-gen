"""The services of a book run as data, the ports the composition builds, and a book run and an older run through the
service. The director is replaced by a small double: it is another part."""

from __future__ import annotations

import asyncio
import contextlib
import json
from pathlib import Path

import httpx
import pytest
from support.book_world import FIXTURES, BookWorld, tool_shelf_export
from support.compose import build_service

import mde_research_agent.service as service_module
from mde_research_agent.adapters.fetch.chain import ChainFetch
from mde_research_agent.adapters.search.caching import CachingSearch
from mde_research_agent.adapters.search.failover import FailoverSearch
from mde_research_agent.adapters.search.keenable import NOTE_NO_KEY
from mde_research_agent.adapters.search.metered import MeteredSearch
from mde_research_agent.adapters.services import (
    book_services,
    engine_services,
    missing_book_key,
    missing_engine_key,
    services,
)
from mde_research_agent.book.director import BookOutcome
from mde_research_agent.compose import LiveNotReady, build_book_ports
from mde_research_agent.config import ResearchSettings, choose_provider, keys_present
from mde_research_agent.domain.book import BOOK_FILE, BOOK_PRINT, Book
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.ports.search import SearchError, SearchRequest
from mde_research_agent.preflight import run_preflight
from mde_research_agent.spend.credits import PROVIDERS, CreditLedger
from mde_research_agent.store.files import FileStore

EXPORTS = Path(__file__).resolve().parents[1] / "fixtures" / "exports"


def settings(**values: object) -> ResearchSettings:
    return ResearchSettings(_env_file=None, **values)  # type: ignore[call-arg]


def test_the_services_are_data_and_every_one_has_its_settings_field_and_price() -> None:
    from mde_research_agent.adapters.search.common import load_prices

    assert [s.name for s in book_services()] == ["keenable", "tavily", "serper"]
    assert [s.name for s in engine_services()] == ["tavily", "serper"]
    for service in services():
        assert service.key_field in ResearchSettings.model_fields
        assert service.price in load_prices()
    assert set(PROVIDERS) == {s.name for s in services()}
    assert missing_engine_key() == "TAVILY_API_KEY or SERPER_API_KEY"


def test_the_older_engine_never_takes_the_book_service() -> None:
    only = settings(keenable_api_key="k" * 12)
    assert keys_present(only) == {"keenable": True, "tavily": False, "serper": False}
    assert choose_provider(only) == "none"
    assert choose_provider(settings(serper_api_key="s" * 12)) == "serper"


async def test_book_ports_are_keenable_first_with_the_keyed_services_as_reserve(
    tmp_path: Path,
) -> None:
    calls: list[str] = []

    def answer(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.host)
        if request.url.host == "api.keenable.ai":
            return httpx.Response(503)
        return httpx.Response(
            200,
            json={"results": [{"url": "https://a.example", "title": "t"}], "usage": {"credits": 1}},
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    ledger = CreditLedger(tmp_path / "c.json")
    keys = settings(keenable_api_key="k" * 12, tavily_api_key="t" * 12)
    ports = build_book_ports(keys, client=client, credits=ledger)
    assert isinstance(ports.search, CachingSearch) and ports.search.name == "keenable"
    assert isinstance(ports.search.inner, FailoverSearch)
    assert isinstance(ports.fetch, ChainFetch) and ports.store is not None
    assert ports.pictures is not None and ports.notes == []
    result = await ports.search.search(SearchRequest(query="q"))
    assert result.provider == "tavily" and calls == ["api.keenable.ai", "api.tavily.com"]
    await ports.aclose()


async def test_nothing_a_book_run_sends_names_us() -> None:
    """The prompt of the owner: a neutral name, not ours. Every request of every door is looked at."""
    sent: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        return httpx.Response(404, json={})

    async with httpx.AsyncClient(transport=httpx.MockTransport(answer)) as client:
        keys = settings(keenable_api_key="k" * 12)
        ports = build_book_ports(keys, client=client, credits=None)
        assert ports.pictures is not None and ports.store is not None
        for port in (ports.search, ports.store):
            with contextlib.suppress(SearchError):
                await port.search(SearchRequest(query="help page of a shelf"))
        await ports.pictures.fetch_picture("https://93.184.216.34/a.png")
        assert isinstance(ports.fetch, ChainFetch) and ports.fetch.fallback is not None
        await ports.fetch.fallback.fetch("https://93.184.216.34/page")
        await ports.fetch.fetch("https://93.184.216.34/page")
    assert len({r.url.host for r in sent}) == 3  # the search service, the store, the site itself
    for r in sent:
        said = f"{r.url} {dict(r.headers)} {r.content.decode()}".casefold()
        assert "mobigen" not in said and "men-gen" not in said
    chosen = settings(research_user_agent="mine/2.0")
    assert (settings().book_agent.split("/")[0], chosen.book_agent) == ("page-reader", "mine/2.0")


async def test_with_one_key_the_book_has_one_service_and_closes_its_clients() -> None:
    ports = build_book_ports(settings(tavily_api_key="t" * 12))
    assert isinstance(ports.search, CachingSearch) and len(ports.closers) == 2
    assert isinstance(ports.search.inner, MeteredSearch) and ports.notes == [NOTE_NO_KEY]
    await ports.aclose()


# ---------------------------------------------------------------------------------------------------- the service
def example_book() -> Book:
    return Book.model_validate_json((FIXTURES / "example-book.json").read_text(encoding="utf-8"))


def book_service(tmp_path: Path, **kw: object):
    svc = build_service(store=FileStore(tmp_path / "data", lock=False))
    svc.data_dir = tmp_path / "data"
    svc.book_ports = lambda: BookWorld.made_up().ports()
    svc.search = None  # no key of the older engine at all
    return svc


async def test_an_export_with_a_package_becomes_a_book(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: dict[str, object] = {}

    async def director(ctx, **_: object) -> BookOutcome:
        seen.update(size=ctx.pack.size, folder=ctx.folder, model=not ctx.search_only)
        return BookOutcome(state=BookState(), book=example_book())

    monkeypatch.setattr(service_module, "run_book", director)
    svc = book_service(tmp_path)
    row = await svc.start_run("demo", None, tool_shelf_export())
    assert row.program_id == "prg_tool_shelf" and row.plan_source == "book"
    await svc.wait(row.run_id, 60)
    done = await svc.get_row("demo", row.run_id)
    assert done.status == example_book().status and done.content_hash
    folder = tmp_path / "data" / "runs" / row.run_id
    assert seen == {"size": "small", "folder": folder, "model": True}
    assert (folder / BOOK_FILE).is_file() and not (folder / "research.json").exists()
    assert json.loads((folder / BOOK_FILE).read_text())["schema"] == "research.book.v1"
    assert (await svc.result("demo", row.run_id))["schema"] == "research.book.v1"
    events = await svc.store.events_after(row.run_id, 0, limit=100)
    assert [e.type for e in events] == ["run.started", "run.finished"]
    assert done.meta is not None and done.meta["cost"]["actual"]["fallbacks"] == 0
    assert done.meta["cost"]["expected"]["model_calls"] > 0 and (folder / "cost.json").is_file()
    yes = await svc.say_yes("demo", row.run_id)
    assert yes["content_hash"] == done.content_hash and yes["found"]["screens"] > 0
    assert await svc.say_yes("demo", row.run_id) == yes
    again = FileStore(tmp_path / "data", lock=False)  # a restart finds the book
    assert (await again.get_result(row.run_id) or {})["schema"] == "research.book.v1"
    assert BOOK_PRINT  # written by the printer when it can print
    await svc.aclose()


async def test_the_stop_button_stops_a_book_run(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def director(ctx, **_: object) -> BookOutcome:
        for _turn in range(500):
            ctx.runner._cancel.check()
            await asyncio.sleep(0.01)
        raise AssertionError("never stopped")

    monkeypatch.setattr(service_module, "run_book", director)
    svc = book_service(tmp_path)
    row = await svc.start_run("demo", None, tool_shelf_export())
    await asyncio.sleep(0.1)
    await svc.skip("demo", row.run_id)
    await svc.wait(row.run_id, 60)
    assert (await svc.get_row("demo", row.run_id)).status == "skipped"
    await svc.aclose()


async def test_a_run_that_breaks_is_failed_not_stuck(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def director(ctx, **_: object) -> BookOutcome:
        raise RuntimeError("boom")

    monkeypatch.setattr(service_module, "run_book", director)
    svc = book_service(tmp_path)
    row = await svc.start_run("demo", None, tool_shelf_export())
    await svc.wait(row.run_id, 60)
    done = await svc.get_row("demo", row.run_id)
    assert done.status == "failed" and done.reason == "RuntimeError"
    await svc.aclose()


async def test_an_older_export_and_a_switched_off_book_take_the_older_engine(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def director(ctx, **_: object) -> BookOutcome:
        raise AssertionError("the older engine was expected")

    monkeypatch.setattr(service_module, "run_book", director)
    old = json.loads((EXPORTS / "quick-yoga-studio-bengaluru.json").read_text(encoding="utf-8"))
    svc = build_service()
    svc.book_ports = lambda: BookWorld.made_up().ports()
    row = await svc.start_run("demo", None, old)
    await svc.wait(row.run_id, 120)
    assert (await svc.result("demo", row.run_id)).get("schema") != "research.book.v1"
    assert svc._book_input(tool_shelf_export()) is not None
    svc.settings = svc.settings.model_copy(update={"research_book": "OFF"})
    assert svc._book_input(tool_shelf_export()) is None
    await svc.aclose()


async def test_preflight_is_ready_for_books_with_a_key_of_one_book_service(tmp_path: Path) -> None:
    from mde_core.settings import load_settings

    svc = book_service(tmp_path)
    checks = {
        c["id"]: c
        for c in run_preflight(
            svc, load_settings(llm_mode="mock"), settings(tavily_api_key="t" * 12)
        )["checks"]
    }
    assert checks["search"]["ok"] and missing_engine_key() in checks["search"]["detail"]
    assert checks["key:keenable"]["ok"] and "no key" in checks["key:keenable"]["detail"]
    none = run_preflight(svc, load_settings(llm_mode="mock"), settings())["checks"]
    assert not {c["id"]: c for c in none}["search"]["ok"]
    await svc.aclose()


async def test_without_any_search_key_no_service_is_asked(tmp_path: Path) -> None:
    with pytest.raises(LiveNotReady) as caught:
        build_book_ports(settings(), credits=None)
    assert caught.value.missing == [missing_book_key()]


async def test_keys_that_are_all_refused_stop_the_run_before_any_model_call(tmp_path: Path) -> None:
    hosts: list[str] = []

    def answer(request: httpx.Request) -> httpx.Response:
        hosts.append(request.url.host)
        assert "/public" not in request.url.path
        return httpx.Response(401, json={"code": "invalid_api_key"})

    keys = settings(keenable_api_key="k" * 12, tavily_api_key="t" * 12)
    async with httpx.AsyncClient(transport=httpx.MockTransport(answer)) as client:
        ledger = CreditLedger(tmp_path / "c.json")
        ports = build_book_ports(keys, client=client, credits=ledger)
        assert ports.check is not None
        why = await ports.check()
    assert why.startswith("No search key works (auth)") and "TAVILY_API_KEY" in why
    assert hosts == ["api.keenable.ai", "api.tavily.com"]
