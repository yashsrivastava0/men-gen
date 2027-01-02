"""The driver of the live proof, offline: every script plays from the first line to the yes, and the limit holds."""

from __future__ import annotations

import asyncio
from decimal import Decimal
from pathlib import Path

from evals.compass.live_talk import NAMES, run


async def test_every_script_plays_to_the_yes(tmp_path: Path) -> None:
    for r in await run(NAMES, tmp_path, Decimal("1.00")):
        assert r["state"] == "APPROVED" and r["mode"] == "mock" and r["cost_micros"] == 0
        assert not r["fallbacks"] and not r["findings"]
        assert (tmp_path / r["talk"] / "out" / "package.md").stat().st_size > 1000
        assert (tmp_path / r["talk"] / "out" / "export.json").exists()


async def test_after_three_answers_the_rest_is_decided(tmp_path: Path) -> None:
    (r,) = await run(["short"], tmp_path, Decimal("0.50"))
    assert r["state"] == "APPROVED" and len(r["questions"]) == 3
    assert not r["fallbacks"] and not r["findings"]
    assert (tmp_path / "short" / "out" / "export.json").exists()


async def test_no_talk_starts_when_the_limit_is_used_up(tmp_path: Path) -> None:
    (only,) = await run(["small"], tmp_path, Decimal("0"))
    assert "skipped" in only and len(await asyncio.to_thread(lambda: list(tmp_path.iterdir()))) == 0
