"""The second yes of a book run (prompt 16, section 9): the looks, a change, the yes. Used by ``SpecService``.

A change (an offer taken, a point answered) runs the book again: the saved answers come back by themselves, only the
orders whose own input changed are paid. Picking a look alone needs no run. The yes binds the hash of the book the user
saw, prints the final book with the chosen look only, and records approval, hash and look. An approved book never
changes: a later change is a new run.

While a change is written the book that waited for the yes is kept beside the run (``run/kept.py``). A change that ends
without a new book can go on (resume) or be taken back; until then the pages show the kept book."""

from __future__ import annotations

import asyncio
import gzip
import json
from collections.abc import Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from mde_compass_intake.book_package import Package, package_of_export
from mde_spec_agent.compose import route_prices_of
from mde_spec_agent.lanes.book.engine import CHANGES, FOLDER, PREVIOUS
from mde_spec_agent.lanes.book.screen_keep import VERIFIED
from mde_spec_agent.lanes.book.step_print import (
    SELF_CHECK,
    book_hash,
    render_book,
    self_check,
    write_book,
)
from mde_spec_agent.run import kept
from mde_spec_agent.run.orchestrator import Orchestrator
from mde_spec_agent.run.store import NotFound as StoreNotFound
from mde_spec_agent.views.book_estimate import change_preview
from mde_spec_agent.views.book_load import load_book
from mde_spec_agent.views.book_looks import looks_view, second_read
from mde_spec_core.book import Book, CheckInput
from mde_spec_core.book.checks import run_checks

if TYPE_CHECKING:
    from mde_spec_agent.service import SpecService

ANSWER_MAX = 2000
WRITING = ("queued", "running")
ENDING_S = 10.0


def _bad(message: str, fix: str = "") -> Exception:
    from mde_spec_agent.service import BadRequest

    return BadRequest(message, fix)


def _conflict(message: str, fix: str = "", **extra: Any) -> Exception:
    from mde_spec_agent.service import Conflict

    return Conflict(message, fix, **extra)


def _change_unfinished(service: SpecService, rec: Mapping[str, Any]) -> bool:
    """A change was started, and the new book does not wait for the yes yet."""
    if not rec.get("book") or rec["status"] in ("awaiting_g2", "approved"):
        return False
    if rec.get("step") == "done":  # stopped while it waited for the yes: the newest book is whole
        return False
    return kept.kept_record(service.store.run_dir(str(rec["id"]))) is not None


def can_take_back(service: SpecService, rec: Mapping[str, Any]) -> bool:
    return rec["status"] in ("partial", "failed") and _change_unfinished(service, rec)


def book_of(service: SpecService, run_id: str, *, being_written: bool = False) -> tuple[dict[str, Any], Book]:  # fmt: skip
    """The record and the book of a book run. While a change is written this is the book from before it, whole;
    ``being_written`` asks for the new one as far as it is."""
    rec = service.get_record(run_id)
    if not rec.get("book"):
        raise _conflict("This run wrote no build book, so it has no looks to choose from.")
    old = not being_written and _change_unfinished(service, rec)
    book = load_book(service.store, run_id, kept.KEPT if old else "")
    if book is None:
        raise _conflict("The book of this run is not written yet.", "Wait for the run to finish.")
    return rec, book


def view_looks(service: SpecService, run_id: str) -> dict[str, Any]:
    rec, book = book_of(service, run_id)
    out = looks_view(book, run_id)
    try:
        read = json.loads(service.store.read_text(run_id, VERIFIED))
    except (StoreNotFound, ValueError):
        read = {}
    out["second_read"] = second_read(book, read)
    out.update(
        {
            "run_id": run_id,
            "status": rec["status"],
            "content_hash": rec.get("content_hash"),
            "picked_look": rec.get("picked_look") or 0,
            "can_take_back": can_take_back(service, rec),
        }
    )
    return out


def _waiting_for_yes(service: SpecService, run_id: str, content_hash: str) -> tuple[dict[str, Any], Book]:  # fmt: skip
    rec, book = book_of(service, run_id)
    status = rec["status"]
    if status == "approved":
        raise _conflict(
            "This book is approved and does not change any more.",
            "Start a new run from this one (from_run) for a later change.",
        )
    if status != "awaiting_g2":
        fix = "Wait for it to finish, or resume it."
        if can_take_back(service, rec):
            fix = "Take the change back and the earlier book waits for your yes again."
            if status == "partial":
                fix = "Resume it to finish the change, or take the change back: then the earlier book waits again."
        raise _conflict(f"This run is {status}, not waiting for the yes.", fix)
    if not content_hash or content_hash != rec.get("content_hash"):
        raise _conflict(
            "The book changed since you looked at it, or the hash was not sent.",
            "Reload the page and decide on the version you see.",
            content_hash=rec.get("content_hash"),
        )
    return rec, book


def _look(book: Book, look: Any) -> int:
    if look is None:
        return 0
    numbers = [x.number for x in book.looks]
    if not isinstance(look, int) or isinstance(look, bool) or look not in numbers:
        raise _bad(
            f"There is no look {look!r}.", f"Pick one of {', '.join(map(str, sorted(numbers)))}."
        )
    return look


@dataclass(frozen=True)
class _Asked:
    """What the person wants to have changed, and nothing that says the same as the book."""

    rec: dict[str, Any]
    book: Book
    look: int
    offers: dict[str, bool]
    answers: dict[str, str]


def _asked(service: SpecService, run_id: str, payload: Mapping[str, Any]) -> _Asked:
    rec, book = _waiting_for_yes(service, run_id, str(payload.get("content_hash") or ""))
    offers = dict(payload.get("offers") or {})
    answers = dict(payload.get("answers") or {})
    look = _look(book, payload.get("look"))
    known_offers = {o.id: o for o in book.offers}
    known_points = {p.id: p for p in book.open_points}
    unknown = sorted((set(offers) - set(known_offers)) | (set(answers) - set(known_points)))
    if unknown:
        raise _bad(
            f"This book has nothing called {', '.join(unknown)}.", "Use the numbers of the page."
        )
    if not all(isinstance(v, bool) for v in offers.values()):
        raise _bad("An offer is taken (true) or left (false).")
    if not all(isinstance(v, str) and 0 < len(v.strip()) <= ANSWER_MAX for v in answers.values()):
        raise _bad(f"An answer is a text of 1 to {ANSWER_MAX} characters.")
    offers = {k: v for k, v in offers.items() if v != bool(known_offers[k].taken)}
    answers = {k: v.strip() for k, v in answers.items() if v.strip() != known_points[k].answer}
    if not offers and not answers and not look:
        raise _bad("Nothing was asked to change.", "Take an offer, answer a point or pick a look.")
    return _Asked(rec, book, look, offers, answers)


def _screens_about(asked: _Asked, package: Package) -> tuple[set[str], set[str], bool]:
    """The screens a change is about, those it can write again, and whether it speaks of the look. A thing that is
    written anew goes into every screen that shows it, so the second set is often much larger than the first."""
    rows = [p.about for p in asked.book.open_points if p.id in asked.answers]
    rows += [o.about for o in asked.book.offers if o.id in asked.offers]
    heads = [{n.partition(".")[0] for n in row} for row in rows]
    remembers = {(f.id, t) for f in package.features for t in f.remembers}
    remembers |= {(f, t.id) for t in package.things for f in t.features}
    things = {t for row in heads for t in row if t.startswith("ENT-")}
    # who speaks of a feature and of no thing speaks of the things this feature remembers (engine.BookRun.touched)
    bare = {n for row in heads if not any(x.startswith("ENT-") for x in row) for n in row}
    things |= {t for f, t in remembers if f in bare}
    named: set[str] = set().union(*heads)

    def showing(numbers: set[str]) -> set[str]:
        briefs = [b for b in asked.book.briefs if asked.book.in_scope(b.id)]
        return {b.id for b in briefs if numbers & {b.id, *b.features, *b.rules}}

    return (
        showing(named),
        showing(named | {f for f, t in remembers if t in things}),
        "LOOK" in named,
    )


def _change_estimate(service: SpecService, run_id: str, asked: _Asked) -> dict[str, Any]:
    raw = (service.store.run_dir(run_id) / "input.json.gz").read_bytes()
    package = package_of_export(json.loads(gzip.decompress(raw)))
    assert package is not None  # a book run was started from one
    named, reached, looks = _screens_about(asked, package)
    writer, left = service.profiles.get("weak-default"), service.record.left_for(run_id)
    by_route = route_prices_of(service.core)
    return change_preview(package, writer, left, named, reached, looks=looks, by_route=by_route)


def preview_change(service: SpecService, run_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
    """What a change would cost, and what is left for it. Nothing is changed, called or spent."""
    asked = _asked(service, run_id, payload)
    offline = bool(asked.rec.get("offline", True))
    out: dict[str, Any] = {
        "run_id": run_id,
        "mode": "offline" if offline else "live",
        "rerun": bool(asked.offers or asked.answers),
        "limit_micros": service.record.cap_micros,
        "remaining_micros": service.record.left_for(run_id),
        "live": {"allowed": True, "blocked": None},
    }
    if not out["rerun"]:  # another look alone writes nothing
        return {**out, "estimate": {"low_micros": 0, "high_micros": 0}, "calls_by_step": {}, "refused": False}  # fmt: skip
    est = _change_estimate(service, run_id, asked)
    if offline:  # it costs nothing, so there is nothing to refuse
        est["refused"] = False
        est.pop("refusal_message", None)
        est.pop("refusal_fix", None)
    else:
        out["live"] = service.live_says(est, run_id)
    return {**out, **est}


def change(service: SpecService, run_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
    """Offers taken or left and open points answered, added to what was said before; a new run of the same book."""
    asked = _asked(service, run_id, payload)
    rec, look = asked.rec, asked.look
    if not asked.offers and not asked.answers:
        service.store.update_run(run_id, picked_look=look)
        return {"run_id": run_id, "status": "awaiting_g2", "rerun": False,
                "content_hash": rec.get("content_hash"), "picked_look": look}  # fmt: skip
    task = service._tasks.get(run_id)
    if task is not None and not task.done():
        raise _conflict("The run is still finishing.", "Try again in a moment.")
    if not rec.get("offline", True):
        service._live_gate(_change_estimate(service, run_id, asked), run_id)
    if look:
        service.store.update_run(run_id, picked_look=look)
    store = service.store
    kept.keep(store.run_dir(run_id))
    try:
        before = json.loads(store.read_text(run_id, CHANGES))
    except Exception:  # the first change of this run
        before = {}
    merged = {
        "answers": {**before.get("answers", {}), **asked.answers},
        "offers": {**before.get("offers", {}), **asked.offers},
    }
    store.write_text(run_id, CHANGES, json.dumps(merged, ensure_ascii=False, sort_keys=True) + "\n")
    store.write_text(run_id, PREVIOUS, store.read_text(run_id, "book/records.json"))
    store.update_run(
        run_id,
        status="queued",
        step=None,
        done_steps=[],
        changes=int(rec.get("changes") or 0) + 1,
    )
    store.append_event(run_id, "run.queued", data={"change": True})
    service._ctx.pop(run_id, None)
    service._spawn(run_id)
    return {
        "run_id": run_id,
        "status": "queued",
        "rerun": True,
        "picked_look": look or rec.get("picked_look") or 0,
    }


async def take_back(service: SpecService, run_id: str) -> dict[str, Any]:
    """The earlier book again, byte for byte and with its hash, in the place of a change that ended without a new one.
    The saved answers stay, so the same change asked for again does not pay for them twice."""
    rec, task = service.get_record(run_id), service._tasks.get(run_id)
    if rec["status"] not in WRITING and task is not None and not task.done():
        await asyncio.wait(
            {task}, timeout=ENDING_S
        )  # it has said how it ended, and is writing its last words
        rec, task = service.get_record(run_id), service._tasks.get(run_id)
    store, folder = service.store, service.store.run_dir(run_id)
    if rec["status"] in WRITING or (task is not None and not task.done()):
        raise _conflict("The change is still being written.", "Stop it first, then take it back.")
    before = kept.kept_record(folder) if can_take_back(service, rec) else None
    if before is None:
        fix = "Resume it to go on." if rec["status"] == "partial" else ""
        raise _conflict("There is no unfinished change to take back.", fix)
    store.update_run(run_id, done_steps=[])  # cut off from here on, a resume starts from the top
    kept.put_back(folder)
    before["updated_at"] = store.clock.now().isoformat()
    store.write_text(run_id, kept.RECORD, json.dumps(before, sort_keys=True, indent=1))
    store.append_event(run_id, "gate.opened", step="g2", data={"gate": "g2", "taken_back": True})
    service._ctx.pop(run_id, None)
    kept.forget(folder, f"{run_id}:{rec.get('changes')}")
    return service.snapshot(run_id)


TEST_APPROVAL = "test approval"


def approved_by(payload: Mapping[str, Any]) -> str:
    """Who said yes. A bench run says it with ``test``: it must never look like a person's yes."""
    return TEST_APPROVAL if payload.get("test") else "person"


def _blocked(blockers: list[dict[str, str]]) -> Exception:
    from mde_spec_agent.service import GateRequired

    first = " ".join(b["why"] for b in blockers[:3])
    return GateRequired(
        f"The builder would refuse this plan: {len(blockers)} name(s) in it lead nowhere. {first}",
        "Ask for a change about these places, or start a new run from this one: both write only those parts again.",
        blocking_checks=blockers[:20],
        blocking_checks_total=len(blockers),
    )


def approve(service: SpecService, run_id: str, content_hash: str, payload: Mapping[str, Any]) -> dict[str, Any]:  # fmt: skip
    """The yes. Without a look the recommended one is taken, and the book says that nobody picked it."""
    rec, book = _waiting_for_yes(service, run_id, content_hash)
    if (blockers := service.blocking_checks(run_id)) and not payload.get("acknowledge_blockers"):
        raise _blocked(blockers)
    asked = _look(book, payload.get("look"))
    picked = asked or int(rec.get("picked_look") or 0)
    if picked:
        book.meta.chosen_look, book.meta.look_chosen_by = picked, "user"
    else:
        best = sorted(book.looks, key=lambda x: (not x.recommended, x.number))
        book.meta.chosen_look = best[0].number if best else 0
        book.meta.look_chosen_by = "recommended" if best else ""
    files, plan = render_book(book)
    store = service.store
    write_book(store, run_id, files)
    found = run_checks(CheckInput(book=book, files=files, plan=plan), only=(19,))
    if found:  # a portion that does not fit is said, also after the yes
        report = json.loads(store.read_text(run_id, SELF_CHECK))
        report["errors"] += json.loads(self_check(found))["errors"]
        store.write_text(
            run_id, SELF_CHECK, json.dumps(report, ensure_ascii=False, indent=1) + "\n"
        )
    final = book_hash(files)
    record = {
        "content_hash": content_hash,
        "final_hash": final,
        "look": book.meta.chosen_look,
        "look_chosen_by": book.meta.look_chosen_by,
        "approved_by": approved_by(payload),
        "at": service.clock.now().isoformat(),
    }
    if blockers:
        record["acknowledged_blockers"] = [{k: b[k] for k in ("code", "where")} for b in blockers]
    Orchestrator(store, []).approve_gate(run_id, "g2", record)
    store.update_run(
        run_id,
        status="approved",
        approved_hash=content_hash,
        package_hash=final,
        chosen_look=book.meta.chosen_look,
        approved_by=record["approved_by"],
    )
    done = {
        "status": "approved",
        "content_hash": content_hash,
        "book": str((store.run_dir(run_id) / FOLDER).resolve()),  # what the builder is given
        "offline": bool(rec.get("offline", True)),
    }
    store.append_event(run_id, "run.finished", data=done)
    return {
        "run_id": run_id,
        "status": "approved",
        "content_hash": content_hash,
        "gate": "closed",
        "look": book.meta.chosen_look,
        "look_chosen_by": book.meta.look_chosen_by,
        "final_hash": final,
    }
