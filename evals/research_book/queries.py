"""``python -m evals.research_book.queries --real [--json <file>]``: every case of ``queries.yaml`` through the agent's own
search, and how many of the first ten hits are good. ``--world`` uses the made-up web of the tests."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.book.page_kinds import kind_of
from mde_research_agent.book.steering import load
from mde_research_agent.ports.search import SearchError, SearchHit, SearchPort, SearchRequest

CASES_FILE = Path(__file__).parent / "queries.yaml"
TOP = 10


def load_cases(path: Path = CASES_FILE) -> list[dict[str, Any]]:
    return yaml.safe_load(path.read_text(encoding="utf-8"))["cases"]  # type: ignore[no-any-return]


def good(hit: SearchHit, want: dict[str, Any]) -> bool:
    host = hit.url.split("/")[2].lower() if "//" in hit.url else ""
    if any(host == h or host.endswith(f".{h}") for h in want.get("hosts", [])):
        return True
    text = f"{hit.title} {hit.snippet} {hit.url}".casefold()
    words = sum(1 for w in want.get("words", []) if w.casefold() in text)
    if words < want.get("min_words", 1):
        return False
    kind = kind_of(hit.url, hit.title)
    return kind != "agency" and (not want.get("kinds") or kind in want["kinds"])


async def one(
    port: SearchPort, query: str, want: dict[str, Any], sites: Sequence[str] = ()
) -> dict[str, Any]:
    """``sites``: the family searches only these addresses, as in a run (``families.yaml``)."""
    asked = SearchRequest(
        query=query,
        max_results=TOP,
        domain_mode="restrict" if sites else "none",
        domains=tuple(sites),
    )
    try:
        hits = (await port.search(asked)).hits[:TOP]
    except SearchError as exc:
        return {"query": query, "error": exc.kind, "hits": 0, "good": 0, "agency": 0}
    return {
        "query": query,
        "hits": len(hits),
        "good": sum(1 for h in hits if good(h, want)),
        "agency": sum(1 for h in hits if kind_of(h.url, h.title) == "agency"),
    }


async def run(port: SearchPort, cases: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for case in cases:  # one after the other: the service counts calls a second
        family = load("families")["families"].get(case["family"], {})
        sites = family.get("sites", ()) if port.capabilities.domain_restrict else ()
        row = {
            "id": case["id"],
            "family": case["family"],
            **await one(port, case["query"], case["good"], sites),
        }
        if case.get("bad"):
            row["bad"] = await one(port, case["bad"], case["good"])
        out.append(row)
    return out


def table(rows: Sequence[dict[str, Any]]) -> str:
    lines = []
    for r in rows:
        bad = f"   bad counterpart {r['bad']['good']} of {r['bad']['hits']}" if "bad" in r else ""
        error = f"   ERROR {r['error']}" if r.get("error") else ""
        lines.append(
            f"{r['id']:<24} {r['good']:>2} of {r['hits']:<2} agency {r['agency']}{bad}{error}"
        )
    lines.append(
        f"good hits in all: {sum(r['good'] for r in rows)} of {sum(r['hits'] for r in rows)}"
    )
    return "\n".join(lines)


async def _real(cases: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    from mde_research_agent.compose import build_book_ports
    from mde_research_agent.config import load_research_settings

    ports = build_book_ports(load_research_settings())
    try:
        if ports.search is None:
            raise SystemExit("no search service")
        return await run(ports.search, cases)
    finally:
        await ports.aclose()


def main(argv: Sequence[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    where = p.add_mutually_exclusive_group(required=True)
    where.add_argument("--real", action="store_true", help="the real search service")
    where.add_argument("--world", action="store_true", help="the made-up web of the tests")
    p.add_argument("--only", default="", help="case ids, separated by commas")
    p.add_argument("--json", type=Path)
    args = p.parse_args(argv)
    wanted = {x for x in args.only.split(",") if x}
    cases = [c for c in load_cases() if not wanted or c["id"] in wanted]
    if args.world:
        from mde_research_agent.devtools import book_ports_offline

        rows = asyncio.run(run(book_ports_offline().search, cases))
    else:
        rows = asyncio.run(_real(cases))
    if args.json:
        args.json.write_text(
            json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    sys.stdout.write(f"{table(rows)}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
