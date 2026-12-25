"""One door for every model call of a book run: saved, traced, a few at once, and stoppable.

* A finished call is saved in the run folder under a key of the call, its version and its input: a run that goes on after a
  stop never asks it again. A fallback is not saved: the call is tried again next time.
* ``all`` runs many calls side by side and waits for ALL of them before it lets a stop through. So a run that waits for its
  answers in files (STAND-IN) writes every request of a round at once, and a budget stop loses no finished answer.
* After ``stop`` (the money is used up, the user skips the rest) every further call gives its saved answer or its fallback: the
  run comes to its end with what it has, and the book says that it is partial.
* The gateway holds back the worst case of every call that is under way. So a call that finds no money left waits for one of
  the others to end, and only when none is under way the money is really used up.
* A model that fails again and again is not there, and a service that gives no access (a wrong key, a used up quota) says so
  at the first call: the run stops, so that nothing thin is saved as finished, and the same folder goes on later.
* Without a runner (``--search-only``, no model key) every call gives its deterministic fallback, which never invents.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Iterable, Sequence
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from mde_core.errors import BudgetExceeded
from mde_research_agent.book.run_folder import RunFolder, key_of
from mde_research_agent.book.tracing import Trace
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec, RunResult

I = TypeVar("I", bound=BaseModel)  # noqa: E741
O = TypeVar("O", bound=BaseModel)  # noqa: E741
T = TypeVar("T")

FAILED_IN_A_ROW = 8
"""So many calls without one usable answer between them: the model is not there. As many as run side by side."""
NO_SERVICE = (401, 402, 403, 429)
"""No key, no money, no access, or no more calls (the gateway has waited already): the next call gets the same answer."""
NOT_THERE = "the model gives no usable answer ({why})"


class Asker:
    def __init__(
        self, runner: CallRunner | None, folder: RunFolder, trace: Trace, *, side_by_side: int = 8
    ) -> None:
        self._runner = runner
        self._folder = folder
        self._trace = trace
        self._gate = asyncio.Semaphore(max(1, side_by_side))
        self.calls = 0  # calls that a model really answered in this process
        self.cost_micros = 0
        self.stopped = ""  # why no model is asked any more; "" while the run goes on
        self._under_way = 0
        self._one_ended = asyncio.Event()
        self._failed = 0  # calls in a row

    @property
    def may_answer(self) -> bool:
        """Is this a run with a model? After a stop too: the answers saved so far are still good, and ``ask`` gives them."""
        return self._runner is not None

    def stop(self, why: str) -> None:
        """Ask no model from now on. The first reason stays."""
        if not self.stopped:
            self.stopped = why
            self._trace.note("no more model calls", why)

    async def ask(
        self, cs: ResearchCallSpec[I, O], inp: I, *, orders: Sequence[str] = (), takes: str = ""
    ) -> RunResult[O]:
        """Run one call (or give its saved answer). A stop (budget, missing answer file, cancel) goes through."""
        if self._runner is None:
            return RunResult(output=cs.fallback(inp), used_fallback=True, reason="no model")
        name = f"{cs.id}-v{cs.spec.version}-{key_of(cs.id, cs.spec.version, inp.model_dump(mode='json'))}.json"
        async with self._gate:
            with self._trace.span("call", cs.id, orders=orders, takes=takes) as line:
                saved = self._saved(cs, name)
                if saved is not None:
                    line.note(saved=True, gives="saved answer")
                    return RunResult(output=saved, cache_hit=True)
                if self.stopped:
                    line.note(error=self.stopped)
                    return RunResult(
                        output=cs.fallback(inp), used_fallback=True, reason=self.stopped
                    )
                result = await self._run(self._runner, cs, inp)
                line.note(
                    tokens_in=result.tokens_in,
                    tokens_out=result.tokens_out,
                    cost_micros=result.cost_micros,
                    saved=result.cache_hit,
                    gives=result.output.model_dump_json(),
                    error=": ".join(dict.fromkeys([result.reason, *result.errors]))
                    if result.failed
                    else "",
                )
                self.calls += 1
                self.cost_micros += result.cost_micros
                self._failed = self._failed + 1 if result.used_fallback else 0
                if not result.used_fallback:
                    self._folder.write_json(result.output, "calls", name)
                elif self._failed >= FAILED_IN_A_ROW or result.status in NO_SERVICE:
                    why = (result.errors or [result.reason])[0]
                    self.stop(NOT_THERE.format(why=f"{cs.id}: {why}"))
                return result

    async def _run(self, runner: CallRunner, cs: ResearchCallSpec[I, O], inp: I) -> RunResult[O]:
        while not self.stopped:
            self._under_way += 1
            waits = False
            try:
                return await runner.run(cs, inp)
            except BudgetExceeded:
                waits = self._under_way > 1
                if not waits:  # only this one: nothing will be given back
                    raise
            finally:
                self._under_way -= 1
                if not waits:  # somebody who only looked and waits again wakes nobody
                    self._one_ended.set()
                    self._one_ended = asyncio.Event()
            await self._one_ended.wait()
        return RunResult(output=cs.fallback(inp), used_fallback=True, reason=self.stopped)

    def _saved(self, cs: ResearchCallSpec[Any, O], name: str) -> O | None:
        raw = self._folder.read_json("calls", name)
        model = cs.spec.output_model
        if raw is None or model is None:
            return None
        try:
            return model.model_validate(raw)
        except ValidationError:
            return None

    async def all(self, jobs: Iterable[Awaitable[T]]) -> list[T]:
        """Every job side by side; the first stop is raised only after all of them have ended."""
        done = await asyncio.gather(*jobs, return_exceptions=True)
        for item in done:
            if isinstance(item, BaseException):
                raise item
        return [item for item in done if not isinstance(item, BaseException)]
