"""The looks given out before (prompt 16, section 6.4), so that two apps do not get the same one.

One file beside the runs, ``looks-memory.jsonl``, one look a line: colours, typefaces, corners, the idea in one line, the
first sight. No names, nothing of the user. A run copies it into its own folder before it writes a look and always reads
its copy, so a run that is stopped and goes on, and one that starts from another run, sees the same looks as before."""

from __future__ import annotations

import json
from collections.abc import Mapping
from typing import Any

from filelock import FileLock

from mde_spec_agent.config import load_spec_settings
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.run.store import NotFound
from mde_spec_core.book.distance import distance, fingerprints, remembered
from mde_spec_core.book.look_tables import tables

FILE = "looks-memory.jsonl"
NEAREST = 5


def _rows(text: str) -> list[dict[str, Any]]:
    out = []
    for line in text.splitlines():
        try:
            row = json.loads(line)
        except ValueError:
            continue  # a line cut off by a crash costs one look, not the run
        if isinstance(row, dict):
            out.append(row)
    return out


def memory_of(run: BookRun) -> tuple[Mapping[str, Any], ...]:
    """The looks already given out, as this run copied them at its start."""
    store = run.ctx.store
    for run_id in (run.ctx.run_id, run.from_run):
        if not run_id:
            continue
        try:
            text = store.read_text(run_id, FILE)
        except NotFound:
            continue
        if run_id != run.ctx.run_id:
            store.write_text(run.ctx.run_id, FILE, text)
        return tuple(_rows(text))
    shared = store.root / FILE
    text = shared.read_text(encoding="utf-8") if shared.is_file() else ""
    store.write_text(run.ctx.run_id, FILE, text)
    return tuple(_rows(text))


def remember(run: BookRun) -> None:
    """Add the looks of this book once. An offline run gives nothing out, unless SPEC_LOOKS_MEMORY=on."""
    if run.ctx.offline and load_spec_settings().spec_looks_memory != "on":
        return
    store, path = run.ctx.store, run.ctx.store.root / FILE
    with FileLock(str(path.with_suffix(".lock"))):
        rows = _rows(path.read_text(encoding="utf-8")) if path.is_file() else []
        if any(r.get("run") == run.ctx.run_id for r in rows):
            return
        known = [{k: v for k, v in r.items() if k not in ("run", "look")} for r in rows]
        for number, look in sorted(fingerprints(run.book).items()):
            kept = remembered(look, [run.book.meta.name])
            if kept not in known:  # a repeated run gives out nothing new
                rows.append({"run": run.ctx.run_id, "look": number, **kept})
        lines = [json.dumps(r, ensure_ascii=False, sort_keys=True) for r in rows]
        text = "".join(f"{x}\n" for x in lines[-tables().memory_keeps :])
        fresh = path.with_suffix(".new")
        fresh.write_text(text, encoding="utf-8")
        fresh.replace(path)
    run.note("memory", f"{len(run.book.looks)} looks remembered in {store.root.name}/{FILE}")


def nearest(run: BookRun, look: Mapping[str, Any], most: int = NEAREST) -> list[tuple[float, Mapping[str, Any]]]:  # fmt: skip
    """The remembered looks that are nearest to this one, the nearest first."""
    found = [(distance(look, x), n, x) for n, x in enumerate(memory_of(run))]
    return [(d, x) for d, _, x in sorted(found, key=lambda f: (f[0], f[1]))[:most]]
