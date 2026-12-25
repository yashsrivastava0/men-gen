"""``trace.jsonl``: one line for every step, model call, check, name request, repair and decision of a book run.

Same fields as the trace of agent 2 (``mde_research_agent.book.trace``), so the trail does not break between the agents,
plus what a book needs: ``route``, ``version``, ``round``, ``reask``, ``flagged``. No outside service. A line never holds a
key or a sentence of the user: it names numbers (``orders``, ``refs``), and ``book why`` looks the words up.
"""

from __future__ import annotations

import json
import re
import time
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Literal

from pydantic import Field

from mde_core.clock import Clock, SystemClock

from .base import Rec

TRACE_FILE = "trace.jsonl"
SHORT = 240
Kind = Literal["run", "step", "call", "check", "names", "repair", "decision", "note"]


class TraceLine(Rec):
    id: str
    parent: str = ""
    kind: Kind
    name: str  # the step, the call id, the check
    at: str  # UTC, ISO 8601
    ms: int = 0
    orders: list[str] = Field(default_factory=list)  # what it is about: SCR-003, RUL-005, Y07
    went_in: str = ""  # in short, numbers and counts only
    came_out: str = ""
    refs: list[str] = Field(default_factory=list)  # the records it made
    version: str = ""  # of prompt and schema
    route: str = ""
    tokens_in: int = 0
    tokens_out: int = 0
    cost_micros: int = 0
    cached: bool = False  # saved before, not paid again
    round: int = 1
    reask: bool = False
    flagged: bool = False
    error: str = ""


def short(text: object, limit: int = SHORT) -> str:
    flat = " ".join(str(text).split())
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"


def read_trace(folder: Path) -> list[TraceLine]:
    """Every readable line, in order. A torn last line (a stop in the middle) is left out."""
    path = Path(folder) / TRACE_FILE
    if not path.is_file():
        return []
    out: list[TraceLine] = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        try:
            out.append(TraceLine.model_validate_json(raw))
        except ValueError:
            continue
    return out


class Trace:
    """Writes. A run that goes on after a stop appends to the same file; ids go on counting."""

    def __init__(self, folder: Path, *, clock: Clock | None = None) -> None:
        self.path = Path(folder) / TRACE_FILE
        self._clock = clock or SystemClock()
        self._last: dict[str, int] = {}
        self._step = "run"
        for line in read_trace(Path(folder)):
            m = re.fullmatch(r"([a-z]+)(\d+)", line.id)
            if m:
                self._last[m[1]] = max(self._last.get(m[1], 0), int(m[2]))

    def next_id(self, prefix: str) -> str:
        n = self._last.get(prefix, 0) + 1
        self._last[prefix] = n
        return f"{prefix}{n:04d}"

    def line(self, kind: Kind, name: str, *, id: str = "", **data: Any) -> TraceLine:
        for key in ("went_in", "came_out", "error"):
            if key in data:
                data[key] = short(data[key])
        for key in ("orders", "refs"):
            if key in data:
                data[key] = list(data[key])
        made = TraceLine(
            id=id or self.next_id({"call": "c", "check": "k"}.get(kind, "n")),
            kind=kind,
            name=name,
            at=self._clock.now().isoformat(),
            **data,
        )
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a", encoding="utf-8", newline="") as fh:
            fh.write(made.model_dump_json() + "\n")
        return made

    def note(self, name: str, text: str, *, parent: str = "", orders: Sequence[str] = ()) -> None:
        self.line("note", name, parent=parent, came_out=text, orders=orders)

    @contextmanager
    def step(self, name: str) -> Iterator[dict[str, Any]]:
        """``with trace.step("loosen") as out: out["came_out"] = "6 screens"``; written when the step ends, also on an
        error. Calls made inside carry ``parent="step:loosen"``."""
        out: dict[str, Any] = {}
        started = time.monotonic()
        try:
            yield out
        except BaseException as exc:
            out.setdefault("error", type(exc).__name__)
            raise
        finally:
            self.line(
                "step",
                name,
                id=f"step:{name}",
                parent="run",
                ms=int((time.monotonic() - started) * 1000),
                **out,
            )


def dump(folder: Path) -> str:
    return "\n".join(json.dumps(x.model_dump(), ensure_ascii=False) for x in read_trace(folder))
