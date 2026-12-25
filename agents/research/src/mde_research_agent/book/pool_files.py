"""How the pool keeps things on disk (``book/pool.py``): one packed JSON file for each search, page and picture."""

from __future__ import annotations

import gzip
import json
from datetime import date
from pathlib import Path
from typing import Any

from mde_research_agent.ports.search import SearchHit

LOOKED_AT = "layouts-seen.json"  # in the run folder; book/layouts.py writes it


def write_file(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, default=str).encode(), 5))
    tmp.replace(path)


def read_file(path: Path) -> dict[str, Any] | None:
    try:
        return json.loads(gzip.decompress(path.read_bytes()).decode())  # type: ignore[no-any-return]
    except (OSError, ValueError, EOFError):
        return None


def looked_at(folder: Path) -> dict[str, dict[str, str]]:
    """The pictures that were looked at, by their hash: the reference that came of it, the app, the address."""
    try:
        data = json.loads((folder / LOOKED_AT).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data.get("pictures", {})  # type: ignore[no-any-return]


def hit_of(d: dict[str, Any]) -> SearchHit:
    when = d.get("published")
    return SearchHit(
        **{
            **d,
            "published": date.fromisoformat(when) if when else None,
            "images": tuple(d.get("images") or ()),
        }
    )
