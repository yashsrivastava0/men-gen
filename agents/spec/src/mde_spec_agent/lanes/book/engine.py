"""``BookRun``: what every step of the build book works with, and the one way to ask a model.

* The **records** (``run.book``) are the only product. A step reads records and writes records; no model writes files.
* :meth:`BookRun.ask` makes one structured call. Its answer is saved under what the call was given (``book.keys``), so a
  stopped run, a changed answer and ``--from-run`` never pay twice, and an order whose own input did not change keeps its
  answer byte for byte. **So give a call only what it needs**: an input that holds the whole book makes every change
  repeat everything.
* :meth:`BookRun.ask_all` does the same for a list of items in portions, side by side; an answer that is cut off, or an
  input that is too long, is asked again in halves. Nothing is cut silently.
* A call that fails twice ends in its fallback: a flagged baseline from the package lines, never invented text. In a
  live run it is tried once more first, a book with such a stand-in is not offered for approval, and a resume writes it
  again.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable, Iterable, Sequence
from dataclasses import dataclass, field, replace
from functools import wraps
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ValidationError

from mde_compass_intake.book_package import Package
from mde_spec_agent.calls.base import (
    CallInput,
    FailedParts,
    NothingAnswers,
    RunResult,
    SpecCallSpec,
    Truncated,
)
from mde_spec_agent.lanes.book.maker import lane_version, prompt_version, schema_version
from mde_spec_agent.lanes.book.package_lines import package_lines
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
FROZEN = "book-frozen.json"  # the records when the names were frozen: what the steps before that left behind
BEFORE_FREEZE = ("book_sort", "book_loosen", "book_backbone", "book_looks", "book_freeze")
WHOLE = "whole app"
# what everything else rests on: when one of these ends in a stand-in, the run stops before it pays for more
FOUNDATION = ("loosen", "settle", "settle_join", "things", "ways", "operations", "character", "look_ideas", "look", "patterns")  # fmt: skip
FIRST_FAILURES = 2  # so many failed calls before the first good one stop a live run
LAST = "book_print"  # after it, no part of the whole book may be a stand-in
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
    earlier: bool = False  # it was given before this change (or to the run before this one)
    reason: str = ""


@dataclass
class BookRun:
    ctx: RunContext
    package: Package
    research: ResearchIn
    book: Book
    trace: Trace
    limits: BookLimits = field(default_factory=limits)
    previous: Book | None = (
        None  # the earlier book as this step left it: up to the freeze the state of that time, so
    )
    # that a kept record is what the next step read then, without what later steps added to it
    final: Book | None = (
        None  # the earlier book as it ended: every name and number that was ever given
    )
    frozen: Book | None = None
    # were the previous records written with today's prompts and schemas? A change at the second yes keeps them anyway
    same_version: bool = True
    changes: dict[str, Any] = field(
        default_factory=dict
    )  # what the user answered and took at the second yes
    from_run: str = ""
    step: str = ""  # the step that runs now; steps side by side set their own copy
    memo: dict[str, Any] = field(default_factory=dict)  # worked out once for all steps
    memory_path: str = ""  # the looks already given out, this run's own copy (section 6.4)
    # a step whose failed calls are said by the step itself (book_verify): they flag nothing and stop nothing
    quiet: bool = False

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
        splits: bool = False,
    ) -> Answer[O]:
        """One call. An answer that is cut off is asked for in smaller parts by whoever can split the order (``splits``);
        an order that is one piece gets the stand-in and says so, and the run goes on. ``order`` names what it writes (``SCR-003``, ``whole app``); together with ``round`` it is the unit of
        the one re-ask, so every round needs its own number. ``about`` holds the numbers for the trace."""
        try:
            try:
                return await self._ask(call, given, order=order, about=about, round=round, parent=parent, splits=splits)  # fmt: skip
            except TooLong as too_long:
                if splits:
                    raise  # fewer items in one call
                shorter = self._shorter_research(given, order, too_long)
                return await self._ask(call, shorter, order=order, about=about, round=round, parent=parent, splits=splits)  # fmt: skip
        except Truncated as exc:
            if splits:
                raise
            return self._cut_off(call, given, order, round, exc)

    async def _ask(self, call: SpecCallSpec[Any, O], given: CallInput, *, order: str, about: Sequence[str], round: int, parent: str, splits: bool) -> Answer[O]:  # fmt: skip
        self._fits(call, given)
        model = call.spec.output_model
        assert model is not None
        offline = self.ctx.offline
        prompt, schema = prompt_version(call), schema_version(model)
        asked: dict[str, Any] = {
            "call": call.id,
            "route": call.spec.route,
            "offline": offline,
            "given": given.model_dump(mode="json"),
        }
        key = book_key(prompt=f"{call.spec.version}.{prompt}", schema=schema, **asked)
        material = book_key(prompt="", schema="", **asked)
        said: dict[str, Any] = {
            "parent": parent or f"step:{self.step}",
            "orders": [order, *[a for a in about if a != order]],
            "version": f"{call.spec.version}.{prompt}.{schema}",
            "route": call.spec.route,
            "round": round,
            "went_in": _sizes(given),
        }
        hit = self._saved(key, one=not splits) or self._saved_before_an_update(material, model)
        if hit is not None and hit.get("cut"):
            self.trace.line("call", call.id, cached=True, error=f"cut off: {hit['reason']}", **said)
            raise Truncated(str(hit["reason"]))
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
                earlier=hit.get("round_of") != self.round_of,
                reason=str(hit.get("reason", "")),
            )
        else:
            paid = {"call": call.id, "order": order, "round": round, "round_of": self.round_of, "material": material}  # fmt: skip
            try:
                node = f"{call.id}:{order}:{round}"
                res = await self._pay(call, given, node, said)
                if res.flagged and not offline:
                    res = await self._once_more(call, given, node, said, res)
            except Truncated as exc:  # paid for as well: a resumed run halves at once
                cut = {**paid, "cut": True, "reason": str(exc)[:200]}
                self.memo.setdefault("failed_here", set()).add(key)
                self.ctx.store.put_checkpoint(self.ctx.run_id, key, cut)
                self.trace.line("call", call.id, error=f"cut off: {str(exc)[:200]}", **said)
                raise
            came_out = _sizes(res.output)
            if res.flagged:
                self.memo.setdefault("failed_here", set()).add(key)
            self.ctx.store.put_checkpoint(
                self.ctx.run_id,
                key,
                {
                    **paid,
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
            if not offline and not self.quiet:
                self._watch(res.flagged, res.reason)
        if got.flagged and self.quiet:
            self.memo.setdefault("unsaid", []).append(f"{call.id}:{order}")
        if got.flagged and not self.quiet:
            why = got.reason or "no usable answer"
            numbers = "+".join(dict.fromkeys([order, *about]))
            self.flag("fallback", order, f"{call.id} gave no usable answer ({why}).", f"{call.id}:{numbers}")  # fmt: skip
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
                    splits=len(batch) > 1,
                )
                return [(batch, got)]
            except (Truncated, TooLong) as exc:
                if len(batch) == 1:
                    raise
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
        if self.quiet:
            self.memo.setdefault("unsaid", []).append(f"{call.id}:{order}")
        else:
            self.flag(
                "fallback", order, f"The answer of {call.id} was cut off.", f"{call.id}:{order}"
            )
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

    async def _once_more(
        self,
        call: SpecCallSpec[Any, O],
        given: CallInput,
        node: str,
        said: dict[str, Any],
        first: RunResult[O],
    ) -> RunResult[O]:
        """One fresh try for a failed live call, before it counts as a part that failed."""
        res = await self._pay(call, given, f"{node}:again", said)
        res.cost_micros += first.cost_micros
        res.tokens_in += first.tokens_in
        res.tokens_out += first.tokens_out
        return res

    def _watch(self, failed: bool, reason: str) -> None:
        """A live run whose first calls all fail stops: something is wrong that more calls do not mend."""
        seen: dict[str, int] = self.memo.setdefault("calls", {"good": 0, "failed": 0})
        seen["failed" if failed else "good"] += 1
        if not seen["good"] and seen["failed"] >= FIRST_FAILURES:
            raise NothingAnswers(f"the first {seen['failed']} calls all failed: {reason[:200]}")

    def broken(self, calls: Sequence[str] | None = None) -> list[str]:
        """The parts that ended in a stand-in (of these calls, or of all), as ``look (LOOK-2)``."""
        rows = [(f.order.partition(":")[0].rsplit(".", 1)[-1], f.where) for f in self.book.flags if f.code == "fallback"]  # fmt: skip
        return sorted({f"{n} ({where})" for n, where in rows if calls is None or n in calls})

    def _saved(self, key: str, *, one: bool) -> dict[str, Any] | None:
        """What this very order gave before. A failure (a stand-in, or an answer that was cut off and cannot be halved:
        ``one``) counts only while the run that met it still goes: a resume or a later run tries it again."""
        store, run = self.ctx.store, self.ctx.run_id
        hit = store.get_checkpoint(run, key)
        taken = hit is None and bool(self.from_run)
        if taken:
            hit = store.get_checkpoint(self.from_run, key)
        if hit is None:
            return None
        failed = hit.get("flagged") or (hit.get("cut") and one)
        if failed and key not in self.memo.get("failed_here", ()):
            return None
        if taken:
            store.put_checkpoint(run, key, hit)
        return hit

    def _saved_before_an_update(self, material: str, model: type[BaseModel]) -> dict[str, Any] | None:  # fmt: skip
        """A prompt may become better while somebody looks at the plan of this run. What the run was told before about the
        very same material still counts, as long as the answer has today's shape: nobody who picked a look and answers one
        question gets three other looks. A new run starts with today's prompts."""
        if "materials" not in self.memo:
            saved = self.ctx.store.checkpoints(self.ctx.run_id)
            self.memo["materials"] = {
                x["material"]: x
                for x in saved
                if x.get("material") and not x.get("flagged") and not x.get("cut")
            }
        hit = self.memo["materials"].get(material)
        if hit is None:
            return None
        try:
            model.model_validate(hit["output"])
        except ValidationError:
            return None
        return hit

    @property
    def round_of(self) -> str:
        """This run since its last change: what was asked in it is new, everything else was known before."""
        if "round_of" not in self.memo:
            changes = self.ctx.store.get_run(self.ctx.run_id).get("changes", 0)
            self.memo["round_of"] = f"{self.ctx.run_id}:{changes}"
        return str(self.memo["round_of"])

    def _fits(self, call: SpecCallSpec[Any, Any], given: CallInput) -> None:
        cap = self.limits.field_chars_max
        for name in call.spec.untrusted_inputs:
            value = getattr(given, name)
            for text in value if isinstance(value, list) else [value]:
                if isinstance(text, str) and len(text) > cap:
                    raise TooLong(f"{call.id}: input {name} has {len(text)} characters, {cap} fit")

    def _shorter_research(self, given: CallInput, order: str, too_long: TooLong) -> CallInput:
        """One item whose research alone is longer than a field: first the quoted finds behind the facts go, then whole
        blocks from the end. What the package and the user said is never cut; if it is that, the run stops."""
        text, cap = str(getattr(given, "research", "")), self.limits.field_chars_max
        if len(text) <= cap:
            raise too_long
        blocks = [b for b in text.split("\n\n") if b.strip()]
        kept = [b.split("\nfinds:\n")[0] for b in blocks]
        while len(kept) > 1 and len("\n\n".join(kept)) > cap:
            kept.pop()
        shorter = "\n\n".join(kept)[:cap]
        self.note("research", f"shortened from {len(text)} to {len(shorter)} characters: {len(blocks) - len(kept)} of {len(blocks)} blocks left out", [order])  # fmt: skip
        return given.model_copy(update={"research": shorter})

    # ---- what stays --------------------------------------------------------------------------------------------
    def screens(self) -> list[ScreenBrief]:
        """The screens this book writes, in the order of the package (``--only`` makes a partial book)."""
        return [b for b in self.book.briefs if self.book.in_scope(b.id)]

    def stays(self, numbers: Iterable[str], answer: Answer[Any] | None = None, *, owner: Sequence[str] = (), call: str = "", wide: bool = True) -> bool:  # fmt: skip
        """**Keep the previous record** instead of the new answer? ``numbers`` are the package lines or records it rests on.
        Yes when they are word for word the same and nothing the user changed is about them: also when its order ran again
        because of a neighbour in the same portion, so what a change does not touch stays byte for byte. An answer that
        was given before the change brings nothing new. A call that failed then leaves nothing worth keeping.
        ``owner``: the record it is a part of; a change about the owner is about the part, a changed line of the owner is
        not. ``wide=False``: only the lines themselves and what research says about them count."""
        rests = list(numbers) or list(owner)
        if not self.same_lines(rests):
            return False
        heads = {n.partition(".")[0] for n in (*rests, *owner)} | set(rests)
        failed = self.failed(call) if call else set()
        if failed & (heads | {WHOLE}) or (
            failed and heads <= {"OFFLINE"}
        ):  # it rests on no record of its own
            return False
        if answer is not None and answer.earlier:
            return True
        return not heads & (self.touched if wide else self.researched)

    def failed(self, call: str) -> set[str]:
        """The numbers of the orders of this call that ended in their fallback in the earlier book."""
        flags = self.final.flags if self.final else []
        rows = [f.order.partition(":") for f in flags if f.code == "fallback"]
        return {n for name, _, order in rows if name == call for n in order.split("+")}

    @property
    def researched(self) -> set[str]:
        """The records about which research says something else than it did for the earlier book."""
        now, before = self.book.meta.research_sheets, self.final.meta.research_sheets if self.final else {}  # fmt: skip
        return {n for n in {*now, *before} if now.get(n) != before.get(n)}

    @property
    def touched(self) -> set[str]:
        """The records a change is about: points answered and offers taken since the earlier book, what they and the
        decisions resting on them speak of, lines of the package that changed, and what research says something new about. Who speaks of a feature and of no
        thing speaks of the things this feature remembers; of a rule or a screen alone, of those of its features."""
        if self.final is None:
            return set()
        if "touched" not in self.memo:
            before = {p.id: p.answer for p in self.final.open_points}
            taken = {o.id for o in self.final.offers if o.taken}
            rows = [
                {p.id, *p.about} for p in self.book.open_points if p.answer != before.get(p.id, "")
            ]
            rows += [{o.id, *o.about} for o in self.book.offers if o.taken and o.id not in taken]
            rows += [{n} for n in self.researched]
            rows += self._changed_records()
            own = {n for r in rows for n in r if n.startswith(("CHK-", "OFF-"))}
            rows += [set(d.about) for d in self.final.decisions if own & set(d.from_lines)]
            for r in rows:
                if not any(n.startswith("ENT-") for n in r) and not (
                    len(r) == 1 and "SCR-" in min(r)
                ):
                    near = self._features_of(r)
                    r |= {t for f in self.package.features if f.id in near for t in f.remembers}
                    r |= {t.id for t in self.package.things if near & set(t.features)}
            self.memo["touched"] = {n for r in rows for n in r}
        return set(self.memo["touched"])

    def _changed_records(self) -> list[set[str]]:
        """The rules (with their screens) and features that read differently than for the earlier book: others rest on them
        without naming the line. What rests on a line of a thing, a screen or a path names it, and ``same_lines`` sees it."""

        def by_record(book: Book) -> dict[str, list[PackageLine]]:
            out: dict[str, list[PackageLine]] = {}
            for x in book.lines:
                out.setdefault(x.record, []).append(x)
            return out

        assert self.final is not None
        now, before = by_record(self.book), by_record(self.final)
        own = {n for n, x in now.items() if x != before.get(n) and n.startswith(("RUL-", "FTR-"))}
        on = {r.id: set(r.screens) for r in self.book.rules}
        return [{n, *on.get(n, ())} for n in sorted(own)]

    def _features_of(self, records: set[str]) -> set[str]:
        """The features themselves, else those of the rules, else those of the screens among these records."""
        rules = {f for x in self.package.rules if x.id in records for f in x.features}
        screens = {f for b in self.book.briefs if b.id in records for f in b.features}
        return {n for n in records if n.startswith("FTR-")} or rules or screens

    def same_lines(self, numbers: Iterable[str]) -> bool:
        """Are these package lines (or whole package records, ``ENT-001``) word for word what they were in the previous
        book?"""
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

    def number_flags(self) -> None:
        """Flags are numbered by what they say, not by which call was faster."""
        self.book.flags.sort(key=lambda f: (f.code, f.where, f.text))
        for n, f in enumerate(self.book.flags, 1):
            f.id = f"FLG-{n:03d}"

    def save(self) -> None:
        self.number_flags()
        self.ctx.store.write_text(self.ctx.run_id, RECORDS, dumps(self.book))

    def for_step(self, name: str) -> BookRun:
        """The same run seen by one step: the book, the trace and the store are shared."""
        early = name in BEFORE_FREEZE and self.frozen is not None
        return replace(self, step=name, previous=self.frozen if early else self.final)

    def at_freeze(self) -> Book:
        """The records when this run froze its names: for a step that runs beside the screens, which add names."""
        if "at_freeze" not in self.memo:
            try:
                self.memo["at_freeze"] = loads(self.ctx.store.read_text(self.ctx.run_id, FROZEN))
            except NotFound:
                return self.book
        return self.memo["at_freeze"]  # type: ignore[no-any-return]

    def done(self) -> None:
        """Save the records once every step that runs beside this one is through. A run that stops before that starts the
        whole stage again from what stood before it, and finds each answer under the same key."""
        finished: set[str] = self.memo.setdefault("finished", set())
        finished.add(self.step)
        if set(self.ctx.stage_steps) <= finished:
            self.save()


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
            run.done()
            if not ctx.offline and (bad := run.broken(None if name == LAST else FOUNDATION)):
                raise FailedParts(bad)

        return step

    return wrap


def open_run(ctx: RunContext) -> BookRun:
    """The book of this run: from memory, from ``records.json`` after a restart, or a new one."""
    if isinstance(ctx.book, BookRun):
        return ctx.book
    rec = ctx.store.get_run(ctx.run_id)
    package = ctx.package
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
    changing = bool(before)
    then = read(ctx.run_id, FROZEN) if before else ""
    if not before and from_run:
        before, version = read(from_run, RECORDS), store.get_run(from_run).get("book_version")
        then = read(from_run, FROZEN)
    final = loads(before) if before else None
    if not records:
        store.update_run(ctx.run_id, book_version=now)
    book = loads(records) if records else Book()
    if not records:
        book.meta.only = [str(x) for x in rec.get("only") or []]
    ctx.book = BookRun(
        ctx=ctx,
        package=package,
        research=ResearchIn.load(
            rec.get("research_path"), numbers=[x.id for x in package_lines(package)]
        ),
        book=book,
        previous=final,
        final=final,
        frozen=loads(then) if final and then else None,
        same_version=changing or version == now,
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
