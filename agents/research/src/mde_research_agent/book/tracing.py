"""The trace: one line in ``trace.jsonl`` per step, search, page, picture and model call.

Reading it (the tree, and the way back from a line of the book) is ``trail.py``. The file is only added to; a run that goes
on after a stop goes on in the same file, and its numbers go on too.
"""

from __future__ import annotations

import json
import time
from collections.abc import Callable, Iterator, Sequence
from contextlib import contextmanager
from contextvars import ContextVar

from mde_core.clock import Clock, SystemClock
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.domain.book_work import TraceKind, TraceLine

FILE = "trace.jsonl"
SHORT = 300
_parent: ContextVar[str] = ContextVar("book_trace_parent", default="")


def short(text: object, limit: int = SHORT) -> str:
    one = " ".join(str(text).split())
    return one if len(one) <= limit else one[: limit - 1] + "…"


class Open:
    """A line that is being written: fill in what came out before the block ends."""

    def __init__(self, line: TraceLine) -> None:
        self.line = line

    def note(self, **fields: object) -> None:
        for name, value in fields.items():
            setattr(self.line, name, short(value) if name in ("takes", "gives", "error") else value)


class Trace:
    def __init__(self, folder: RunFolder, *, clock: Clock | None = None) -> None:
        self._path = folder.path(FILE)
        self._clock = clock or SystemClock()
        self._n = len(read_trace(folder))
        self.on_line: Callable[[TraceLine], None] | None = (
            None  # for whoever shows the run while it goes on
        )

    def _new(self, kind: TraceKind, name: str, orders: Sequence[str], takes: object) -> TraceLine:
        self._n += 1
        return TraceLine(
            id=f"t{self._n:04d}",
            parent=_parent.get(),
            at="",
            kind=kind,
            name=name,
            orders=list(orders),
            takes=short(takes),
        )

    def _write(self, line: TraceLine) -> None:
        line.at = self._clock.now().isoformat()
        with self._path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(line.model_dump(mode="json"), ensure_ascii=False) + "\n")
        if self.on_line is not None:
            self.on_line(line)

    @contextmanager
    def span(
        self, kind: TraceKind, name: str, *, orders: Sequence[str] = (), takes: object = ""
    ) -> Iterator[Open]:
        """A line with its time; everything traced inside the block has it as parent (also in tasks started there)."""
        entry = Open(self._new(kind, name, orders, takes))
        token = _parent.set(entry.line.id)
        started = time.monotonic()
        try:
            yield entry
        except BaseException as exc:
            entry.line.error = entry.line.error or type(exc).__name__
            raise
        finally:
            _parent.reset(token)
            entry.line.ms = int((time.monotonic() - started) * 1000)
            self._write(entry.line)

    def note(self, name: str, gives: object = "", *, orders: Sequence[str] = ()) -> None:
        """A single remark: a limit was reached, a round brought nothing new, a service was changed."""
        line = self._new("note", name, orders, "")
        line.gives = short(gives)
        self._write(line)


def read_trace(folder: RunFolder) -> list[TraceLine]:
    path = folder.path(FILE)
    if not path.is_file():
        return []
    out: list[TraceLine] = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        try:
            out.append(TraceLine.model_validate_json(raw))
        except ValueError:
            continue  # the half-written last line of a killed run
    return out
