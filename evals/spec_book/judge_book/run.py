"""One judge call for a book, over a fair sample chosen by code.

    uv run python -m evals.spec_book.judge_book.run --run <run folder> [--answers <dir>] [--out verdicts.json]

With ``--answers`` the answer comes from a file (the request is written there first: ``requests/<name>.md``, the answer
goes to ``answers/<name>.json``). Without it the call goes through the gateway as configured: mock by default, a real model
only with ``LLM_MODE=live``. The same call either way.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path
from typing import Any, cast

from evals.spec_book.judge_book.schema import JudgeIn, JudgeOut
from evals.spec_book.judge_book.spec import CALL
from evals.spec_book.measure import load_book
from mde_contracts.gateway import CallContext
from mde_core.errors import CassetteMissing
from mde_core.ids import new_id
from mde_core.settings import Settings
from mde_llm_gateway import create_gateway
from mde_llm_gateway.registry import AnySpec, StaticRegistry
from mde_spec_agent.compose import gateway_config
from mde_spec_agent.lanes.book.blocks import line_text, yaml_text
from mde_spec_core.book import Book, walk

# Room for two whole main sheets with everything that belongs to them. The gateway cuts a longer text without a word, so
# its own limit is set to the same number below and the package lines keep to it too.
SAMPLE_CHARS = 240_000
DROP = ("from_lines", "mark", "stand_in")
ELSEWHERE = "Every other number that the sample names (DEC-, RUL-, EVW-, OP-, SCR- ...) stands in the book too, only not here."


def _pick(items: Sequence[Any], count: int = 3) -> list[Any]:
    """The first, the middle and the last: the sheets written last count as much as the first."""
    if len(items) <= count:
        return list(items)
    if count == 1:
        return [items[len(items) // 2]]
    step = (len(items) - 1) / (count - 1)
    return [items[round(i * step)] for i in range(count)]


def sample(book: Book) -> JudgeIn:
    """First one of every kind, all about one main screen; then further sheets and their records, as long as there is room.

    One sheet with its layouts and calls is long. In the order "all sheets, then the rest" the calls, messages and looks
    fell out, and the judge counted them as missing from the book.
    """
    main = _pick([w for w in book.works if w.main] or book.works)
    screens = main + _pick([w for w in book.works if not w.main], 1)
    ids = [w.id for w in screens]

    def of(items: Sequence[Any], about: Sequence[str], count: int) -> list[Any]:
        return [x for x in items if set(getattr(x, "screens", None) or getattr(x, "about", ())) & set(about)][:count]  # fmt: skip

    first = ids[:1]
    paths = _pick([p for p in book.paths if p.done_when or p.branches], 1)
    groups: list[tuple[str, Sequence[Any]]] = [
        ("screen sheets", screens[:1]),
        ("rules", of(book.rules, first, 12)),
        ("server calls", of(book.operations, first, 6)),
        ("routes", [r for r in book.routes if r.id in ids]),
        ("messages", book.messages[:4]),
        ("behaviour everywhere", book.everywhere[:6]),
        ("decisions", of(book.decisions, first, 10)),
        ("things", _pick(book.things, 1)),
        ("paths", paths),
        ("character", [book.character] if book.character.in_short else []),
        ("looks", _pick(book.looks, 1)),
        ("layouts", [s for s in book.screen_looks if s.id in first]),
        ("page of the second yes", [book.page] if book.page.in_short else []),
        ("offers", book.offers),
        ("screen sheets", list(reversed(screens[1:]))),
        ("rules", of(book.rules, ids, 12)),
        ("server calls", of(book.operations, ids, 10)),
        ("things", _pick(book.things, 2)),
    ]
    parts: list[str] = []
    numbers: list[str] = []
    left: list[str] = []
    seen: set[int] = set()
    size = 0
    for title, records in groups:
        for record in records:
            if id(record) in seen:
                continue
            seen.add(id(record))
            text = f"== {title}\n{yaml_text(record, drop=DROP)}"
            number = str(getattr(record, "id", "") or title)
            if size + len(text) + 2 > SAMPLE_CHARS:
                left.append(number)
                continue
            size += len(text) + 2
            parts.append(text)
            numbers += [n for n, _ in walk(record)]
    package = [x for x in book.lines if x.record in ids or x.record in ("APP", "NICHE") or x.kind == "rule"]  # fmt: skip
    return JudgeIn(
        package="\n".join(line_text(x) for x in package)[:SAMPLE_CHARS],
        sample="\n\n".join(parts),
        left_out=(", ".join(left) or "nothing") + ". " + ELSEWHERE,
        numbers=sorted({*numbers, *(x.id for x in package)}),
    )


async def judge(book: Book, *, answers: Path | None = None) -> dict[str, Any]:
    """The verdicts; ``pending`` names the request that waits for an answer file."""
    given = sample(book)
    settings = Settings()
    provider = None
    if answers is not None:
        from evals.spec.stand_in import FileProvider

        provider = FileProvider(answers)
        settings = Settings(llm_mode="mock")
    gateway = create_gateway(
        settings,
        StaticRegistry([cast(AnySpec, CALL.spec)]),
        provider=cast(Any, provider),  # the file provider of the stand-in runs
        config=replace(
            gateway_config(offline=provider is not None), max_untrusted_chars=SAMPLE_CHARS
        ),
    )

    async def once(inp: JudgeIn) -> JudgeOut:
        context = CallContext(
            request_id=new_id("call"),
            budget_scope="eval:judge_book",
            purpose="spec.eval.judge_book",
            session_id=new_id("ses"),
            tenant_id="spec_eval",
        )
        result = await gateway.run(CALL.spec, inp, context)
        assert isinstance(result.output, JudgeOut)
        return result.output

    try:
        out = await once(given)
        errors = [e for v in CALL.validators for e in v(given, out)]
        if errors:
            out = await once(given.model_copy(update={"reask": errors}))
            errors = [e for v in CALL.validators for e in v(given, out)]
    except CassetteMissing as exc:
        return {"pending": str(exc), "verdicts": [], "errors": []}
    return {"pending": "", "verdicts": [v.model_dump() for v in out.verdicts], "errors": errors}


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="The judge of a book")
    ap.add_argument("--run", type=Path, required=True)
    ap.add_argument("--answers", type=Path)
    ap.add_argument("--out", type=Path)
    args = ap.parse_args(argv)
    result = asyncio.run(judge(load_book(args.run), answers=args.answers))
    text = json.dumps(result, ensure_ascii=False, indent=1) + "\n"
    if args.out:
        args.out.write_text(text, encoding="utf-8")
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
