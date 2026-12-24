"""The second yes of a book run (prompt 16, section 9): the looks, a change, the yes. Used by ``SpecService``.

A change (an offer taken, a point answered) runs the book again: the saved answers come back by themselves, only the
orders whose own input changed are paid. Picking a look alone needs no run. The yes binds the hash of the book the user
saw, prints the final book with the chosen look only, and records approval, hash and look. An approved book never
changes: a later change is a new run."""

from __future__ import annotations

import json
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from mde_spec_agent.lanes.book.engine import CHANGES, PREVIOUS
from mde_spec_agent.lanes.book.step_print import (
    SELF_CHECK,
    book_hash,
    render_book,
    self_check,
    write_book,
)
from mde_spec_agent.run.orchestrator import Orchestrator
from mde_spec_agent.views.book_load import load_book
from mde_spec_agent.views.book_looks import looks_view
from mde_spec_core.book import Book, CheckInput
from mde_spec_core.book.checks import run_checks

if TYPE_CHECKING:
    from mde_spec_agent.service import SpecService

ANSWER_MAX = 2000


def _bad(message: str, fix: str = "") -> Exception:
    from mde_spec_agent.service import BadRequest

    return BadRequest(message, fix)


def _conflict(message: str, fix: str = "", **extra: Any) -> Exception:
    from mde_spec_agent.service import Conflict

    return Conflict(message, fix, **extra)


def book_of(service: SpecService, run_id: str) -> tuple[dict[str, Any], Book]:
    """The record and the book of a book run."""
    rec = service.get_record(run_id)
    if not rec.get("book"):
        raise _conflict("This run wrote no build book, so it has no looks to choose from.")
    book = load_book(service.store, run_id)
    if book is None:
        raise _conflict("The book of this run is not written yet.", "Wait for the run to finish.")
    return rec, book


def view_looks(service: SpecService, run_id: str) -> dict[str, Any]:
    rec, book = book_of(service, run_id)
    out = looks_view(book, run_id)
    out.update(
        {
            "run_id": run_id,
            "status": rec["status"],
            "content_hash": rec.get("content_hash"),
            "picked_look": rec.get("picked_look", 0),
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
        raise _conflict(
            f"This run is {status}, not waiting for the yes.",
            "Wait for it to finish, or resume it.",
        )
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


def change(service: SpecService, run_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
    """Offers taken or left and open points answered, added to what was said before; a new run of the same book."""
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
    if look:
        service.store.update_run(run_id, picked_look=look)
    if not offers and not answers:
        if not look:
            raise _bad(
                "Nothing was asked to change.", "Take an offer, answer a point or pick a look."
            )
        return {"run_id": run_id, "status": "awaiting_g2", "rerun": False,
                "content_hash": rec.get("content_hash"), "picked_look": look}  # fmt: skip
    task = service._tasks.get(run_id)
    if task is not None and not task.done():
        raise _conflict("The run is still finishing.", "Try again in a moment.")
    if not rec.get("offline", True):
        service._live_gate(None)
    store = service.store
    try:
        before = json.loads(store.read_text(run_id, CHANGES))
    except Exception:  # the first change of this run
        before = {}
    merged = {
        "answers": {**before.get("answers", {}), **answers},
        "offers": {**before.get("offers", {}), **offers},
    }
    store.write_text(run_id, CHANGES, json.dumps(merged, ensure_ascii=False, sort_keys=True) + "\n")
    store.write_text(run_id, PREVIOUS, store.read_text(run_id, "book/records.json"))
    store.update_run(run_id, status="queued", done_steps=[], changes=int(rec.get("changes", 0)) + 1)
    store.append_event(run_id, "run.queued", data={"change": True})
    service._ctx.pop(run_id, None)
    service._spawn(run_id)
    return {
        "run_id": run_id,
        "status": "queued",
        "rerun": True,
        "picked_look": look or rec.get("picked_look", 0),
    }


def approve(service: SpecService, run_id: str, content_hash: str, payload: Mapping[str, Any]) -> dict[str, Any]:  # fmt: skip
    """The yes. Without a look the recommended one is taken, and the book says that nobody picked it."""
    rec, book = _waiting_for_yes(service, run_id, content_hash)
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
        "at": service.clock.now().isoformat(),
    }
    Orchestrator(store, []).approve_gate(run_id, "g2", record)
    store.update_run(
        run_id,
        status="approved",
        approved_hash=content_hash,
        package_hash=final,
        chosen_look=book.meta.chosen_look,
    )
    store.append_event(
        run_id, "run.finished", data={"status": "approved", "content_hash": content_hash}
    )
    return {
        "run_id": run_id,
        "status": "approved",
        "content_hash": content_hash,
        "gate": "closed",
        "look": book.meta.chosen_look,
        "look_chosen_by": book.meta.look_chosen_by,
        "final_hash": final,
    }
