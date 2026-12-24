"""Every Compass export we keep in ``docs/compass`` still loads, and its Brief still has the hash it was approved with."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.hashing import brief_hash

ROOT = Path(__file__).resolve().parents[4] / "docs/compass"
FILES = sorted([*ROOT.glob("outputs/*.json"), *ROOT.glob("research-inputs/*.json")])
# the hash written in this one never fitted its Brief (edited by hand once); what it gives today must not move either
WRITTEN_WRONG = {
    "hospital-chain-enterprise.json": "15909deace",
}


@pytest.mark.parametrize("file", FILES, ids=lambda f: f"{f.parent.name}/{f.stem}")
def test_an_old_export_loads_and_keeps_its_hash(file: Path) -> None:
    raw: dict[str, Any] = json.loads(file.read_text(encoding="utf-8"))
    body = {k: v for k, v in raw["brief"].items() if not k.startswith("_")}
    brief = Brief.model_validate(body)
    stored = str(
        raw.get("hash")
        or raw.get("brief_hash")
        or raw["brief"].get("_hash")
        or (raw.get("session") or {}).get("approved_hash")
        or raw["approval"]["hash"]
    )
    if "package" not in body:
        assert brief.package is None
    assert brief_hash(brief).startswith(WRITTEN_WRONG.get(file.name, stored))


def test_there_are_old_exports_to_check() -> None:
    assert len(FILES) >= 17
