"""Saving a book run under ``docs``: the whole book, its checks, the trail in numbers and a README."""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]


def exporter():
    spec = importlib.util.spec_from_file_location(
        "_export", ROOT / "scripts/spec_export_outputs.py"
    )
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules["_export"] = module
    spec.loader.exec_module(module)
    return module


def test_a_book_run_is_saved_whole(tmp_path: Path, whole_run, small) -> None:
    run_dir = whole_run(small)
    script = exporter()
    result = script.export_run(run_dir, tmp_path / "out" / "mock-day", label="the small app")
    assert not result.refused and result.mode == "mock"
    saved = {p.relative_to(result.dest).as_posix() for p in result.dest.rglob("*") if p.is_file()}
    book = {p.relative_to(run_dir).as_posix() for p in (run_dir / "book").rglob("*") if p.is_file()}
    assert book <= saved and "book/build/plan.json" in saved
    assert {"README.md", "summary.json", "book-checks.json", "run.json"} <= saved
    assert not any(p.startswith(("checkpoints/", "events", "trace", "input")) for p in saved)
    summary = json.loads((result.dest / "summary.json").read_text(encoding="utf-8"))
    assert summary["kind"] == "book" and summary["calls"] > 0 and summary["workers"]
    readme = (result.dest / "README.md").read_text(encoding="utf-8")
    assert "MOCK" in readme and "two halves" in readme
    index = script.refresh_index(tmp_path / "out").read_text(encoding="utf-8")
    assert "book/START.md" in index
    stand_in = script.export_run(run_dir, tmp_path / "out" / "mock-day", mode="stand-in")
    assert "STAND-IN" in (stand_in.dest / "README.md").read_text(encoding="utf-8")
