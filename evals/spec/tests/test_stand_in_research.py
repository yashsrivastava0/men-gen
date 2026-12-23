"""The Research half of the stand-in loop: searches and answers come from files, the real engine reads and checks."""

from __future__ import annotations

import asyncio
import json
from datetime import date
from pathlib import Path

import pytest

from evals.spec import stand_in, stand_in_research
from mde_core.errors import CassetteMissing
from mde_research_agent.devtools import fake_search, load_doubles

ROOT = Path(__file__).resolve().parents[3]
EXPORT = ROOT / "docs/compass/research-inputs/synthetic-medium-school-parents-dakar.json"
AS_OF = date(2026, 11, 11)
SIZES = {"targets": 3, "risk_topics": 1, "variants": 1, "pages": 1}
MAX_ROUNDS = 25


def _round(work: Path, fetch=None):
    export = json.loads(EXPORT.read_text(encoding="utf-8"))
    return asyncio.run(
        stand_in_research.run_round(
            work, export, as_of=AS_OF, fetch=fetch, online=False, sizes=SIZES
        )
    )


def _fake_fetch(world):
    load_doubles()
    from support.fakes import FakeFetch  # type: ignore[import-not-found]

    return FakeFetch(world)


def _write_hits(work: Path, search) -> None:
    """Play the person who does the searches that were asked for."""
    for path in sorted((work / "searches").glob("*.request.json")):
        out = path.with_name(path.name.replace(".request", ""))
        if out.exists():
            continue
        query = json.loads(path.read_text(encoding="utf-8"))["query"]
        hits = search.world.hits_for(query, 3)
        rows = [{"url": h.url, "title": h.title, "snippet": h.snippet} for h in hits]
        out.write_text(json.dumps(rows), encoding="utf-8")


def test_round_after_round_ends_in_a_research_file_whose_quotes_are_on_the_pages(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = stand_in.FileProvider.complete

    async def complete(self, request):
        try:
            return await real(self, request)
        except CassetteMissing as exc:  # play the person who writes the answer for the next round
            text = (await self._mock.complete(request)).text
            (self.answers / f"{exc.args[0]}.json").write_text(text, encoding="utf-8")
            raise

    monkeypatch.setattr(stand_in.FileProvider, "complete", complete)
    work, search = tmp_path / "work", fake_search("fake")
    fetch = _fake_fetch(search.world)
    out = {}
    for _ in range(MAX_ROUNDS):
        out = _round(work, fetch)
        _write_hits(work, search)
        if not out["pending"] and not out["pending_searches"]:
            break
    assert "research" in out, out
    assert out["facts"] > 0
    assert out["quote_check"]["quotes"] == out["quote_check"]["found_on_page"] > 0
    assert out["research"]["run"]["writer_model"] == stand_in_research.WRITER
    assert stand_in_research.check(work) == []

    stand_in_research.save(tmp_path / "out", work, out)
    saved = json.loads((tmp_path / "out" / "research.json").read_text(encoding="utf-8"))
    assert saved["brief_hash"] == out["research"]["brief_hash"]
    assert (tmp_path / "out" / "report.md").read_text(encoding="utf-8").strip()

    # The pages are kept: the same result again without any web.
    before = len(fetch.fetched)
    again = _round(work)
    assert again["facts"] == out["facts"] and len(fetch.fetched) == before


def test_the_first_round_asks_for_the_plan_and_reads_no_page(tmp_path: Path) -> None:
    out = _round(tmp_path)
    assert [p["call"] for p in out["pending"]] == ["rsch.plan"]
    assert out["pages"] == 0 and "research" not in out


def test_a_wrong_file_is_named(tmp_path: Path) -> None:
    for folder in ("searches", "answers"):
        (tmp_path / folder).mkdir()
    (tmp_path / "searches" / "a.json").write_text('[{"url": "not a link"}]', encoding="utf-8")
    (tmp_path / "searches" / "b.json").write_text('[{"title": "no url"}]', encoding="utf-8")
    (tmp_path / "answers" / "rsch.plan-main-0000000000000000.json").write_text(
        "{}", encoding="utf-8"
    )
    (tmp_path / "answers" / "no.call-main-0000000000000000.json").write_text("{}", encoding="utf-8")
    problems = "\n".join(stand_in_research.check(tmp_path))
    for part in ("not a web address", "b.json: KeyError", "rsch.plan-main", "no such call"):
        assert part in problems
