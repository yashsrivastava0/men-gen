"""What a book run will cost, said before it starts, and what it did cost, written when it ends.

The estimate is code only: the orders of the package, the limits of its size and ``data/book/estimate.yaml`` give the
number of calls and searches; the gateway's price list gives the money for the model each route names today. It also says
whether the money left can carry the run, so that no run is started that would stop halfway.
"""

from __future__ import annotations

import json
import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

import yaml
from pydantic import BaseModel, ConfigDict

from mde_core.money import usd_to_micros
from mde_core.settings import Settings
from mde_llm_gateway import FileLedger
from mde_llm_gateway.pricing import Pricing
from mde_research_agent.adapters.search.common import load_prices, price_int
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.limits import DATA, Limits, limits_for
from mde_research_agent.book.orders import make_orders
from mde_research_agent.book.questions import allowances
from mde_research_agent.book.trace import read_trace
from mde_research_agent.domain.book_run import Order
from mde_research_agent.intake.pack import Pack
from mde_research_agent.spend import ledger_run_spend

COST_FILE = "cost.json"
GUARD_SHARE = Decimal(
    "0.8"
)  # the gateway refuses ordinary calls above this share of LLM_BUDGET_USD


class Estimate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    size: str  # the package's own size, which sets the limits of the run
    orders: int
    full_sheets: int
    short_sheets: int
    model_calls: int
    input_tokens: int
    output_tokens: int
    model_usd: float
    searches: int
    search_usd_if_reserve: float  # what the searches cost if the paid reserve has to do every one


class Actual(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model_calls: int
    fallbacks: int  # calls that gave no answer: their fixed fallback text was used
    input_tokens: int
    output_tokens: int
    model_usd: float
    searches: int
    search_usd: float
    pages: int


@dataclass(frozen=True)
class Planned:
    """What the order planner reads of a run, for a package no run has started yet."""

    pack: Pack
    limits: Limits
    languages: tuple[str, ...] = ()
    only: frozenset[str] = frozenset()


def planned(pack: Pack, changes: Mapping[str, Any] | None = None) -> Planned:
    parts = len(pack.features) + len(pack.paths) + len(pack.screens)
    return Planned(pack, limits_for(pack.size, changes, parts=parts))


@lru_cache(maxsize=1)
def _table() -> dict[str, Any]:
    return yaml.safe_load((DATA / "estimate.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def _units(orders: Sequence[Order], limits: Limits, pages: int) -> dict[str, int]:
    sheets = [o for o in orders if o.kind in ("feature", "path", "screen")]
    short = sum(1 for o in sheets if o.depth == "short")
    return {
        "one": 1,
        "app": limits.apps,
        "picture": limits.pictures,
        "page": pages,
        "order": len(orders),
        "full": len(sheets) - short,
        "short": short,
    }


def estimate(
    ctx: BookContext | Planned, core: Settings, pricing: Pricing | None = None
) -> Estimate:
    """What this run is expected to use. Nothing is called and nothing is searched."""
    table, limits = _table(), ctx.limits
    run = cast("BookContext", ctx)  # the planner reads only what Planned has
    orders, _ = make_orders(run)
    pages = min(limits.pages, table["pages_per_order"] * len(orders))
    units = _units(orders, limits, pages)
    prices = pricing or Pricing.for_settings(core)
    calls = tokens_in = tokens_out = micros = 0
    for row in table["calls"].values():
        n = math.ceil(row["per_unit"] * units[row["unit"]])
        model = core.model_for_route(row["route"])
        calls += n
        tokens_in += n * row["in"]
        tokens_out += n * row["out"]
        micros += n * prices.usage_cost_micros(
            model, input_tokens=row["in"], cached_input_tokens=0, output_tokens=row["out"]
        )
    questions = sum(allowances(run, orders, 0).values())
    searches = min(
        limits.searches,
        round(questions * table["searches_per_question"])
        + table["searches_per_app"] * limits.apps
        + table["searches_extra"],
    )
    per_credit = price_int(load_prices()["tavily"], "micros_per_credit")
    return Estimate(
        size=ctx.pack.size,
        orders=len(orders),
        full_sheets=units["full"],
        short_sheets=units["short"],
        model_calls=calls,
        input_tokens=tokens_in,
        output_tokens=tokens_out,
        model_usd=round(micros / 1e6, 3),
        searches=searches,
        search_usd_if_reserve=round(searches * per_credit / 1e6, 3),
    )


def money_left(core: Settings, per_run_usd: Decimal) -> Decimal:
    """The model money one new run can still use: its own cap, and what is left under the cap of all runs together."""
    spent = Decimal(FileLedger(core.llm_budget_ledger).peek().spent_micros) / usd_to_micros("1")
    return min(per_run_usd, max(core.llm_budget_usd * GUARD_SHARE - spent, Decimal(0)))


def too_dear(e: Estimate, left: Decimal, *, already: float = 0.0) -> str:
    """Why the run must not start: the money left cannot finish it. "" when it can. ``already``: what an earlier part of
    this run paid, which the estimate holds and will not be paid again."""
    need = Decimal(str(e.model_usd)) * Decimal(str(_table()["room"])) - Decimal(str(already))
    if need <= left:
        return ""
    return (
        f"The budget cannot finish this run: it needs about USD {need:.2f} of model calls and USD "
        f"{left:.2f} is left. Nothing was started."
    )


def said(e: Estimate, model: str = "") -> str:
    """The estimate in two lines, for the person."""
    return (
        f"expected: {e.orders} orders ({e.full_sheets} full sheets, {e.short_sheets} short), about "
        f"{e.model_calls} model calls{f' of {model}' if model else ''} (USD {e.model_usd:.2f}), "
        f"{e.searches} searches (USD 0.00 on the first service, up to USD {e.search_usd_if_reserve:.2f} "
        "if the paid reserve has to do them)"
    )


def actual(folder: Path, *, ledger: Path | None = None, run_id: str = "") -> Actual:
    """What a run used, from its trace (a run that went on counts every part of it once). The money is what the gateway's
    ledger holds for the run: the trace has only the answer a call ended with, not its tries and the longer retry."""
    lines = read_trace(folder)
    calls = [x for x in lines if x.kind == "call" and not x.cached]
    searches = [x for x in lines if x.kind == "search" and not x.cached and not x.error]
    return Actual(
        model_calls=len(calls),
        fallbacks=sum(1 for x in calls if x.error),
        input_tokens=sum(x.tokens_in for x in calls),
        output_tokens=sum(x.tokens_out for x in calls),
        model_usd=round(
            max(sum(x.cost_micros for x in calls), ledger_run_spend(ledger, run_id)) / 1e6, 4
        ),
        searches=len(searches),
        search_usd=round(sum(x.cost_micros for x in lines if x.kind == "search") / 1e6, 4),
        pages=sum(1 for x in lines if x.kind == "page" and not x.cached and not x.error),
    )


def cost_said(used: Actual, expected: Mapping[str, Any] | None) -> str:
    """What the run used, beside what was expected of it."""
    was = f" (expected USD {expected['model_usd']:.2f})" if expected else ""
    return (
        f"model calls cost: USD {used.model_usd:.3f}{was}; {used.input_tokens} tokens in, "
        f"{used.output_tokens} out; fallbacks: {used.fallbacks}"
    )


def write_cost(
    folder: Path, expected: Estimate | None, *, ledger: Path | None = None, run_id: str = ""
) -> Actual:
    """``cost.json``: the estimate of the first start beside what the run has used so far."""
    path = Path(folder) / COST_FILE
    old = read_cost(folder)
    before = old.get("expected") or (expected.model_dump() if expected else None)
    used = actual(folder, ledger=ledger, run_id=run_id)
    path.write_text(
        json.dumps({"expected": before, "actual": used.model_dump()}, indent=1) + "\n",
        encoding="utf-8",
    )
    return used


def read_cost(folder: Path) -> dict[str, Any]:
    path = Path(folder) / COST_FILE
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
