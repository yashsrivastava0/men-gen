"""``python -m mde_verify_agent <book folder>``: Verify alone. It reads a finished build book and prints what it found.

``<book folder>`` holds ``records.json``; a run folder of Spec (with ``book/`` in it) or the file itself will do too.
``--out <file>`` also writes the whole review as JSON. The book is never changed: inside a run, Spec's writers do that
(the Spec agent's own ``book verify <run>`` does both, on a copy).

Without ``LLM_MODE=live`` no model is asked: only what code can see is checked, for free, with no key and no network.

Exit codes: 0 read (with or without findings), 1 a question got no answer, 2 bad input or settings.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from mde_contracts.gateway import CallContext, GatewayClient
from mde_core.errors import MdeError
from mde_core.ids import new_id, new_ulid
from mde_core.logging import configure_logging
from mde_core.money import micros_to_usd
from mde_core.settings import Settings, load_settings
from mde_llm_gateway import (
    BudgetConfig,
    GatewayConfig,
    InProcessGatewayClient,
    StaticRegistry,
    create_gateway,
)
from mde_spec_core.book import RECORDS_FILE, Book, load
from mde_spec_core.verify_port import BookReview, PortCallSpec, VerifyCallInput
from mde_verify_agent.book.calls import CALLS
from mde_verify_agent.book.calls.common import TIMEOUT_S
from mde_verify_agent.book.review import review

EXIT_OK, EXIT_NOT_CHECKED, EXIT_USAGE = 0, 1, 2
FIELD_CHARS = 120_000  # the gateway cuts a longer field without a word, so a longer one is not sent
AT_ONCE = 4  # every call in flight holds its worst case against the money limit
SCOPE = "verify"  # its name in the spend ledger; the limit is the gateway's own


def find_book(given: Path) -> Path | None:
    """The ``records.json`` of a book folder, a run folder or the file itself."""
    tries = (given, given / RECORDS_FILE, given / "book" / RECORDS_FILE)
    return next((p for p in tries if p.is_file()), None)


def gateway(settings: Settings) -> InProcessGatewayClient:
    """Practice or live, as ``LLM_MODE`` says."""
    budget = BudgetConfig.load(cap_usd=settings.llm_budget_usd)
    budget = replace(
        budget,
        scope_kinds=budget.scope_kinds | {SCOPE},
        scope_caps_micros={**budget.scope_caps_micros, SCOPE: budget.cap_micros},
    )
    config = GatewayConfig(
        concurrency={"fast": AT_ONCE, "standard": AT_ONCE, "deep": AT_ONCE},
        timeout_s={"fast": TIMEOUT_S, "standard": TIMEOUT_S, "deep": TIMEOUT_S},
        max_untrusted_chars=FIELD_CHARS,
    )
    registry = StaticRegistry([c.spec for c in CALLS])
    return InProcessGatewayClient(
        create_gateway(settings, registry, config=config, budget_config=budget)
    )


class Asker:
    """One call at a time through the gateway. A call that fails is "not checked", and why is kept."""

    def __init__(self, client: GatewayClient) -> None:
        self.client = client
        self.scope = f"{SCOPE}:{new_ulid()}"
        self.cost_micros = 0
        self.failed: list[str] = []

    async def __call__(
        self, call: PortCallSpec, given: VerifyCallInput, *, order: str, about: Sequence[str] = ()
    ) -> Any | None:
        long = [n for n, v in given if isinstance(v, str) and len(v) > FIELD_CHARS]
        if long:
            self.failed.append(f"{order}: too long to send ({', '.join(long)})")
            return None
        ctx = CallContext(request_id=new_id("call"), budget_scope=self.scope, purpose=call.id)
        try:
            got = await self.client.run(call.spec, given, ctx)
        except MdeError as exc:
            self.failed.append(f"{order}: {type(exc).__name__}: {exc}")
            return None
        self.cost_micros += got.usage.cost_micros
        return got.output


def _block(title: str, rows: Sequence[str]) -> list[str]:
    return ["", f"{title} ({len(rows)})", *(f"  {r}" for r in rows)] if rows else []


def report(book: Book, found: BookReview, failed: Sequence[str] = ()) -> str:
    half = {"works": "what it does", "layouts": "how it looks"}
    nothing = found.empty and not (found.open or found.not_checked)
    return "\n".join(
        [
            f"{book.meta.name}: {len(book.works)} screens read.",
            *(["", "Nothing found."] if nothing else []),
            *_block(
                "For the writer of a screen",
                [f"{n.screen}, {half[n.half]} [{n.source}]: {n.question}" for n in found.notes],
            ),
            *_block("The person chose it and the book lost it", [*found.hold, *found.refuse]),
            *_block("Suggestions", [f"{a.screen}: {a.text}" for a in found.added]),
            *_block(
                "Left open, for a person or for Spec",
                [f"{d.id} {d.node}: {d.reason} {d.change}".rstrip() for d in found.open],
            ),
            *_block("Not checked, because the call failed", found.not_checked),
            *_block("Why", failed),
        ]
    )


async def check(book: Book, client: GatewayClient) -> tuple[BookReview, Asker]:
    ask = Asker(client)
    return await review(book, ask), ask


def _say(text: str) -> None:
    sys.stdout.write(text + "\n")
    sys.stdout.flush()


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="mde_verify_agent", description="Verify alone: reads a build book, changes nothing"
    )
    parser.add_argument("book", type=Path, help="a book folder, a run folder or a records.json")
    parser.add_argument("--out", type=Path, help="also write the whole review here, as JSON")
    args = parser.parse_args(argv)
    path = find_book(args.book.expanduser())
    if path is None:
        sys.stderr.write(f"{args.book}: no {RECORDS_FILE} there. Give the folder of a book.\n")
        return EXIT_USAGE
    configure_logging("WARNING", json=False, stream=sys.stderr)
    try:
        book = load(path)
    except ValidationError as exc:
        rows = [f"  {'.'.join(map(str, e['loc']))}: {e['msg'][:160]}" for e in exc.errors()]
        sys.stderr.write(f"{path} is not in the form Spec writes, {len(rows)} places:\n")
        sys.stderr.write("\n".join(rows[:10]) + "\n")
        return EXIT_USAGE
    try:
        settings = load_settings().for_agent("verify")
        client = gateway(settings)
    except (MdeError, ValidationError) as exc:
        sys.stderr.write(f"{exc}\n")
        return EXIT_USAGE
    live = settings.llm_mode == "live"
    _say(f"Book: {path}")
    _say(
        "Mode: LIVE. Real models read the book: this costs money."
        if live
        else "Mode: practice (LLM_MODE is not 'live'). No model reads the book: only what code can see is checked."
    )
    found, ask = asyncio.run(check(book, client))
    _say(report(book, found, ask.failed))
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(found.model_dump_json(indent=1) + "\n", encoding="utf-8")
        _say(f"\nThe whole review: {args.out}")
    _say(f"\nThe book was not changed. Cost: USD {micros_to_usd(ask.cost_micros):.4f}.")
    return EXIT_NOT_CHECKED if found.not_checked else EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
