"""Exports from before the complete package still load, and their hashes are what they were (prompt 14, trap 3)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.hashing import brief_hash

ROOT = Path(__file__).parents[4]
EXPORTS = [
    f
    for f in sorted((ROOT / "docs" / "compass").rglob("*.json"))
    if isinstance(d := json.loads(f.read_text("utf-8")), dict)
    and isinstance(d.get("brief"), dict)
    and d["brief"].get("package") is None
]
# this export did not match its own hash before the package existed either (checked with the code of fbb37b4)
OLD_MISMATCH = {
    "hospital-chain-enterprise.json": "15909deace3a",
}


@pytest.mark.parametrize("path", EXPORTS, ids=lambda p: p.name)
def test_an_old_export_loads_with_the_same_hash(path: Path) -> None:
    raw = json.loads(path.read_text("utf-8"))["brief"]
    brief = Brief.model_validate({k: v for k, v in raw.items() if not k.startswith("_")})
    assert brief.package is None
    found = brief_hash(brief)
    if path.name in OLD_MISMATCH:
        assert found.startswith(OLD_MISMATCH[path.name])
    else:
        assert found == raw["_hash"]


def test_there_are_exports_to_check() -> None:
    assert len(EXPORTS) >= 8
