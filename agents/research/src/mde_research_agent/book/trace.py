"""``trace.jsonl``: one line for every step, search, page, picture and model call of a book run. No outside service.

:class:`Trace` writes. A run that goes on after a stop appends to the same file; ids go on counting. A line never holds a
key, a page text or a sentence of the user: what went in and came out is said in short (``short``).
"""

from __future__ import annotations

import json
import re
import time
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from mde_core.clock import Clock, SystemClock
from mde_research_agent.domain.book_run import TraceLine

TRACE_FILE = "trace.jsonl"
SHORT = 240


def short(text: object, limit: int = SHORT) -> str:
    """One line, cut."""
    flat = " ".join(str(text).split())
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"


def read_trace(folder: Path) -> list[TraceLine]:
    """Every readable line of a run's trace, in order. A torn last line (a stop in the middle) is left out."""
    path = folder / TRACE_FILE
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
    def __init__(self, folder: Path, *, clock: Clock | None = None) -> None:
        self.path = Path(folder) / TRACE_FILE
        self._clock = clock or SystemClock()
        self._last: dict[str, int] = {}
        for line in read_trace(Path(folder)):
            m = re.fullmatch(r"([a-z]+)(\d+)", line.id)
            if m:
                self._last[m[1]] = max(self._last.get(m[1], 0), int(m[2]))

    def next_id(self, prefix: str) -> str:
        """``s0001`` for a search, ``c0001`` for a model call, ``p0001`` for a picture, ``n0001`` for a note."""
        n = self._last.get(prefix, 0) + 1
        self._last[prefix] = n
        return f"{prefix}{n:04d}"

    def write(self, line: TraceLine) -> TraceLine:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a", encoding="utf-8") as fh:
            fh.write(line.model_dump_json() + "\n")
        return line

    def line(
        self,
        kind: Any,
        name: str,
        *,
        id: str = "",
        parent: str = "",
        ms: int = 0,
        orders: Sequence[str] = (),
        went_in: object = "",
        came_out: object = "",
        refs: Sequence[str] = (),
        tokens_in: int = 0,
        tokens_out: int = 0,
        cost_micros: int = 0,
        cached: bool = False,
        error: str = "",
    ) -> TraceLine:
        return self.write(
            TraceLine(
                id=id or self.next_id("n"),
                parent=parent,
                kind=kind,
                name=name,
                at=self._clock.now().isoformat(),
                ms=ms,
                orders=list(orders),
                went_in=short(went_in),
                came_out=short(came_out),
                refs=list(refs),
                tokens_in=tokens_in,
                tokens_out=tokens_out,
                cost_micros=cost_micros,
                cached=cached,
                error=short(error, 300),
            )
        )

    def note(self, name: str, text: str, *, parent: str = "", error: str = "") -> TraceLine:
        """Something a reader of the trace must know: a service changed, a limit was reached, a page was left out."""
        return self.line("note", name, parent=parent, came_out=text, error=error)

    @contextmanager
    def step(self, name: str) -> Iterator[dict[str, Any]]:
        """``with trace.step("cast") as out: out["came_out"] = "5 apps"``: written when the step ends, also on an error."""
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
                **{k: v for k, v in out.items() if k in _STEP_KEYS},
            )


_STEP_KEYS = frozenset({"went_in", "came_out", "refs", "orders", "error", "cached"})


def dump(folder: Path) -> str:
    """The trace as compact JSON lines, for tests."""
    return "\n".join(json.dumps(x.model_dump(), ensure_ascii=False) for x in read_trace(folder))
