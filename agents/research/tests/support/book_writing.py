"""What the tests of the writing half share: the example book as evidence, the mock package as a work list, and a run context
with the real gateway in mock mode. Orders are made here by hand, so these tests do not depend on how step 1 reads a package."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, cast

from mde_contracts.gateway import GatewayClient
from mde_research_agent.book.ask import Asker
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.limits import limits_for
from mde_research_agent.book.pages import save_page_text
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.domain.book import ResearchBook
from mde_research_agent.domain.book_work import (
    LOOK_ORDER,
    AppBrief,
    AppMaterial,
    CastApp,
    FindNote,
    LookFrame,
    Order,
    PageNote,
    StoreFacts,
    WorkList,
)
from mde_research_agent.ids import CounterIds
from support.book_world import EXAMPLE_BOOK, PACKAGE, TODAY, BookWorld
from support.testing import OverrideGateway, make_client

RAW = json.loads(PACKAGE.read_text(encoding="utf-8"))["brief"]["package"]


def example() -> ResearchBook:
    return ResearchBook.model_validate_json(EXAMPLE_BOOK.read_text(encoding="utf-8"))


def words(value: Any) -> str:
    """Every text of a package record, one below the other."""
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        skip = {"mark", "words", "reason", "ref", "edited", "id"}
        return "\n".join(t for k, v in value.items() if k not in skip and (t := words(v)))
    if isinstance(value, list):
        return "\n".join(t for v in value if (t := words(v)))
    return ""


def _order(kind: Any, raw: dict[str, Any], rank: int, **more: Any) -> Order:
    return Order(
        id=raw["id"], kind=kind, name=raw.get("name", ""), text=words(raw), rank=rank, **more
    )


def work_list(only: set[str] | None = None) -> WorkList:
    """The mock package as step 1 hands it on. ``only``: the orders the example book has sheets for."""
    orders: list[Order] = []
    for f in RAW["features"]:
        near = [*f["needs"], *f["leads_to"], *f["screens"]]
        orders.append(_order("feature", f, len(orders), main=f["must"], neighbours=near))
    for p in RAW["paths"]:
        near = [
            *p["screens"],
            *(f["id"] for f in RAW["features"] if set(f["screens"]) & set(p["screens"])),
        ]
        orders.append(_order("path", p, len(orders), main=p["id"] == "P01", neighbours=near))
    for s in RAW["screens"]:
        near = [*s["features"], *(x["to"] for x in s["does"] if x["to"])]
        orders.append(
            _order(
                "screen",
                s,
                len(orders),
                main=bool(s["main_place"]),
                neighbours=near,
                about=s["features"],
            )
        )
    thing = RAW["things"][0]
    orders.append(
        Order(
            id="J01",
            kind="content",
            name=thing["name"],
            text=words(thing),
            about=[thing["id"]],
            neighbours=["S01", "S02"],
        )
    )
    orders.append(
        Order(
            id="H01",
            kind="build",
            name="Taking a photo of damage",
            text="The camera",
            about=["F03", "S04"],
            neighbours=["F03"],
        )
    )
    orders.append(
        Order(
            id="H02",
            kind="build",
            name="Reminder the evening before",
            text="Messages to the phone",
            about=["F04"],
            neighbours=["F04"],
        )
    )
    look_up = RAW["look_ups"][0]
    orders.append(
        Order(
            id="L01",
            kind="look_up",
            name="How long a household keeps a tool",
            text=look_up["question"],
            about=look_up["helps"],
            neighbours=look_up["helps"],
        )
    )
    for r, name in (
        ("R01", "Longest loan"),
        ("R02", "Tools at the same time"),
        ("R04", "Time of the reminder"),
    ):
        rule = next(x for x in RAW["rules"] if x["id"] == r)
        orders.append(Order(id=r, kind="figure", name=name, text=rule["text"]))
    orders.append(Order(id=LOOK_ORDER, kind="look", name="The look", text=words(RAW["look"])))
    refused = [n for n in RAW["not_included"] if n["kind"] == "refused"]
    numbered = {
        x["id"]: x.get("name") or x.get("text") or x.get("what") or x.get("question") or x["id"]
        for part in (
            "people",
            "groups",
            "features",
            "not_included",
            "paths",
            "rules",
            "messages",
            "things",
            "services",
            "screens",
            "assumed",
            "open_points",
            "look_ups",
        )
        for x in RAW[part]
    }
    look = RAW["look"]
    return WorkList(
        app=AppBrief(
            name="Shed Key",
            sentence=RAW["app"]["sentence"]["text"],
            problem=RAW["app"]["problem"]["text"],
            niche=RAW["niche"]["who"]["text"],
            kind_words=["tool library", "borrow tools"],
            languages=["en"],
            people=[p["name"] for p in RAW["people"]],
            look=LookFrame(
                style=look["style"]["label"],
                colours=look["colours"]["own_words"],
                palette={k: v for k, v in look["palette"].items() if v.startswith("#")},
                letters=look["letters"]["text"],
                tone=look["tone"]["text"],
                pictures=look["pictures"]["text"],
                main_layout=look["main_layout"],
                avoid=[a["text"] for a in look["avoid"]],
                dark_refused=True,
            ),
        ),
        orders=[o for o in orders if only is None or o.id in only],
        stop=[t for n in refused for t in (n["what"], *n["also_called"], *n["falls_away"])],
        later=[n["what"] for n in RAW["not_included"] if n["kind"] == "later"],
        package_text=words(RAW),
        package_numbers=numbered,
    )


IN_EXAMPLE = {
    "F01",
    "F02",
    "F03",
    "P01",
    "S01",
    "J01",
    "H01",
    "H02",
    "L01",
    "R01",
    "R02",
    "R04",
    LOOK_ORDER,
}
"""The orders the example book has a sheet for. The mock package has five more (F04, P02, S02, S03, S04)."""


def evidence(book: ResearchBook) -> Evidence:
    """The example book as the evidence its sheets were written from."""
    pages = [
        PageNote(
            id=q.id,
            url=q.url,
            title=q.title,
            kind=q.kind,
            app=q.app,
            language=q.language,
            published=q.published,
            read_on=q.read_on,
        )
        for q in book.sources
    ]
    cast = [
        CastApp(
            id=a.id,
            name=a.name,
            kind=a.kind,
            why=a.why,
            help_url=a.help_url,
            store=StoreFacts(
                name=a.name,
                url=a.store_url,
                category=a.category,
                rating=a.rating.split(" ")[0],
                ratings=int(a.rating.split(", ")[1].split(" ")[0].replace(",", "")),
            ),
        )
        for a in book.apps
    ]
    material = [
        AppMaterial(
            app=c,
            pages=[p.id for p in pages if p.app == c.id and p.kind != "review"],
            review_pages=[p.id for p in pages if p.app == c.id and p.kind == "review"],
        )
        for c in cast
    ]
    return Evidence(
        cast=cast,
        material=material,
        apps=list(book.apps),
        must_have=list(book.must_have),
        finds=[FindNote(find=f, page=f.source) for f in book.finds],
        layouts=list(book.layouts),
        pages=pages,
    )


async def fill_pages(ctx: BookContext, ev: Evidence) -> None:
    """Put the texts of the made-up web into the run folder."""
    fetch = BookWorld().fetcher
    for page in ev.pages:
        save_page_text(ctx.folder, page, (await fetch.fetch(page.url)).text)


def context(
    tmp_path: Path,
    work: WorkList | None = None,
    *,
    overrides: dict[str, Any] | None = None,
    model: bool = True,
) -> tuple[BookContext, OverrideGateway]:
    """A run context over the real gateway in mock mode; ``overrides`` scripts single calls."""
    from mde_research_agent.calls.book import (
        builder_check,
        enhance_sheet,
        look,
        mend,
        profile,
        summary,
        write_sheet,
    )

    specs = [
        s
        for m in (profile, write_sheet, builder_check, enhance_sheet, mend, look, summary)
        for s in m.SPECS
    ]
    gateway = OverrideGateway(make_client(specs), overrides)
    folder = RunFolder(tmp_path)
    trace = Trace(folder)
    client = cast(GatewayClient, gateway)
    runner = CallRunner(client, run_id="rrn_test", ids=CounterIds()) if model else None
    ctx = BookContext(
        work=work or work_list(),
        limits=limits_for("small")[0],
        ports=BookWorld().ports(),
        ask=Asker(runner, folder, trace),
        folder=folder,
        trace=trace,
        today=TODAY,
        label="mock",
    )
    ctx.numbers.seen(["K028", "Y03", "X04", "Q014", "Z01"])
    return ctx, gateway
