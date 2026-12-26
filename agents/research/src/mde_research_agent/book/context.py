"""What every step of a book run gets: the package, the limits, the pool, the trace and one way to make a model call.

``ctx.call`` saves the answer of a finished call under everything that shaped it (the call, its version, its templates, its
input), so a run that goes on pays for nothing twice, and a changed prompt is asked again. ``ctx.together`` runs many
things side by side and waits for all of them, also when one has no answer yet (:class:`Waiting`), so one round of a run whose
answers come from files writes down every open request at once.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import re
from collections.abc import Awaitable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any, Protocol, TypeVar

from pydantic import BaseModel

from mde_core.cancel import CancellationToken
from mde_core.errors import CassetteMissing
from mde_research_agent.book.limits import Limits
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.trace import Trace
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec, RunResult
from mde_research_agent.intake.pack import Pack

O = TypeVar("O", bound=BaseModel)  # noqa: E741
T = TypeVar("T")


class Waiting(Exception):
    """Some calls have no answer yet (a run whose answers come from files). The run stops cleanly and goes on later."""

    def __init__(self, open_calls: int) -> None:
        super().__init__(f"{open_calls} calls wait for an answer")
        self.open_calls = open_calls


class Events(Protocol):
    """The live view of a run (``events/writer.py``). A headless run uses :class:`NoEvents`."""

    async def emit(self, type_: str, **fields: Any) -> Any: ...


class NoEvents:
    async def emit(self, type_: str, **fields: Any) -> None:
        return None


_INCLUDE = re.compile(r"""\{%-?\s*include\s+["']([\w.]+)["']\s*-?%\}""")


def _template_bytes(root: Path, name: str, seen: set[str]) -> bytes:
    """A template and everything it includes by name, so that a changed part asks the call again. A name put together in
    the template cannot be followed: such a call carries a stamp of its rules in its input."""
    path = root / name
    if name in seen or not path.is_file():
        return name.encode()
    seen.add(name)
    text = path.read_text(encoding="utf-8")
    parts = [_template_bytes(root, m, seen) for m in _INCLUDE.findall(text)]
    return b"|".join([text.encode(), *parts])


def call_key(cs: ResearchCallSpec[Any, Any], inp: BaseModel) -> str:
    spec = cs.spec
    h = hashlib.sha256(f"{spec.id}|{spec.version}".encode())
    for name in (spec.system_template, spec.user_template):
        h.update(_template_bytes(Path(spec.template_root or "."), str(name), set()))
    if spec.output_model is not None:
        h.update(json.dumps(spec.output_model.model_json_schema(), sort_keys=True).encode())
    h.update(inp.model_dump_json().encode())
    return h.hexdigest()[:24]


@dataclass
class BookContext:
    run_id: str
    folder: Path  # the run's own folder
    pack: Pack
    limits: Limits
    pool: Pool
    trace: Trace
    as_of: date
    runner: CallRunner | None = None  # None: --search-only, no model call at all
    events: Events = field(default_factory=NoEvents)
    label: str = ""  # STAND-IN, MOCK, SEARCH-ONLY, "" for a live run
    program_id: str = ""
    brief_hash: str = ""
    country: str = ""  # lowercase ISO code, "" when the package leaves it open: then there is none
    country_name: str = ""
    languages: tuple[str, ...] = ()  # ISO codes of the languages of the app, the first one leads
    only: frozenset[str] = frozenset()  # write only these orders (a pilot slice); empty = all
    earlier: Path | None = None  # the folder of an earlier run: unchanged orders keep their sheets
    cancel: CancellationToken | None = (
        None  # the stop button: looked at before every single piece of work
    )
    steps_total: int = (
        0  # for the live view: the steps of the run, those done, and the finds kept so far
    )
    steps_done: int = 0
    finds_kept: int = 0

    @property
    def search_only(self) -> bool:
        return self.runner is None

    async def call(
        self,
        cs: ResearchCallSpec[Any, O],
        inp: BaseModel,
        *,
        orders: Sequence[str] = (),
        parent: str = "",
        note: str = "",
    ) -> RunResult[O]:
        """One structured model call. The answer of a finished call is read back; a fallback is never saved. A search-only
        run makes no call at all: every call gives its fallback, which never invents anything."""
        if self.runner is None:
            return RunResult(output=cs.fallback(inp), used_fallback=True, reason="search_only")
        path = self.folder / "calls" / f"{cs.id}-{call_key(cs, inp)}.json"
        model = cs.spec.output_model
        if path.is_file() and model is not None:
            try:
                saved = json.loads(path.read_text(encoding="utf-8"))
                out = model.model_validate(saved["output"])
                self.trace.line(
                    "call",
                    cs.id,
                    id=saved["id"],
                    parent=parent,
                    orders=orders,
                    went_in=note,
                    cached=True,
                )
                return RunResult(output=out, cache_hit=True)  # type: ignore[arg-type]
            except (OSError, ValueError, KeyError):
                pass  # a torn file: ask again
        cid = self.trace.next_id("c")
        try:
            res = await self.runner.run(cs, inp)
        except CassetteMissing:
            self.trace.line(
                "call", cs.id, id=cid, parent=parent, orders=orders, went_in=note, error="waiting"
            )
            raise
        self.trace.line(
            "call",
            cs.id,
            id=cid,
            parent=parent,
            orders=orders,
            ms=res.latency_ms,
            went_in=note,
            came_out="fallback"
            if res.used_fallback
            else f"{len(res.output.model_dump_json())} characters",
            tokens_in=res.tokens_in,
            tokens_out=res.tokens_out,
            cost_micros=res.cost_micros,
            cached=res.cache_hit,
            error=res.reason if res.used_fallback else "",
        )
        if not res.used_fallback:
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_text(
                json.dumps(
                    {"id": cid, "call": cs.id, "output": res.output.model_dump(mode="json")},
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            tmp.replace(path)
        return res

    async def together(self, work: Iterable[Awaitable[T]]) -> list[T]:
        """All of them side by side, results in the order given. Waits for every one before it raises."""
        gate = asyncio.Semaphore(self.limits.side_by_side)

        async def one(w: Awaitable[T]) -> T:
            async with gate:
                if self.cancel is not None and self.cancel.cancelled:
                    if asyncio.iscoroutine(w):
                        w.close()
                    self.cancel.check()
                return await w

        done = await asyncio.gather(*(one(w) for w in work), return_exceptions=True)
        failed = [d for d in done if isinstance(d, BaseException)]
        real = [e for e in failed if not isinstance(e, CassetteMissing | Waiting)]
        if real:
            raise real[0]
        if failed:
            raise Waiting(sum(e.open_calls if isinstance(e, Waiting) else 1 for e in failed))
        return [d for d in done if not isinstance(d, BaseException)]
