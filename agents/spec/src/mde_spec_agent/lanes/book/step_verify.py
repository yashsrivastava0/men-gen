"""Agent 4 as a step of a book run (D-494 to D-497): Verify reads the finished sheets, this lane's writers change them.

Verify is injected (``mde_spec_core.verify_port``). Without it the step does nothing and writes no ``verify.json``, so the
builder says that nobody verified the book. What Verify finds is put to the writers as questions about a sheet or its
layouts; what needs no writer (the person's choices, added suggestions) code puts in. A call that fails is said in
``verify.json`` and in ``verify-state.json``; it flags nothing and stops nothing."""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from typing import Any, cast

from mde_spec_agent.calls.base import SpecCallSpec
from mde_spec_agent.lanes.book.engine import PREVIOUS, BookRun, TooLong, book_step
from mde_spec_agent.lanes.book.screen_keep import VERIFIED, Keep
from mde_spec_agent.lanes.book.screen_layout_write import layouts, mended, standing
from mde_spec_agent.lanes.book.screen_write import Writer, portions, with_questions
from mde_spec_agent.lanes.book.sorting import chunks
from mde_spec_agent.lanes.book.step_screens import CRITIC, STILL
from mde_spec_agent.run.store import NotFound
from mde_spec_core.book import Book, dumps
from mde_spec_core.book.checks import STRUCTURE
from mde_spec_core.book.screens import ScreenWorks
from mde_spec_core.verify_port import (
    BookAsk,
    BookNote,
    BookReview,
    Defect,
    PortCallSpec,
    VerifyCallInput,
    apply_review,
    book_verify_json,
    load_book_verifier,
)

REPORT = "verify.json"  # in the run folder, beside book/: what the builder reads
BEFORE = "book-before-verify.json"  # the records as Verify got them, to see what it changed
ROUND = 6  # the writers' own round of this step: 1 to 5 are Spec's
PLACE = (
    10,
)  # the check "a place for everything": what a changed sheet may newly lack in its layouts


def asker(run: BookRun) -> BookAsk:
    """Verify's only way to a model: the same saved answers, trace and money as every call of the book."""

    async def ask(call: PortCallSpec, given: VerifyCallInput, *, order: str, about: Sequence[str] = ()) -> Any | None:  # fmt: skip
        spec: SpecCallSpec[Any, Any] = SpecCallSpec(spec=call.spec, kind=call.kind, timeout_s=call.timeout_s, fallback=call.fallback, validators=call.validators)  # fmt: skip
        try:
            got = await run.ask(spec, cast(Any, given), order=order, about=about, round=ROUND)
        except TooLong as exc:  # said as not checked, never cut silently
            run.note("verify", str(exc), list(about))
            return None
        return None if got.flagged else got.output

    return ask


def _read(run: BookRun, run_id: str, name: str) -> str:
    try:
        return run.ctx.store.read_text(run_id, name)
    except NotFound:
        return ""


def _earlier(run: BookRun) -> dict[str, Any] | None:
    """What Verify did to the book this one starts from: the one before a change, else that of ``--from-run``."""
    changing = bool(_read(run, run.ctx.run_id, PREVIOUS))
    source = run.ctx.run_id if changing else run.from_run
    text = _read(run, source, VERIFIED) if source else ""
    state = json.loads(text) if text else None
    return state if state and state.get("round_of") != run.round_of else None


def _by_screen(notes: Sequence[BookNote], half: str) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for n in notes:
        if n.half == half:
            out.setdefault(n.screen, []).append(n.question)
    return out


def _sheets(w: Writer, screens: Sequence[str]) -> dict[str, tuple[str, str]]:
    """``{screen: (what it does, how it looks)}`` as text, to see what was really changed."""
    out = {}
    for s in screens:
        works = w.book.work(s).model_copy(update={"written": 0, "still_open": []})
        looks = w.book.looks_of(s)
        out[s] = (works.model_dump_json(), looks.model_dump_json(exclude={"rejected"}))
    return out


async def _rewrite(run: BookRun, w: Writer, notes: Sequence[BookNote]) -> tuple[dict[str, list[str]], set[str]]:  # fmt: skip
    """The writers answer what was found: first what a screen does, then how it looks. Returns the questions a writer
    says it closed and the screens whose writer failed."""
    w.keep.finished = (
        False  # what Verify changes stays changed: no earlier sheet is put back over it
    )
    written = w.written()
    works = _by_screen(notes, "works")
    # the holes the checks find on these sheets go into the same writing, so that they are not paid for a second time
    for s, found in w.holes("screen_works", STRUCTURE, list(works)).items():
        works[s] = [*works[s], *found]
    before = _sheets(w, written)
    closed: dict[str, list[str]] = {}
    orders = with_questions(portions(run, written), works)
    for n, wave in enumerate(chunks(orders, run.limits.wave_orders), 1):
        got = await w.works(wave, round=ROUND, wave=f"verify {n}", questions=works)
        closed |= got
    changed = [s for s in written if _sheets(w, [s])[s][0] != before[s][0]]
    looks = _by_screen(notes, "layouts")
    for s, found in w.holes("screen_layouts", PLACE, changed).items():
        looks.setdefault(s, []).extend(found)
    if looks:
        old = standing(w, list(looks))
        await layouts(w, with_questions(portions(run, written), looks), round=ROUND, wave="verify layouts", questions=looks)  # fmt: skip
        mended(w, old)
    unsaid: list[str] = run.memo.get("unsaid", [])
    failed = {s for row in unsaid if ".screen_" in row for s in row.partition(":")[2].split("+")}
    return closed, failed


_LINES = ("parts", "inputs", "actions", "moments")


def _one_id_each(book: Book, was: Mapping[str, ScreenWorks]) -> list[str]:
    """A rewrite never gives a new line an ID its sheet already uses: the builder refuses two of one."""
    renamed: list[str] = []
    for screen, old in was.items():
        had = {(name, x.id) for name in _LINES for x in getattr(old, name)}
        rows = [(name, x) for name in _LINES for x in getattr(book.work(screen), name)]
        taken = {x.id for name, x in rows if (name, x.id) in had}
        for name, line in rows:
            if (name, line.id) in had:
                continue
            if line.id in taken:
                line.id = f"{line.id}_{name[:-1]}"
                renamed.append(line.id)
            taken.add(line.id)
    return renamed


def _keep_open(book: Book, was: Mapping[str, ScreenWorks]) -> list[str]:
    """What waits for the person stays theirs to answer: a line with a stand-in that a writer closed, reworded or left
    out is put back as it was."""
    kept: list[str] = []
    for screen, old in was.items():
        new = book.work(screen)
        for name in _LINES:
            rows: list[Any] = getattr(new, name)
            for line in getattr(old, name):
                if not line.stand_in:
                    continue
                at = next((i for i, x in enumerate(rows) if x.id == line.id), None)
                if at is None:
                    rows.append(line)
                elif rows[at].stand_in != line.stand_in:
                    rows[at] = line
                else:
                    continue
                kept.append(line.id)
    return kept


def _close(run: BookRun, notes: Sequence[BookNote], closed: Mapping[str, Sequence[str]]) -> None:
    """A line that was left open and is now answered is open no more."""
    done = {(n.screen, n.about) for n in notes if n.about and n.question in closed.get(n.screen, ())}  # fmt: skip
    for screen in dict.fromkeys(s for s, _ in done):
        asked = {q for s, q in done if s == screen}
        works = run.book.work(screen)
        works.still_open = [q for q in works.still_open if q not in asked]
        run.book.flags = [f for f in run.book.flags if not (f.code == CRITIC and f.where == screen and f.text.removeprefix(STILL) in asked)]  # fmt: skip


def _left(review: BookReview, found: Sequence[dict[str, Any]], failed: set[str]) -> list[Defect]:
    """What stays open after the writers: what goes into ``verify.json``."""
    out = list(review.open)

    def row(severity: str, node: str, reason: str, change: str) -> Defect:
        n = len(out) + 1
        return Defect(id=f"V-{n:03d}", cls="B", node=node, reason=reason, change=change, severity=severity, source="model", code="VERIFY")  # type: ignore[arg-type]  # fmt: skip

    for x in found:
        if x["source"] in ("same", "clash", "thin", "enrich") and not x["changed"]:
            why = "the writer failed" if x["screen"] in failed else "the sheet was not changed"
            out.append(row("warning", x["screen"], f"Found but {why}: {x['question']}", "Look at this screen."))  # fmt: skip
    open_lines: dict[str, int] = {}
    for x in found:
        if x["source"] in ("left_open", "checklist") and not x["closed"]:
            open_lines[x["screen"]] = open_lines.get(x["screen"], 0) + 1
    out += [row("info", s, f"{n} questions of this sheet are still open.", "") for s, n in open_lines.items()]  # fmt: skip
    return out


def _again(run: BookRun, earlier: Mapping[str, Any]) -> None:
    """Every sheet stands as Verify left it: nothing is read a second time. What code had put in is put in again."""
    review = BookReview(hold=earlier.get("held", []), refuse=earlier.get("refused", []), added=earlier.get("added", []))  # fmt: skip
    apply_review(run.book, review)
    left = [Defect.model_validate(x) for x in earlier.get("open", [])]
    state = {**earlier, "round_of": run.round_of, "rewrote": [], "unchanged": True}
    run.ctx.store.write_text(run.ctx.run_id, VERIFIED, json.dumps(state, ensure_ascii=False, indent=1))  # fmt: skip
    run.ctx.store.write_text(run.ctx.run_id, REPORT, book_verify_json(left, earlier.get("not_checked", [])))  # fmt: skip
    run.note("verify", "every sheet stands as Verify left it: nothing was read again")


@book_step("book_verify")
async def verify_step(run: BookRun) -> None:
    verifier = load_book_verifier()
    if verifier is None:
        run.note("verify", "Verify is not installed: nobody read the book")
        return
    w = Writer(run)
    written = w.written()
    if not written:
        return
    earlier = _earlier(run)
    keep = Keep(run)
    settled = {s for s in written if keep.settled(s)}
    if earlier is not None and len(settled) == len(written):
        _again(run, earlier)
        return
    run.quiet = True
    run.ctx.store.write_text(run.ctx.run_id, BEFORE, dumps(run.book))
    review = await verifier.review(run.book, asker(run))
    # after a change only what the change reached is written again; a book Verify has not read is open everywhere
    writable = set(written) if earlier is None else set(written) - settled
    notes = [n for n in review.notes if n.screen in writable]
    before = _sheets(w, written)
    was = {s: run.book.work(s).model_copy(deep=True) for s in written}
    closed, failed = await _rewrite(run, w, notes)
    if twice := _one_id_each(run.book, was):
        run.note("verify", "a new line got an ID of its own", twice)
    if kept := _keep_open(run.book, was):
        run.note("verify", "kept open for the person, as before", kept)
    review.added = [a for a in review.added if a.screen in writable]
    apply_review(run.book, review)
    _close(run, notes, closed)
    after = _sheets(w, written)
    changed = [s for s in written if after[s] != before[s]]
    run.memo["verify_rewrote"] = set(changed)
    found = []
    for n in notes:
        half = 0 if n.half == "works" else 1
        moved = after[n.screen][half] != before[n.screen][half]
        said = n.question in closed.get(n.screen, ())
        found.append({**n.model_dump(), "changed": moved, "closed": said if n.half == "works" else moved})  # fmt: skip
    left = _left(review, found, failed)
    state = {
        "round_of": run.round_of,
        "rewrote": changed,
        "found": found,
        "added": [a.model_dump() for a in review.added],
        "held": review.hold,
        "refused": review.refuse,
        "open": [d.model_dump(mode="json") for d in left],
        "not_checked": review.not_checked,
        "dropped": review.dropped,
        "unchanged": not (changed or review.hold or review.refuse),
    }
    store = run.ctx.store
    store.write_text(run.ctx.run_id, VERIFIED, json.dumps(state, ensure_ascii=False, indent=1))
    store.write_text(run.ctx.run_id, REPORT, book_verify_json(left, review.not_checked))
    run.note("verify", f"{len(found)} findings for the writers, {len(changed)} screens changed, {len(left)} left open, {len(review.not_checked)} not checked", changed)  # fmt: skip
