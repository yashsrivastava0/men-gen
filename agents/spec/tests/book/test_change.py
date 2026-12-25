"""One rule for a stopped run, an answer at the second yes, an earlier failure and a changed package: only what rests on
the change is written again, the rest stays byte for byte, and nothing is paid for twice."""

from __future__ import annotations

import asyncio
import copy
import hashlib
import json
import re
from collections import Counter
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import pytest

from evals.spec_book import mock_inputs
from mde_spec_agent import service_book
from mde_spec_agent.calls import base
from mde_spec_agent.calls.base import RunResult, Truncated
from mde_spec_agent.lanes.book import blocks, engine
from mde_spec_agent.lanes.book.engine import WHOLE
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.paths.schema import DecisionRow as PathDecision
from mde_spec_agent.lanes.book.patterns.spec import CALL as PATTERNS
from mde_spec_agent.lanes.book.screen_works.schema import DecisionRow as SheetDecision
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_agent.service import SpecService, build_service
from mde_spec_agent.spend import StopRequested
from mde_spec_core.book.base import Line
from mde_spec_core.book.works import Decision
from mde_spec_core.book.works import Rule as BookRule

Rec = dict[str, Any]
WORDS = {"text", "does", "what", "decision", "means", "job", "when", "happens", "way_out", "empty_means"}  # fmt: skip


def said(value: Any, more: str, key: str = "") -> Any:
    """The same answer with ``more`` behind every sentence, so that one sees in the book who wrote it."""
    if isinstance(value, dict):
        return {k: said(v, more, k) for k, v in value.items()}
    if isinstance(value, list):
        return [said(v, more, key) for v in value]
    return f"{value} {more}" if isinstance(value, str) and value and key in WORDS else value


class Calls:
    """Every call of a real run answers with its baseline, unless a test says otherwise."""

    def __init__(self) -> None:
        self.asked: list[tuple[str, str]] = []
        self.answer: Callable[[Any, Any, Any], Any] = lambda call, given, out: out
        self.before: Callable[[str], Awaitable[None]] | None = None

    async def run(self, call: Any, given: Any, *, node_ids: Any = (), step: str = "") -> Any:
        name = call.id.rpartition(".")[2]
        if self.before:
            await self.before(name)
        self.asked.append((name, node_ids[0].partition(":")[2]))
        out = self.answer(call, given, call.fallback(given))
        return out if isinstance(out, RunResult) else RunResult(output=out)

    def count(self, name: str) -> int:
        return sum(1 for n, _ in self.asked if n == name)


@pytest.fixture
def calls(monkeypatch: pytest.MonkeyPatch) -> Calls:
    made = Calls()

    async def run(_self: Any, *args: Any, **kwargs: Any) -> Any:
        return await made.run(*args, **kwargs)

    monkeypatch.setattr(base.CallRunner, "run", run)
    return made


@pytest.fixture
def service(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Callable[..., SpecService]:
    """A service with a data folder of its own: ``service("other")`` has never seen the runs of ``service()``."""
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "no-research"))

    def build(name: str = "one") -> SpecService:
        monkeypatch.setenv("SPEC_DATA_DIR", str(tmp_path / name))
        return build_service()

    return build


async def ended(s: SpecService, run_id: str) -> tuple[Rec, Rec]:
    """The record of the run and its book, when it stands still."""
    await asyncio.shield(s._tasks[run_id])
    rec = s.store.get_run(run_id)
    try:
        return rec, json.loads(s.store.read_text(run_id, "book/records.json"))
    except Exception:
        return rec, {}


async def started(s: SpecService, export: Rec, **options: Any) -> tuple[str, Rec, Rec]:
    raw = json.dumps(export).encode()
    path = Path(s.settings.spec_data_dir or "") / f"in-{hashlib.sha256(raw).hexdigest()[:8]}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw)
    state = await s.start_run(compass_path=path, offline=True, **options)
    return (state.run_id, *await ended(s, state.run_id))


def approved(s: SpecService, run_id: str, rec: Rec) -> str:
    service_book.approve(s, run_id, rec["content_hash"], {"look": 1})
    return run_id


@pytest.mark.parametrize("updated", [False, True])
async def test_one_answer_runs_only_what_rests_on_it(calls: Calls, service: Any, monkeypatch: pytest.MonkeyPatch, updated: bool) -> None:  # fmt: skip
    """Also when the prompts became better while the person was looking at the three looks: they picked one of these."""
    s = service()
    run_id, rec, first = await started(s, mock_inputs.big(24))
    paid, sheets = len(calls.asked), calls.count("screen_works")
    near = {x for p in first["open_points"] if p["id"] == "CHK-001" for x in p["about"]}
    assert near == {"SCR-001", "RUL-001"}
    near.add("ENT-001")  # the thing of the features this rule belongs to
    calls.asked.clear()
    if updated:
        monkeypatch.setattr(engine, "prompt_version", lambda call: "newer")
        monkeypatch.setattr(engine, "lane_version", lambda: "newer")
    body = {"answers": {"CHK-001": "Only for tomorrow."}, "content_hash": rec["content_hash"]}
    service_book.change(s, run_id, body)
    rec, second = await ended(s, run_id)
    await s.aclose()
    assert rec["status"] == "awaiting_g2" and calls.asked
    assert len(calls.asked) * 4 < paid and calls.count("screen_works") * 4 < sheets
    told = {d["id"] for d in second["decisions"] if "Only for tomorrow" in d["decision"]}
    assert told, "the answer is a decision of the book"
    assert second["looks"] == first["looks"] and not calls.count("look")
    for part in ("works", "things", "operations", "messages", "paths"):
        was = {x["id"]: x for x in first[part]}
        other = [x for x in second[part] if not near & {x["id"], *x.get("from_lines", [])}]
        changed = [(x, was[x["id"]]) for x in other if x != was[x["id"]]]
        assert other and not changed, part


@pytest.mark.parametrize("name", ["settle", "operations", "ways", "patterns", "words"])
async def test_a_failed_call_is_asked_again_and_its_answer_counts(calls: Calls, service: Any, name: str) -> None:  # fmt: skip
    def down(call: Any, given: Any, out: Any) -> Any:
        if call.id != f"spec.book.{name}":
            return out
        return RunResult(output=out, used_fallback=True, flagged=True, reason="provider down")

    def up(call: Any, given: Any, out: Any) -> Any:
        if call.id != f"spec.book.{name}":
            return out
        return type(out).model_validate(said(out.model_dump(mode="json"), "Better."))

    s = service()
    calls.answer = down
    run_id, rec, first = await started(s, mock_inputs.small())
    assert [f for f in first["flags"] if f["code"] == "fallback"]
    calls.answer = up
    _, _, second = await started(s, mock_inputs.small(), from_run=approved(s, run_id, rec))
    await s.aclose()
    s = service("other")
    _, _, fresh = await started(s, mock_inputs.small())
    await s.aclose()
    assert not [f for f in second["flags"] if f["code"] == "fallback"]
    better = json.dumps(second).count("Better.")
    assert better and better == json.dumps(fresh).count("Better.")


async def test_a_stop_in_the_middle_of_a_step_pays_nothing_twice(
    calls: Calls, service: Any
) -> None:
    async def stop(name: str) -> None:
        if name == "screen_works":
            await asyncio.sleep(0.05)  # its neighbours finish first, with answers of their own
            if calls.count(name) >= 9:
                raise StopRequested("stop requested")

    calls.answer = lambda call, given, out: type(out).model_validate(
        said(out.model_dump(mode="json"), "In own words.")
        if call.id.endswith((".paths", ".messages"))
        else out.model_dump(mode="json")
    )
    calls.before = stop
    s = service()
    run_id, rec, _ = await started(s, mock_inputs.big(24))
    assert rec["status"] == "partial"
    first, calls.before = Counter(calls.asked), None
    calls.asked.clear()
    await s.resume_run(run_id)
    rec, _ = await ended(s, run_id)
    await s.aclose()
    assert rec["status"] == "awaiting_g2"
    assert not set(calls.asked) & set(first)


async def test_numbers_do_not_depend_on_who_is_faster(calls: Calls, service: Any) -> None:
    """Sheets and paths are written side by side and both decide things. The same input gives the same book."""
    slow = {"screen_works": 0.0, "paths": 0.0}

    async def wait(name: str) -> None:
        await asyncio.sleep(slow.get(name, 0.0))

    def decides(call: Any, given: Any, out: Any) -> Any:
        if call.id == "spec.book.screen_works" and not given.asked:
            out.decisions = [
                SheetDecision(screen=x, question=f"Can {x} work as written?", decision="Differently.", reason="needed", from_lines=[x])
                for x in given.screens
            ]  # fmt: skip
        if call.id == "spec.book.paths":
            out.decisions = [
                PathDecision(question=f"What if one stops half way in {x}?", decision="It goes on.", reason="needed", about=[x])
                for x in dict.fromkeys(re.findall(r"FLW-\d+", given.paths))
            ]  # fmt: skip
            # one that names no path: it was lost in the next round, and sheets still pointed at its number (run B)
            screen = re.findall(r"SCR-\d+", given.paths)[0]
            out.decisions.append(PathDecision(question=f"Who says it on {screen}?", decision="It does.", reason="needed", about=[screen]))  # fmt: skip
        return out

    calls.answer, calls.before = decides, wait
    s = service()
    slow.update(paths=0.1)
    first_id, one, first = await started(s, mock_inputs.big(12))
    slow.update(paths=0.0, screen_works=0.05)
    other = service("other")
    _, two, second = await started(other, mock_inputs.big(12))
    await other.aclose()
    assert len(first["decisions"]) > 10 and one["content_hash"] == two["content_hash"]

    export = copy.deepcopy(mock_inputs.big(12))
    screens = export["brief"]["package"]["screens"]
    line = next(x for x in screens[6]["lines"] if x["kind"] == "shows")
    line["text"] += " And the floor."
    _, _, third = await started(s, export, from_run=approved(s, first_id, one))
    await s.aclose()
    asked = {d["id"]: d["question"] for d in first["decisions"]}
    assert asked.items() <= {d["id"]: d["question"] for d in third["decisions"]}.items()
    assert first["decisions"] == second["decisions"]


def test_an_order_that_cannot_be_split_gets_the_stand_in_when_its_answer_is_cut_off(small: Rec, open_book: Any) -> None:  # fmt: skip
    def cut(given: Any) -> Any:
        raise Truncated("max_tokens")

    run = open_book(small, answers={PATTERNS.id: cut})
    given = PATTERNS.spec.input_model()  # type: ignore[misc]
    got = asyncio.run(run.ask(PATTERNS, given, order=WHOLE))
    assert got.flagged and got.output == PATTERNS.fallback(given)
    assert [f.code for f in run.book.flags] == ["fallback"]
    with pytest.raises(Truncated):
        asyncio.run(run.ask(PATTERNS, given, order="two of them", splits=True))


def test_a_second_answer_that_is_cut_off_splits_the_order_too() -> None:
    assert SETTLE.split_reask and PATTERNS.split_reask


def test_a_line_may_rest_on_what_the_book_has_settled(small: Rec, open_book: Any) -> None:
    run = open_book(small)
    run.book.decisions.append(Decision(id="DEC-040", question="How late?", decision="Until 8."))
    run.book.everywhere.append(Line(id="EVW.failed", text="It says so.", origin="usual"))
    rests = sourced(run, ["DEC-040", "EVW.failed", "DEC-999"])
    assert rests["from_lines"] == ["DEC-040", "EVW.failed"] and rests["origin"] == "decided"
    assert rests["reason"] == "settled in DEC-040, EVW.failed"
    line = run.book.lines[0].id
    assert sourced(run, [line, "DEC-040"])["origin"] != "decided"
    assert "does not say" in sourced(run, ["DEC-999"])["reason"]
    own = {
        "approved": [line],
        "decided": [],
    }  # a rule of this book stands for the package lines behind it
    for origin, behind in own.items():
        run.book.rules.append(
            BookRule(id=f"RUL-90{len(behind)}", text="It stays.", from_lines=behind)
        )
        rests = sourced(run, [f"RUL-90{len(behind)}"])
        assert rests["from_lines"] == [f"RUL-90{len(behind)}"], origin
        assert (rests["origin"] == "decided") == (not behind)


async def test_calls_of_other_screens_say_what_goes_in_and_how_they_fail(calls: Calls, service: Any) -> None:  # fmt: skip
    from mde_spec_core.book import Book

    s = service()
    _, _, book = await started(s, mock_inputs.small())
    await s.aclose()
    text = blocks.other_calls_text(Book.model_validate(book), ["SCR-006"])
    mine = next(x for x in text.splitlines() if x.startswith("bookBooking("))
    call = next(o for o in book["operations"] if o["name"] == "bookBooking")
    assert all(v["name"] in mine for v in call["ins"]) and all(e["code"] in mine for e in call["errors"])  # fmt: skip
