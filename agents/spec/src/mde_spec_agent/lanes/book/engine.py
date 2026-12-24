"""``BookRun``: what every step of the build book works with, and the one way to ask a model.

* The **records** (``run.book``) are the only product. A step reads records and writes records; no model writes files.
* :meth:`BookRun.ask` makes one structured call. Its answer is saved under what the call was given (``book.keys``), so a
  stopped run, a changed answer and ``--from-run`` never pay twice, and an order whose own input did not change keeps its
  answer byte for byte. **So give a call only what it needs**: an input that holds the whole book makes every change
  repeat everything.
* :meth:`BookRun.ask_all` does the same for a list of items in portions, side by side; an answer that is cut off, or an
  input that is too long, is asked again in halves. Nothing is cut silently.
* A call that fails twice ends in its fallback: a flagged baseline from the package lines, never invented text.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable, Iterable, Sequence
from dataclasses import dataclass, field, replace
from functools import wraps
from typing import Any, Generic, TypeVar

from pydantic import BaseModel

from mde_compass_intake.package import Package
from mde_spec_agent.calls.base import CallInput, RunResult, SpecCallSpec, Truncated
from mde_spec_agent.lanes.book.maker import lane_version, prompt_version, schema_version
from mde_spec_agent.lanes.book.research_in import ResearchIn
from mde_spec_agent.lanes.book.sorting import chunks
from mde_spec_agent.run.context import RunContext
from mde_spec_agent.run.store import NotFound
from mde_spec_core.book import Book, BookLimits, Flag, PackageLine, dumps, limits, loads
from mde_spec_core.book.keys import book_key
from mde_spec_core.book.screens import ScreenBrief
from mde_spec_core.book.trace import Trace

T = TypeVar("T")
O = TypeVar("O", bound=BaseModel)  # noqa: E741

FOLDER = "book"
RECORDS = f"{FOLDER}/records.json"
PREVIOUS = "book-previous.json"  # the records before a change: names that exist never change
CHANGES = (
    "changes.json"  # {"answers": {"CHK-001": "..."}, "offers": {"OFF-01": true}} of the second yes
)


class TooLong(RuntimeError):
    """An input field of a call is longer than the gateway passes on. A smaller portion, or this error with a name."""


@dataclass
class Answer(Generic[O]):
    output: O
    trace_id: str
    flagged: bool = False  # the fallback: the caller keeps it, the flag is already in the book
    saved: bool = False  # not paid again
    reason: str = ""


@dataclass
class BookRun:
    ctx: RunContext
    package: Package
    research: ResearchIn
    book: Book
    trace: Trace
    limits: BookLimits = field(default_factory=limits)
    previous: Book | None = None
    same_version: bool = True  # were the previous records written with today's prompts and schemas?
    changes: dict[str, Any] = field(
        default_factory=dict
    )  # what the user answered and took at the second yes
    from_run: str = ""
    step: str = ""  # the step that runs now; steps side by side set their own copy
    memory_path: str = ""  # the looks already given out, this run's own copy (section 6.4)

    # ---- asking ----------------------------------------------------------------------------------------------
    async def ask(
        self,
        call: SpecCallSpec[Any, O],
        given: CallInput,
        *,
        order: str,
        about: Sequence[str] = (),
        round: int = 1,
        parent: str = "",
    ) -> Answer[O]:
        """One call. ``order`` names what it writes (``SCR-003``, ``whole app``); together with ``round`` it is the unit of
        the one re-ask, so every round needs its own number. ``about`` holds the numbers for the trace."""
        self._fits(call, given)
        model = call.spec.output_model
        assert model is not None
        offline = self.ctx.offline
        prompt, schema = prompt_version(call), schema_version(model)
        key = book_key(
            call=call.id,
            prompt=f"{call.spec.version}.{prompt}",
            schema=schema,
            route=call.spec.route,
            offline=offline,
            given=given.model_dump(mode="json"),
        )
        said: dict[str, Any] = {
            "parent": parent or f"step:{self.step}",
            "orders": [order, *[a for a in about if a != order]],
            "version": f"{call.spec.version}.{prompt}.{schema}",
            "route": call.spec.route,
            "round": round,
            "went_in": _sizes(given),
        }
        hit = self._saved(key)
        if hit is not None:
            line = self.trace.line(
                "call",
                call.id,
                came_out=hit.get("came_out", ""),
                cached=True,
                flagged=bool(hit.get("flagged")),
                error=hit.get("reason", "") if hit.get("flagged") else "",
                **said,
            )
            got = Answer(
                output=model.model_validate(hit["output"]),
                trace_id=line.id,
                flagged=bool(hit.get("flagged")),
                saved=True,
                reason=str(hit.get("reason", "")),
            )
        else:
            res = await self._pay(call, given, f"{call.id}:{order}:{round}", said)
            came_out = _sizes(res.output)
            self.ctx.store.put_checkpoint(
                self.ctx.run_id,
                key,
                {
                    "call": call.id,
                    "order": order,
                    "round": round,
                    "output": res.output.model_dump(mode="json"),
                    "flagged": res.flagged,
                    "reason": res.reason,
                    "came_out": came_out,
                },
            )
            self.ctx.emit("checkpoint", step=self.step or None, batch=f"{call.id}:{order}:{round}")
            line = self.trace.line(
                "call",
                call.id,
                came_out=came_out,
                ms=res.latency_ms,
                tokens_in=res.tokens_in,
                tokens_out=res.tokens_out,
                cost_micros=res.cost_micros,
                reask=res.reasked,
                flagged=res.flagged,
                error=res.reason,
                **said,
            )
            got = Answer(
                output=res.output, trace_id=line.id, flagged=res.flagged, reason=res.reason
            )
        if got.flagged:
            why = got.reason or "no usable answer"
            self.flag(
                "fallback", order, f"{call.id} gave no usable answer ({why}).", f"{call.id}:{order}"
            )
        return got

    async def ask_all(
        self,
        call: SpecCallSpec[Any, O],
        items: Sequence[T],
        make: Callable[[list[T]], CallInput],
        *,
        size: int,
        name: Callable[[T], str] = str,
        about: Callable[[T], Iterable[str]] | None = None,
        round: int = 1,
    ) -> list[tuple[list[T], Answer[O]]]:
        """Items in portions of ``size``, side by side; the pairs come back in the order of the items."""

        async def part(batch: list[T]) -> list[tuple[list[T], Answer[O]]]:
            numbers = [n for x in batch for n in ([name(x)] if about is None else about(x))]
            try:
                got = await self.ask(
                    call,
                    make(batch),
                    order="+".join(name(x) for x in batch),
                    about=numbers,
                    round=round,
                )
                return [(batch, got)]
            except (Truncated, TooLong) as exc:
                if len(batch) == 1:
                    if isinstance(exc, TooLong):
                        raise
                    return [(batch, self._cut_off(call, make(batch), name(batch[0]), round, exc))]
                half = (len(batch) + 1) // 2
                self.note("portion", f"{type(exc).__name__}: halved", numbers)
                return [*await part(batch[:half]), *await part(batch[half:])]

        return [
            pair for got in await side_by_side(part(b) for b in chunks(items, size)) for pair in got
        ]

    def _cut_off(
        self, call: SpecCallSpec[Any, O], given: CallInput, order: str, round: int, exc: Exception
    ) -> Answer[O]:
        line = self.trace.line(
            "call",
            call.id,
            parent=f"step:{self.step}",
            orders=[order],
            round=round,
            flagged=True,
            error=f"cut off and cannot be split: {exc}",
        )
        self.flag("fallback", order, f"The answer of {call.id} was cut off.", f"{call.id}:{order}")
        return Answer(call.fallback(given), line.id, flagged=True, reason="cut off")

    async def _pay(
        self, call: SpecCallSpec[Any, O], given: CallInput, node: str, said: dict[str, Any]
    ) -> RunResult[O]:
        ctx = self.ctx
        if ctx.runner is None:
            raise RuntimeError("a book run needs a call runner")
        async with ctx.limiter:
            ctx.guard.start_wave()  # tripwire and stop request: nothing new starts once reached
            try:
                return await ctx.runner.run(call, given, node_ids=[node], step=self.step)
            except Truncated:
                raise
            except BaseException as exc:
                self.trace.line("call", call.id, error=f"{type(exc).__name__}: {exc}", **said)
                raise

    def _saved(self, key: str) -> dict[str, Any] | None:
        store, run = self.ctx.store, self.ctx.run_id
        hit = store.get_checkpoint(run, key)
        if hit is None and self.from_run:
            hit = store.get_checkpoint(self.from_run, key)
            if hit is None or hit.get("flagged"):  # an earlier failure gets a new chance
                return None
            store.put_checkpoint(run, key, hit)
        return hit

    def _fits(self, call: SpecCallSpec[Any, Any], given: CallInput) -> None:
        cap = self.limits.field_chars_max
        for name in call.spec.untrusted_inputs:
            value = getattr(given, name)
            for text in value if isinstance(value, list) else [value]:
                if isinstance(text, str) and len(text) > cap:
                    raise TooLong(f"{call.id}: input {name} has {len(text)} characters, {cap} fit")

    # ---- what stays --------------------------------------------------------------------------------------------
    def screens(self) -> list[ScreenBrief]:
        """The screens this book writes, in the order of the package (``--only`` makes a partial book)."""
        return [b for b in self.book.briefs if self.book.in_scope(b.id)]

    def same_lines(self, numbers: Iterable[str]) -> bool:
        """Are these package lines (or whole package records, ``ENT-001``) word for word what they were in the previous
        book? **Then keep the previous record** instead of the new answer, also when its order ran again because of a
        neighbour in the same portion: what a change does not touch stays byte for byte."""
        if self.previous is None or not self.same_version:
            return False
        wanted = set(numbers)

        def own(book: Book) -> list[PackageLine]:
            return [x for x in book.lines if x.id in wanted or x.record in wanted]

        return own(self.previous) == own(self.book)

    # ---- writing down ----------------------------------------------------------------------------------------
    def made(self, answer: Answer[Any] | str, numbers: Iterable[str]) -> None:
        """Which records came out of a call (or a step): what ``book why`` follows back."""
        parent = answer if isinstance(answer, str) else answer.trace_id
        self.trace.line("note", "made", parent=parent or f"step:{self.step}", refs=list(numbers))

    def note(self, name: str, text: str, orders: Sequence[str] = ()) -> None:
        """A line in the trail of this step: a decision of code, a gap, a portion that was halved."""
        self.trace.note(name, text, parent=f"step:{self.step}", orders=orders)

    def flag(self, code: str, where: str, text: str, order: str = "") -> None:
        """A hole that is said out loud. The same hole is flagged once."""
        flags = self.book.flags
        if any((f.code, f.where, f.text) == (code, where, text) for f in flags):
            return
        taken = {f.id for f in flags}
        n = next(i for i in range(1, len(taken) + 2) if f"FLG-{i:03d}" not in taken)
        flags.append(Flag(id=f"FLG-{n:03d}", code=code, where=where, text=text, order=order))

    def save(self) -> None:
        self.ctx.store.write_text(self.ctx.run_id, RECORDS, dumps(self.book))

    def for_step(self, name: str) -> BookRun:
        """The same run seen by one step: the book, the trace and the store are shared."""
        return replace(self, step=name)


# ---------------------------------------------------------------------------------------------------------- the steps
BookStep = Callable[[BookRun], Awaitable[None]]


def book_step(name: str) -> Callable[[BookStep], Callable[[RunContext], Awaitable[None]]]:
    """Make a pipeline step out of ``async def step(run: BookRun)``: opens the run, traces the step, saves the records."""

    def wrap(fn: BookStep) -> Callable[[RunContext], Awaitable[None]]:
        @wraps(fn)
        async def step(ctx: RunContext) -> None:
            run = open_run(ctx).for_step(name)
            with run.trace.step(name) as out:
                await fn(run)
                out["came_out"] = _sizes(run.book)
            run.save()

        return step

    return wrap


def open_run(ctx: RunContext) -> BookRun:
    """The book of this run: from memory, from ``records.json`` after a restart, or a new one."""
    if isinstance(ctx.book, BookRun):
        return ctx.book
    rec = ctx.store.get_run(ctx.run_id)
    package = getattr(ctx.spec_input, "package", None)
    if package is None:
        raise RuntimeError("this export has no package: it runs the old way")

    store, now = ctx.store, lane_version()

    def read(run_id: str, name: str) -> str:
        try:
            return store.read_text(run_id, name)
        except NotFound:
            return ""

    from_run = str(rec.get("from_run") or "")
    records = read(ctx.run_id, RECORDS) if rec.get("done_steps") else ""
    before, version = read(ctx.run_id, PREVIOUS), rec.get("book_version")
    if not before and from_run:
        before, version = read(from_run, RECORDS), store.get_run(from_run).get("book_version")
    if not records:
        store.update_run(ctx.run_id, book_version=now)
    book = loads(records) if records else Book()
    if not records:
        book.meta.only = [str(x) for x in rec.get("only") or []]
    ctx.book = BookRun(
        ctx=ctx,
        package=package,
        research=ResearchIn.load(rec.get("research_path")),
        book=book,
        previous=loads(before) if before else None,
        same_version=version == now,
        changes=json.loads(read(ctx.run_id, CHANGES) or "{}"),
        trace=Trace(store.run_dir(ctx.run_id), clock=store.clock),
        from_run=from_run,
    )
    return ctx.book


async def side_by_side(work: Iterable[Awaitable[T]]) -> list[T]:
    """Run all to the end, then raise the first failure in order: no orphan goes on spending."""
    results = await asyncio.gather(*work, return_exceptions=True)
    for r in results:
        if isinstance(r, BaseException):
            raise r
    return [r for r in results if not isinstance(r, BaseException)]


def _sizes(value: BaseModel) -> str:
    """What went in or came out, in counts: "lines 43, rules 6". Never a word of the user."""
    bits = []
    for name in type(value).model_fields:
        x = getattr(value, name)
        if isinstance(x, list) and x:
            bits.append(f"{name} {len(x)}")
        elif isinstance(x, str) and len(x) > 200:
            bits.append(f"{name} {len(x) // 1000 or '<1'}k")
    return ", ".join(bits)


def digest(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
