"""What every step of a book run shares: the folder that lets a run go on, the trace, and the one door for model calls."""

import asyncio
from dataclasses import asdict
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel

from mde_contracts.gateway import CallSpec
from mde_core.errors import BudgetExceeded, CassetteMissing, ProviderError
from mde_research_agent.adapters.recording import key_payload
from mde_research_agent.book.ask import FAILED_IN_A_ROW, Asker
from mde_research_agent.book.cli import cheaper, run_number
from mde_research_agent.book.context import Numbers
from mde_research_agent.book.limits import limits_for
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace, read_trace
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec, RunResult
from mde_research_agent.calls.registry import all_specs
from mde_research_agent.domain.book_work import Question
from mde_research_agent.ids import CounterIds
from mde_research_agent.ports.search import SearchRequest


class In(BaseModel):
    text: str


class Out(BaseModel):
    answer: str


CALL: ResearchCallSpec[In, Out] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.test",
        version=1,
        input_model=In,
        output_model=Out,
        system_template="x",
        user_template="x",
        template_root=Path("."),
        route="fast",
        reasoning_effort="low",
        max_output_tokens=10,
        mock_handler="x:y",
    ),
    timeout_s=1,
    fallback=lambda inp: Out(answer="fallback"),
)


class Runner:
    def __init__(self, *, missing: str = "", weak: bool = False) -> None:
        self.asked: list[str] = []
        self.missing = missing
        self.weak = weak

    async def run(self, cs: Any, inp: In) -> RunResult[Out]:
        await asyncio.sleep(0)
        self.asked.append(inp.text)
        if self.missing and self.missing in inp.text:
            raise CassetteMissing("no answer file")
        return RunResult(output=Out(answer=inp.text.upper()), used_fallback=self.weak, tokens_in=5)


def asker(tmp_path: Path, runner: Any) -> Asker:
    folder = RunFolder(tmp_path)
    return Asker(runner, folder, Trace(folder))


async def test_a_finished_call_is_never_asked_again(tmp_path: Path) -> None:
    first = Runner()
    assert (await asker(tmp_path, first).ask(CALL, In(text="a"))).output.answer == "A"
    second = Runner()
    again = await asker(tmp_path, second).ask(CALL, In(text="a"))
    assert (again.output.answer, again.cache_hit, second.asked) == ("A", True, [])


async def test_a_fallback_is_not_kept(tmp_path: Path) -> None:
    await asker(tmp_path, Runner(weak=True)).ask(CALL, In(text="a"))
    second = Runner()
    await asker(tmp_path, second).ask(CALL, In(text="a"))
    assert second.asked == ["a"]


async def test_without_a_model_the_fallback_answers(tmp_path: Path) -> None:
    ask = asker(tmp_path, None)
    assert not ask.may_answer
    assert (await ask.ask(CALL, In(text="a"))).output.answer == "fallback"


async def test_a_stop_comes_after_every_call_of_the_round(tmp_path: Path) -> None:
    runner = Runner(missing="b")
    ask = asker(tmp_path, runner)
    with pytest.raises(CassetteMissing):
        await ask.all(ask.ask(CALL, In(text=t)) for t in "abc")
    assert sorted(runner.asked) == ["a", "b", "c"]
    later = Runner()
    ask = asker(tmp_path, later)
    done = await ask.all(ask.ask(CALL, In(text=t)) for t in "abc")
    assert [r.output.answer for r in done] == ["A", "B", "C"]
    assert later.asked == ["b"], "what was answered before the stop is not asked again"


def test_steps_survive_a_stop_and_a_broken_one_is_done_again(tmp_path: Path) -> None:
    folder = RunFolder(tmp_path)
    questions = [Question(id="q001", orders=["F01"], text="How?")]
    folder.save_step(5, "questions", questions, list[Question])
    assert RunFolder(tmp_path).step(5, "questions", list[Question]) == questions
    folder.write_text("{half", "steps", "05-questions.json")
    assert folder.step(5, "questions", list[Question]) is None
    assert folder.step(6, "never", list[Question]) is None


def test_a_name_cannot_lead_out_of_the_folder(tmp_path: Path) -> None:
    folder = RunFolder(tmp_path / "run")
    for name in ("../../x", "/etc/passwd", "..", "a/../../b"):
        assert (tmp_path / "run").resolve() in folder.path("pages", name).resolve().parents


async def test_the_trace_keeps_the_tree_and_goes_on_after_a_stop(tmp_path: Path) -> None:
    folder = RunFolder(tmp_path)
    trace = Trace(folder)

    async def search(name: str) -> None:
        with trace.span("search", name) as line:
            await asyncio.sleep(0)
            line.note(gives="3 hits")

    with trace.span("step", "gather"):
        await asyncio.gather(search("a"), search("b"))
    with pytest.raises(ValueError), trace.span("step", "breaks"):
        raise ValueError
    Trace(folder).note("goes on")
    lines = {t.name: t for t in read_trace(folder)}
    assert lines["a"].parent == lines["b"].parent == lines["gather"].id
    assert lines["breaks"].error == "ValueError"
    assert len({t.id for t in lines.values()}) == 5


def test_numbers_go_on_after_the_ones_that_exist() -> None:
    n = Numbers()
    n.seen(["K014", "X02", "odd"])
    assert (n.new("K"), n.new("X"), n.new("Y")) == ("K015", "X03", "Y01")


def test_limits_come_from_the_data_file() -> None:
    small, _ = limits_for("small")
    medium, _ = limits_for("medium")
    large, note = limits_for("large")
    assert (small.apps, small.searches, small.searches_extra, small.pages) == (5, 120, 20, 200)
    assert (medium.apps, medium.searches, medium.pages, medium.gap_rounds) == (8, 300, 480, 2)
    assert large == medium and note


def test_the_new_search_fields_do_not_change_recorded_searches() -> None:
    """A recording made before the fields existed must still be found (D-163)."""
    defaults = asdict(SearchRequest(query=""))
    payload = key_payload(asdict(SearchRequest(query="q")), defaults)
    assert "objective" not in payload and "exclude_domains" not in payload
    assert "objective" in key_payload(asdict(SearchRequest(query="q", objective="why")), defaults)


def test_every_call_has_its_own_id() -> None:
    ids = [cs.id for cs in all_specs()]
    assert len(ids) == len(set(ids))


def test_the_command_line_only_makes_a_book_cheaper() -> None:
    limits, _ = limits_for("small")
    less = cheaper(limits, pages=60, searches=0)
    assert (less.pages, less.searches) == (60, limits.searches)
    assert cheaper(limits, pages=100_000, searches=100_000) == limits


class Purse:
    """Like the gateway: it holds back 10 for a call under way, books 1 at its end, and has 20 in all."""

    def __init__(self) -> None:
        self.held, self.spent, self.refused = 0, 0, 0

    async def run(self, cs: Any, inp: In) -> RunResult[Out]:
        if self.held + self.spent + 10 > 20:
            self.refused += 1
            raise BudgetExceeded("the budget is used up")
        self.held += 10
        await asyncio.sleep(0.001)
        self.held -= 10
        self.spent += 1
        return RunResult(output=Out(answer=inp.text.upper()))


async def test_a_call_without_money_waits_for_the_others_to_end(tmp_path: Path) -> None:
    """What is held back for calls under way is not spent: the run ends when the money is really gone."""
    purse = Purse()
    ask = asker(tmp_path, purse)
    with pytest.raises(BudgetExceeded):
        await asyncio.wait_for(ask.all(ask.ask(CALL, In(text=f"n{i}")) for i in range(30)), 5)
    assert purse.refused and purse.spent == 11, "eleven calls fit when they go one after the other"
    assert purse.held == 0


class Broken:
    """A model that fails for every text that has the word in it."""

    def __init__(self, word: str = "", status: int = 500) -> None:
        self.word, self.status, self.asked = word, status, 0

    async def run(self, cs: Any, inp: In) -> RunResult[Out]:
        self.asked += 1
        failed = self.word in inp.text
        return RunResult(
            output=Out(answer="x"),
            used_fallback=failed,
            failed=failed,
            reason="ProviderError" if failed else "",
            errors=["the service said no"] if failed else [],
            status=self.status if failed else 0,
        )


async def test_a_model_that_always_fails_stops_the_run(tmp_path: Path) -> None:
    runner = Broken()
    ask = asker(tmp_path, runner)
    for i in range(30):
        await ask.ask(CALL, In(text=f"n{i}"))
    assert runner.asked == FAILED_IN_A_ROW and "no usable answer" in ask.stopped
    assert ask.may_answer, "what is saved is still good"
    errors = [x.error for x in read_trace(RunFolder(tmp_path)) if x.kind == "call"]
    assert errors[0] == "ProviderError: the service said no", "the trace says why"
    for status in (401, 429):
        refused = asker(tmp_path / str(status), Broken(status=status))
        await refused.ask(CALL, In(text="n"))
        assert "the service said no" in refused.stopped, "the next call would get the same answer"


async def test_a_single_failure_stops_nothing(tmp_path: Path) -> None:
    runner = Broken("bad")
    ask = asker(tmp_path, runner)
    for i in range(3 * FAILED_IN_A_ROW):
        await ask.ask(CALL, In(text=f"{'good' if i % FAILED_IN_A_ROW == 0 else 'bad'} {i}"))
    assert runner.asked == 3 * FAILED_IN_A_ROW and not ask.stopped


class Gateway:
    def __init__(self, error: Exception | None = None, wait: float = 0.0) -> None:
        self.error, self.wait = error, wait

    async def run(self, spec: Any, inp: Any, ctx: Any) -> Any:
        await asyncio.sleep(self.wait)
        assert self.error is not None
        raise self.error


def runner_of(gateway: Any, **more: Any) -> CallRunner:
    return CallRunner(gateway, run_id="rrn_1", ids=CounterIds(), **more)


async def test_an_answer_that_cannot_be_used_has_its_price(tmp_path: Path) -> None:
    paid: dict[str, object] = {"input_tokens": 900, "output_tokens": 80, "cost_micros": 470}
    error = ProviderError("not what was asked for", status=400, details=paid)
    ask = asker(tmp_path, runner_of(Gateway(error)))
    result = await ask.ask(CALL, In(text="n"))
    assert (result.tokens_in, result.tokens_out, result.cost_micros) == (900, 80, 470)
    assert result.status == 400 and ask.cost_micros == 470
    line = next(x for x in read_trace(RunFolder(tmp_path)) if x.kind == "call")
    assert line.cost_micros == 470 and "not what was asked for" in line.error


def test_a_call_of_a_book_has_time_for_a_second_attempt() -> None:
    limit = runner_of(Gateway())._limit(CALL)
    assert limit == CALL.timeout_s + 5
    long = runner_of(Gateway(), attempt_s={"fast": 90.0, "standard": 150.0, "deep": 300.0})
    assert long._limit(CALL) > 2 * 90


def test_a_run_that_goes_on_keeps_its_number(tmp_path: Path) -> None:
    """The number is the scope of the budget: all starts of one run share one limit."""
    folder = RunFolder(tmp_path)
    assert run_number(folder, "rrn_new") == "rrn_new"
    folder.write_json({"run_id": "rrn_first"}, "run.json")
    assert run_number(folder, "rrn_new") == "rrn_first"
