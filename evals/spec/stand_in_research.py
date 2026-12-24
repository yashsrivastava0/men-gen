"""Run the real Research engine with searches and model answers that come from files.

The Research half of ``stand_in.py``. The engine, its plan, its page reader, its quote check and its assembler are the real
ones, and the pages are REAL web pages: the engine's own reader fetches them (robots.txt respected) and keeps a copy under
``<work>/pages`` so a later round reads the same text. Two things come from files:

* a web search: the request is written to ``<work>/searches/<key>.request.json``, the hits are read from
  ``<work>/searches/<key>.json`` (a JSON list of ``{"url", "title", "snippet", "published"}``);
* a model call: as in ``stand_in.py`` (``<work>/requests`` and ``<work>/answers``).

    uv run python -m evals.spec.stand_in_research run --work <dir> --compass <export.json> --out <folder>
    uv run python -m evals.spec.stand_in_research check --work <dir>

One ``run`` is one round. When nothing is pending the result is written to ``--out``, and every quote is looked up once more
on its stored page. The plan is smaller than a live run's (``SMALL``), so the result holds fewer facts.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import gzip
import hashlib
import json
import sys
from collections import Counter
from collections.abc import Sequence
from dataclasses import asdict
from datetime import date
from pathlib import Path
from typing import Any

import httpx
from pydantic import ValidationError

from evals.spec.stand_in import FileProvider
from mde_core.clock import SystemClock
from mde_core.errors import CassetteMissing
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_research_agent.adapters.fetch.http import HttpFetcher
from mde_research_agent.adapters.recording import RecordingFetch, ReplayFetch
from mde_research_agent.assemble.output import assemble_output
from mde_research_agent.calls.registry import all_specs
from mde_research_agent.catalog import load_catalog
from mde_research_agent.config import ResearchSettings, gateway_config, research_budget_config
from mde_research_agent.core.quotes import normalize_with_offsets, verify_quote
from mde_research_agent.core.urls import canonical_url
from mde_research_agent.engine.director import Director
from mde_research_agent.engine.factory import new_context
from mde_research_agent.ids import CounterIds, UlidIds
from mde_research_agent.intake import read_export
from mde_research_agent.metrics import run_metrics
from mde_research_agent.ports.fetch import FetchedPage, FetchPort
from mde_research_agent.ports.search import Capabilities, SearchHit, SearchRequest, SearchResult
from mde_research_agent.report import render_report
from mde_research_agent.validators import ValidationContext, run_all
from mde_research_agent.validators.registry import must_refuse

WRITER = "stand-in (assistant subagents)"
SMALL = {"targets": 12, "risk_topics": 6, "variants": 2, "pages": 2, "provider_followups": 0}
SECONDS = 3600


class FileSearch:
    """A search provider whose results are files. A missing one is written down as a request and finds nothing."""

    name = "web-search-by-hand"
    capabilities = Capabilities(
        country=True,
        language=True,
        domain_prefer=True,
        domain_restrict=True,
        exact_match=True,
        time_range=True,
    )

    def __init__(self, folder: Path) -> None:
        self.dir = folder
        self.pending: list[dict[str, Any]] = []
        folder.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def asked(request: SearchRequest) -> dict[str, Any]:
        return {k: v for k, v in asdict(request).items() if v not in (None, (), False, "none")}

    def stem(self, request: SearchRequest) -> str:
        raw = json.dumps(self.asked(request), sort_keys=True, default=str)
        return hashlib.sha256(raw.encode()).hexdigest()[:24]

    async def search(self, request: SearchRequest) -> SearchResult:
        key = self.stem(request)
        path = self.dir / f"{key}.json"
        if not path.is_file():
            asked = self.asked(request)
            (self.dir / f"{key}.request.json").write_text(
                json.dumps(asked, indent=1, ensure_ascii=False), encoding="utf-8"
            )
            self.pending.append({"key": key, "query": request.query})
            return SearchResult(hits=(), provider=self.name)
        rows = json.loads(path.read_text(encoding="utf-8-sig"))
        hits = tuple(
            SearchHit(
                url=r["url"],
                title=r.get("title") or "",
                snippet=r.get("snippet") or "",
                published=date.fromisoformat(r["published"]) if r.get("published") else None,
                rank=n,
            )
            for n, r in enumerate(rows, 1)
        )
        return SearchResult(hits=hits, provider=self.name)


class KeptPages:
    """The stored copy of a page when there is one, else the real page (which is then stored)."""

    def __init__(self, folder: Path, live: FetchPort | None) -> None:
        self.dir, self.kept = folder, ReplayFetch(folder)
        self.live = RecordingFetch(live, folder) if live is not None else None

    async def fetch(self, url: str) -> FetchedPage:
        if self.live is None or self._stored(url):
            return await self.kept.fetch(url)
        return await self.live.fetch(url)

    def _stored(self, url: str) -> bool:
        key = hashlib.sha256(canonical_url(url).encode()).hexdigest()[:24]
        return (self.dir / "fetch" / f"{key}.json.gz").is_file()


class StandInDirector(Director):
    """The real director. It does not plan a next step on answers that are still missing."""

    waiting: Any = None

    def _hold(self) -> None:
        if self.waiting():
            raise CassetteMissing("answers of this step are missing")

    async def _provider_followups(self) -> None:
        self._hold()
        await super()._provider_followups()

    async def _gap_followups(self, open_: Any, round_no: int) -> Any:
        self._hold()
        return await super()._gap_followups(open_, round_no)


class _Events:
    def __init__(self) -> None:
        self.events: list[Any] = []

    async def append_event(self, event: Any) -> None:
        self.events.append(event)


def small_catalog(klass: str, sizes: dict[str, int]) -> Any:
    """The product's catalog with fewer topics, searches and pages. Nothing else is changed."""
    cat = load_catalog()
    c = cat.ceilings
    row = getattr(c, klass)
    row = row.model_copy(
        update={
            "soft": row.soft.model_copy(update={"targets": sizes["targets"], "seconds": SECONDS}),
            "hard": row.hard.model_copy(update={"seconds": SECONDS}),
            "risk_topics": sizes["risk_topics"],
            "provider_followups": sizes["provider_followups"],
        }
    )
    pages = c.pages_per_topic.model_copy(update={"min": sizes["pages"], "max": sizes["pages"]})
    ceilings = c.model_copy(
        update={klass: row, "pages_per_topic": pages, "variants_per_topic": sizes["variants"]}
    )
    return cat.model_copy(update={"ceilings": ceilings})


def recheck_quotes(evidence: dict[str, Any]) -> dict[str, int]:
    """Every kept quote, looked up again on the stored text of its page."""
    pages = {p["id"]: normalize_with_offsets(p["text"]) for p in evidence["pages"]}
    kept = [a for a in evidence["atoms"] if a["status"] == "verified"]
    found = sum(1 for a in kept if verify_quote(pages[a["page_id"]], a["quote"]).ok)
    return {"quotes": len(kept), "found_on_page": found}


async def run_round(
    work: Path,
    export: dict[str, Any],
    *,
    as_of: date | None = None,
    fetch: FetchPort | None = None,
    online: bool = True,
    sizes: dict[str, int] | None = None,
) -> dict[str, Any]:
    """One fresh run as far as the files go."""
    clock = SystemClock()
    core, cfg = Settings(llm_mode="mock"), ResearchSettings()
    inp = read_export(export, load_catalog())
    klass = inp.load.load_class if inp.load else "standard"
    cat = small_catalog(klass, {**SMALL, **(sizes or {})})
    provider = FileProvider(work)
    search = FileSearch(work / "searches")
    events = _Events()
    started = clock.now()
    async with httpx.AsyncClient(timeout=20.0, trust_env=False) as client:
        live = fetch or (
            HttpFetcher(client=client, user_agent=cfg.research_user_agent) if online else None
        )
        gateway = InProcessGatewayClient(
            create_gateway(
                core,
                StaticRegistry([c.spec for c in all_specs()]),
                provider=provider,
                clock=clock,
                config=gateway_config(offline=True),
                budget_config=research_budget_config(
                    core.llm_budget_usd, cfg.research_live_budget_usd
                ),
            )
        )
        ctx = new_context(
            inp=inp,
            catalog=cat,
            search=search,
            fetch=KeptPages(work / "pages", live),
            gateway=gateway,
            events=events,
            clock=clock,
            ids=CounterIds(),
            run_id=UlidIds().new("rrn"),
            as_of=as_of or clock.now().date(),
            checker_vendor="same",
        )
        director = StandInDirector(ctx)
        director.waiting = lambda: bool(provider.pending or search.pending)
        result = await director.execute()
        rest = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
        if rest:  # calls started next to the one that had no answer
            await asyncio.wait(rest, timeout=180)
        output, evidence = (None, {})
        if not (provider.pending or search.pending):
            with contextlib.suppress(CassetteMissing):  # the last call: its request is listed below
                output, evidence = await assemble_output(
                    ctx, result, use_model=True, started_at=started, finished_at=clock.now()
                )
    out: dict[str, Any] = {
        "status": result.status,
        "reason": result.reason,
        "topics": Counter(ts.status for ts in ctx.targets.values()),
        "facts": ctx.verified_count(),
        "pages": len(ctx.pages),
        "unreadable": len(ctx.unreadable),
        "answered": provider.answered,
        "pending_searches": search.pending,
        "pending": sorted(
            {p["stem"]: p for p in provider.pending}.values(), key=lambda r: r["stem"]
        ),
    }
    if output is None or provider.pending:
        return out
    research = output.to_json_dict()
    research["run"].update(writer_model=WRITER, checker_model=WRITER)
    row = cat.ceilings.for_class(klass)
    found = run_all(
        ValidationContext(
            output=research,
            evidence=evidence,
            inp=inp,
            catalog=cat,
            plan=ctx.plan,
            events=events.events,
            ceilings_hard=row.hard.model_dump(),
            store_tokens=row.store_tokens,
            chunk_items=row.chunk_items,
            digest_tokens=row.digest_tokens,
        )
    )
    if refused := must_refuse(found):
        raise SystemExit("; ".join(f"{v.rule} {v.message}" for v in refused))
    errors = [v for v in found if v.severity == "error"]
    research["validation"] = {
        "errors": len(errors),
        "warnings": len(found) - len(errors),
        "by_rule": dict(sorted(Counter(v.rule for v in found).items())),
    }
    out |= {"research": research, "evidence": evidence, "quote_check": recheck_quotes(evidence)}
    out["violations"] = [f"{v.rule} {v.severity}: {v.message}" for v in found][:20]
    return out


def save(out_dir: Path, work: Path, result: dict[str, Any]) -> None:
    """The three files a saved Research output has. The page texts stay in the work folder."""
    research, evidence = result["research"], result["evidence"]
    out_dir.mkdir(parents=True, exist_ok=True)

    def put(path: Path, text: str) -> None:
        path.write_text(text.rstrip() + "\n", encoding="utf-8", newline="\n")

    put(out_dir / "research.json", json.dumps(research, indent=1, ensure_ascii=False))
    put(out_dir / "report.md", render_report(research, evidence))
    metrics = run_metrics(research, evidence)
    summary = {
        "mode": "stand-in",
        "note": "Real pages read by the real engine; searches and model answers came from files.",
        "run_id": research["run"]["run_id"],
        "quote_check": result["quote_check"],
        **{
            k: metrics[k]
            for k in ("items", "by_kind", "evidence", "extraction", "checker", "budget")
        },
    }
    put(out_dir / "summary.json", json.dumps(summary, indent=1, ensure_ascii=False))
    with gzip.open(work / "evidence.json.gz", "wt", encoding="utf-8") as fh:
        json.dump(evidence, fh, ensure_ascii=False)


def check(work: Path) -> list[str]:
    """What is wrong with the files somebody wrote: a hit list or an answer that the engine could not read."""
    problems: list[str] = []
    for path in sorted((work / "searches").glob("*.json")):
        if path.name.endswith(".request.json"):
            continue
        try:
            rows = json.loads(path.read_text(encoding="utf-8-sig"))
            for r in rows:
                if not str(r["url"]).startswith("http"):
                    problems.append(f"{path.name}: {r['url']} is not a web address")
                if r.get("published"):
                    date.fromisoformat(r["published"])
        except (ValueError, KeyError, TypeError) as exc:
            problems.append(f"{path.name}: {type(exc).__name__} {exc}")
    models = {c.spec.id: c.spec.output_model for c in all_specs()}
    for path in sorted((work / "answers").glob("*.json")):
        model = models.get(path.name.rsplit("-", 2)[0])
        if model is None:
            problems.append(f"{path.name}: no such call")
            continue
        try:
            model.model_validate_json(path.read_text(encoding="utf-8-sig"))
        except ValidationError as exc:
            problems += [
                f"{path.name}: {'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:6]
            ]
    return problems


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Research with searches and answers from files")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="one round")
    r.add_argument("--work", type=Path, required=True)
    r.add_argument("--compass", type=Path, required=True)
    r.add_argument("--out", type=Path, help="where the finished result goes")
    r.add_argument("--as-of", type=date.fromisoformat, help="keep it the same in every round")
    r.add_argument("--no-web", action="store_true", help="read only pages that are already stored")
    c = sub.add_parser("check", help="check the files somebody wrote")
    c.add_argument("--work", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "check":
        problems = check(args.work)
        sys.stdout.write("\n".join(problems or ["ok"]) + "\n")
        return 1 if problems else 0
    configure_logging("ERROR")
    export = json.loads(args.compass.read_text(encoding="utf-8"))
    result = asyncio.run(run_round(args.work, export, as_of=args.as_of, online=not args.no_web))
    if "research" in result and args.out:
        save(args.out, args.work, result)
    shown = {k: v for k, v in result.items() if k not in ("research", "evidence")}
    sys.stdout.write(json.dumps(shown, indent=1, ensure_ascii=False) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
