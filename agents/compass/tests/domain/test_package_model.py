"""The complete package as a part of the Brief (D-285): shapes, hashes of old Briefs, numbers, exact undo."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from mde_compass.catalog import load_catalog
from mde_compass.domain import Brief, PatchOp, brief_hash, section_hashes
from mde_compass.domain.package import RECORD_LISTS, Package
from mde_compass.engine.patch import apply_ops
from mde_compass.views.diff import diff_briefs

REPO = Path(__file__).resolve().parents[4]
EXAMPLE = Path(__file__).resolve().parents[1] / "fixtures" / "package" / "example-package.json"
NOW = datetime(2026, 12, 24, tzinfo=UTC)
CATALOG = load_catalog()
# its Brief no longer hashed to the stored value before the package existed either
ALREADY_DIFFERENT = {"hospital-chain-enterprise.json"}
EXPORTS = sorted(
    p
    for folder in ("outputs", "research-inputs")
    for p in (REPO / "docs" / "compass" / folder).glob("*.json")
    if p.name not in ALREADY_DIFFERENT
)


def example() -> Package:
    return Package.model_validate(json.loads(EXAMPLE.read_text(encoding="utf-8")))


@pytest.mark.parametrize("path", EXPORTS, ids=lambda p: f"{p.parent.name}/{p.stem}")
def test_old_exports_keep_their_hash(path: Path) -> None:
    raw = json.loads(path.read_text(encoding="utf-8"))["brief"]
    if "package" in raw:
        pytest.skip("written with the package")
    stored, sections = raw.pop("_hash"), raw.pop("_section_hashes")
    brief = Brief.model_validate(raw)
    assert brief_hash(brief) == stored
    assert section_hashes(brief) == sections
    assert "package" not in brief.model_dump(mode="json")


def test_the_example_is_a_whole_package_and_joins_the_hash() -> None:
    pack = example()
    assert pack.written and all(getattr(pack, name) for name in RECORD_LISTS.values())
    ids = [r.id for r in pack.records()]
    assert len(ids) == len(set(ids))
    empty, full = Brief(), Brief(package=pack)
    assert brief_hash(empty) != brief_hash(full)
    assert "package" in section_hashes(full) and "package" not in section_hashes(empty)
    assert Brief.model_validate(full.model_dump(mode="json")) == full


def test_numbers_are_never_given_twice() -> None:
    pack = example()
    last = pack.rules[-1].id
    assert pack.new_id("R") == f"R{int(last[1:]) + 1:02d}"
    assert pack.new_id("R") == f"R{int(last[1:]) + 2:02d}"


@pytest.mark.parametrize(
    "op",
    [
        PatchOp(op="set", path="package.R04.text", value="A loan lasts at most 3 days"),
        PatchOp(op="set", path="package.F05.does", value="Picks the days and sends"),
        PatchOp(op="set", path="package.app.name", value="Shed"),
        PatchOp(op="set", path="package.size", value="medium"),
        PatchOp(op="remove", path="package.N03"),
        PatchOp(op="add", path="package.rules", value={"text": "New", "features": ["F05"]}),
        PatchOp(op="set", path="package", value=None),
    ],
    ids=lambda op: op.path + ":" + op.op,
)
def test_every_change_can_be_undone_exactly(op: PatchOp) -> None:
    before = Brief(package=example())
    done = apply_ops(before, [op], CATALOG, now=NOW, turn_id="evt_1")
    assert done.ok, done.errors
    assert brief_hash(done.brief) != brief_hash(before)
    assert done.voided_sections == ["package"]
    assert diff_briefs(before, done.brief, from_version=1, to_version=2).entries
    back = apply_ops(done.brief, done.inverse_ops, CATALOG, now=NOW, actor="assumed")
    assert back.ok, back.errors
    after = back.brief.package
    assert after is not None and before.package is not None
    after.last = before.package.last  # numbers are never reused, so the counter stays ahead
    assert after == before.package


def test_a_line_changed_by_the_person_is_marked_and_kept() -> None:
    res = apply_ops(
        Brief(package=example()),
        [PatchOp(op="set", path="package.F05.does", value="Picks the days")],
        CATALOG,
        now=NOW,
        turn_id="evt_1",
    )
    assert res.brief.package is not None
    card = res.brief.package.find("F05")
    assert card is not None and card.edited
    assert (card.does.text, card.does.mark) == ("Picks the days", "said")


@pytest.mark.parametrize(
    "op",
    [
        PatchOp(op="set", path="package.F99.name", value="x"),
        PatchOp(op="set", path="package.F05.id", value="F77"),
        PatchOp(op="set", path="package.F05.nothing", value="x"),
        PatchOp(op="set", path="package.F05.rules", value="R01"),
        PatchOp(op="add", path="package.rules", value={"id": "F03", "text": "x"}),
        PatchOp(op="clear", path="package.F05"),
    ],
    ids=lambda op: op.path,
)
def test_a_bad_change_is_refused(op: PatchOp) -> None:
    before = Brief(package=example())
    res = apply_ops(before, [op], CATALOG, now=NOW, turn_id="evt_1")
    assert res.errors and res.brief is before
