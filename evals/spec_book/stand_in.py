"""STAND-IN runs of the build book: the real agent, its prompts, checks and printer, with answers from files.

    uv run python -m evals.spec_book.stand_in round --work <dir> --compass <export.json> [--research <book.json>]
        [--only SCR-001,SCR-002] [--mock-calls spec.book.things,...] [--ahead]
    uv run python -m evals.spec_book.stand_in check --work <dir>
    uv run python -m evals.spec_book.stand_in carry --work <dir>

One ``round`` goes as far as the answers allow and lists the requests that still need one (``requests/<name>.md``, the
answer goes to ``answers/<name>.json``). It is built on ``evals.spec.stand_in`` without a change there. The difference: each
round starts from the round before (``--from-run`` of the agent), so nothing that was answered is asked again, not even when
an example sheet changed. The book says STAND-IN.

``--ahead`` looks past what is not answered yet: such a call gets its mock answer, its request is written and listed all
the same, and the round goes on to the end. So the requests of later waves can be seen, and answered, at once. Use it in a
work folder of its own: its book is half made up.

``carry``: a prompt was sharpened after its question had been answered. When the same call was given the same material, the
answer to the earlier wording is taken over and noted in ``carried.txt``; one that no longer fits the schema is not.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import shutil
import sys
from collections import Counter
from collections.abc import Collection, Iterator, Sequence
from pathlib import Path
from typing import Any

from evals.spec.stand_in import (
    DRAIN_S,
    FileProvider,
    StandInService,
    check_answers,
    json_candidates,
)
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway.providers.base import ProviderRequest, ProviderResponse
from mde_spec_agent.config import SpecSettings
from mde_spec_agent.lanes.book.maker import told
from mde_spec_agent.service import _run_to_end
from mde_spec_core.book.keys import NOT_IN_KEY
from mde_spec_core.book.limits import limits
from mde_spec_core.config import default_config

_BESIDE = re.compile(
    rf'(?:^[^\n<]+\n)?<untrusted_content source="[\w.]+\.(?:{"|".join(set(NOT_IN_KEY) - {"reask"})})".*?</untrusted_content>',
    re.S | re.M,
)  # with the heading above it
LAST = "last-run.txt"
OPEN = "pending.txt"  # the requests the last round could not answer
DONE = ("approved", "awaiting_g2")


class BookStandIn(StandInService):
    """Says STAND-IN in the book, so nobody takes it for a live or a mock one."""

    async def _before_step(self, ctx: Any, name: str) -> None:
        ctx.label = "STAND-IN"


class Ahead(FileProvider):
    """Answers from files; what has none yet is asked and mocked."""

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        stem = self.stem(request)
        if (self.answers / f"{stem}.json").is_file():
            return await super().complete(request)
        if request.spec.id not in self.mock_calls:
            self._write_request(stem, request)
        self.mocked += 1
        return await self._mock.complete(request)


def _decided(work: Path, run_id: str) -> int:
    records = work / "data" / "runs" / run_id / "book" / "records.json"
    return len(json.loads(records.read_text(encoding="utf-8"))["decisions"]) if records.is_file() else 0  # fmt: skip


async def round_of(
    work: Path,
    compass: Path,
    research: Path | None = None,
    *,
    only: Sequence[str] = (),
    mock_calls: Collection[str] = (),
    ahead: bool = False,
) -> dict[str, Any]:
    service = BookStandIn(
        SpecSettings(spec_data_dir=work / "data"),
        Settings(llm_mode="mock"),
        research_runs_dir=work / "no-research",
        config=default_config(),
    )
    service.provider = (Ahead if ahead else FileProvider)(work, mock_calls=mock_calls)
    service.recover()
    last = work / LAST
    before = last.read_text(encoding="utf-8").strip() if last.is_file() else None
    if ahead:  # a mock answer that was saved would keep the real one out
        before = None
    try:
        out = await _run_to_end(
            service,
            compass_path=compass,
            synth=None,
            research_path=research,
            offline=True,
            from_run=before,
            only=only,
        )
        rest = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
        if rest:
            await asyncio.wait(rest, timeout=DRAIN_S)
    finally:
        await service.aclose()
    if before is None or out["status"] in DONE or _decided(work, out["run_id"]) > _decided(work, before):  # fmt: skip
        last.write_text(out["run_id"], encoding="utf-8")
    p = service.provider
    pending = sorted({r["stem"]: r for r in p.pending}.values(), key=lambda r: r["stem"])
    (work / OPEN).write_text("".join(f"{r['stem']}\n" for r in pending), encoding="utf-8")
    return {**out, "answered": p.answered, "mocked": p.mocked, "pending": pending}


def _material(request: Path) -> str:
    """What a call was given, without the prompt around it and without what is no part of its key either (what other
    calls have said meanwhile)."""
    text = request.read_text(encoding="utf-8")
    text = text.partition("\n# USER\n")[2].partition("\n# OUTPUT JSON SCHEMA\n")[0]
    return re.sub(r"\n{2,}", "\n", _BESIDE.sub("", text))


def _question(request: Path) -> tuple[str, str]:
    return request.stem.rsplit("-", 1)[0], _material(request)


def carry(work: Path) -> list[str]:
    """The latest of several earlier answers wins. Two open requests with the same material differ only in what they are
    told to do with it: nobody can say which of them an earlier answer belongs to, so neither gets one."""
    answers, requests = work / "answers", sorted((work / "requests").glob("*.md"))
    done = {
        _question(r): answers / f"{r.stem}.json"
        for r in sorted(requests, key=lambda r: r.stat().st_mtime)
        if (answers / f"{r.stem}.json").is_file()
    }
    out: list[str] = []
    last = set(
        (work / OPEN).read_text(encoding="utf-8").split()
    )  # what the last round could not answer
    still = [r for r in requests if r.stem in last and not (answers / f"{r.stem}.json").is_file()]
    same = Counter(_question(r) for r in still)
    for r in still:
        to, was = answers / f"{r.stem}.json", done.get(_question(r))
        if was is None or same[_question(r)] > 1:
            continue
        shutil.copyfile(was, to)
        if any(p.startswith(to.name) for p in check_answers(work)):
            to.unlink()
        else:
            out.append(f"{to.stem} takes the answer of {was.stem}")
    with (work / "carried.txt").open("a", encoding="utf-8") as f:
        f.writelines(f"{x}\n" for x in out)
    return out


def missing_fields(work: Path) -> list[str]:
    """What the schema of the request asks for and the answer leaves out. The model of a call fills such a field with its
    empty value, so the schema check alone calls a damaged answer good; a provider would never have sent it."""
    noted = work / "carried.txt"
    carried = set(noted.read_text(encoding="utf-8").split()) if noted.is_file() else set()
    problems: list[str] = []
    for path in sorted((work / "answers").glob("*.json")):
        request = work / "requests" / f"{path.stem}.md"
        if (
            not request.is_file() or path.stem in carried
        ):  # an earlier wording may have asked for less
            continue
        rest = request.read_text(encoding="utf-8").partition("\n# OUTPUT JSON SCHEMA\n")[2]
        schema = next((json.loads(c) for c in json_candidates(rest)), {})
        try:
            answer = json.loads(path.read_text(encoding="utf-8-sig"))
        except ValueError:
            continue  # said by the check of the schema
        left = list(_left_out(answer, schema, schema.get("$defs", {}), ""))
        problems += [f"{path.name}: {where}: the schema asks for it" for where in left[:6]]
    return problems


def lengths(work: Path, newest: int = 6) -> tuple[list[str], list[str]]:
    """The newest answers whose request sets a length, counted as the program counts them: what is too long, and all."""
    long: list[str] = []
    every: list[str] = []
    noted = work / "carried.txt"
    carried = set(noted.read_text(encoding="utf-8").split()) if noted.is_file() else set()
    files = sorted((work / "answers").glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    for path in files[: newest * 5]:
        request = work / "requests" / f"{path.stem}.md"
        if len(every) == newest or path.stem in carried or not request.is_file():
            continue
        text = request.read_text(encoding="utf-8")
        most = re.findall(r"^This answer, .*: at most (\d+) characters", text, re.M)
        most = most or re.findall(r"^SCR-\d+: at most (\d+) characters of text, ", text, re.M)
        if not most:
            continue
        try:
            size = told(json.loads(path.read_text(encoding="utf-8-sig")))
        except ValueError:
            continue
        top = sum(map(int, most))
        every.append(f"{path.name}: {size} of {top} characters")
        if size > top * (1 + limits().texts.slack):
            long.append(f"{path.name}: {size} characters of text, at most {top}: shorten it")
    return long, every


def _left_out(value: Any, schema: dict[str, Any], defs: dict[str, Any], at: str) -> Iterator[str]:
    if "$ref" in schema:
        schema = defs[schema["$ref"].rsplit("/", 1)[-1]]
    if isinstance(value, dict):
        yield from (f"{at}{name}" for name in schema.get("required", []) if name not in value)
        for name, inner in schema.get("properties", {}).items():
            if name in value:
                yield from _left_out(value[name], inner, defs, f"{at}{name}.")
    elif isinstance(value, list):
        for i, x in enumerate(value):
            yield from _left_out(x, schema.get("items", {}), defs, f"{at}{i}.")


def _csv(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="The build book with answers from files")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("round", help="one round")
    r.add_argument("--work", type=Path, required=True)
    r.add_argument("--compass", type=Path, required=True)
    r.add_argument("--research", type=Path)
    r.add_argument("--only", type=_csv, default=[])
    r.add_argument("--mock-calls", type=_csv, default=[])
    r.add_argument("--ahead", action="store_true", help="mock what has no answer yet and go on")
    c = sub.add_parser("check", help="check the answer files against their schemas")
    c.add_argument("--work", type=Path, required=True)
    k = sub.add_parser("carry", help="take over answers to an earlier wording of the same question")
    k.add_argument("--work", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "carry":
        sys.stdout.write("\n".join(carry(args.work) or ["nothing to take over"]) + "\n")
        return 0
    if args.cmd == "check":
        long, every = lengths(args.work)
        problems = check_answers(args.work) + missing_fields(args.work) + long
        sys.stdout.write("\n".join([*(problems or ["ok"]), *every]) + "\n")
        return 1 if problems else 0
    configure_logging("ERROR")
    out = asyncio.run(
        round_of(
            args.work,
            args.compass,
            args.research,
            only=args.only,
            mock_calls=args.mock_calls,
            ahead=args.ahead,
        )
    )
    sys.stdout.write(json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
