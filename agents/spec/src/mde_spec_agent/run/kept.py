"""What made the book that waits for the yes, kept beside the run while a change is written.

A change writes over most files of the run folder. The copy holds every file but the logs and the saved answers, so a
file that a later version of the lane adds is kept too. Taking the change back puts the copy in its place."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path
from typing import Any

KEPT = "before-change"
RECORD = "run.json"
# only added to, or the run's own copy of something shared: right for either book
GROWS = frozenset({"checkpoints", "events.jsonl", "trace.jsonl", "looks-memory.jsonl"})


def _parts(folder: Path) -> list[Path]:
    names = {KEPT, *GROWS}
    return sorted(p for p in folder.iterdir() if p.name not in names and p.name[0] != ".")


def _copy(source: Path, target: Path) -> None:
    if source.is_dir():
        shutil.copytree(source, target)
    else:
        shutil.copy2(source, target)


def _remove(path: Path) -> None:
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)


def keep(run_dir: Path) -> None:
    """Set the copy aside. It is there whole or not at all."""
    fresh = run_dir / f".{KEPT}"
    _remove(fresh)
    fresh.mkdir()
    for part in _parts(run_dir):
        _copy(part, fresh / part.name)
    _remove(run_dir / KEPT)
    os.replace(fresh, run_dir / KEPT)


def kept_record(run_dir: Path) -> dict[str, Any] | None:
    """The run's record as it was before the change, or None when nothing was kept."""
    try:
        return json.loads((run_dir / KEPT / RECORD).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def put_back(run_dir: Path) -> None:
    """The kept files in the place of what the change wrote; files it added go. The record is the caller's to write,
    last: until then the same can be done again."""
    kept = {p.name: p for p in _parts(run_dir / KEPT)}
    for part in _parts(run_dir):
        if part.name not in kept:
            _remove(part)
    for name, source in kept.items():
        if name != RECORD:
            _remove(run_dir / name)
            _copy(source, run_dir / name)


def forget(run_dir: Path, round_of: str = "") -> None:
    """The copy goes; of the change with this mark also the answers that failed: asked for again, they get a new chance."""
    _remove(run_dir / KEPT)
    for path in (run_dir / "checkpoints").glob("*.json") if round_of else ():
        saved = json.loads(path.read_text(encoding="utf-8"))
        if saved.get("flagged") and saved.get("round_of") == round_of:
            path.unlink()
