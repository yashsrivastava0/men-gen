"""``LLM_TRACE_FILE``: one line per call for ``just trace``, with numbers and names and never the text."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from mde_contracts.gateway import Usage
from mde_core.clock import FakeClock
from mde_llm_gateway.providers import ScriptedProvider, ScriptedResponse
from mde_llm_gateway.testing_specs import (
    ECHO_SPEC,
    EchoIn,
    EchoOut,
    build_test_gateway,
    make_ctx,
    make_settings,
)

SCRIPT = Path(__file__).resolve().parents[3] / "scripts" / "llm_trace.py"


async def _call(clock: FakeClock, **settings: object) -> None:
    provider = ScriptedProvider(clock=clock)
    answer = EchoOut(answer="a-very-private-answer", confidence=0.5)
    provider.queue(
        "T1.echo", ScriptedResponse(output=answer, usage=Usage(input_tokens=7, output_tokens=3))
    )
    gw = build_test_gateway(provider, clock=clock, settings=make_settings(**settings))
    await gw.run(ECHO_SPEC, EchoIn(question="a-very-private-question"), make_ctx())


async def test_each_call_is_one_line_without_its_text(tmp_path: Path, clock: FakeClock) -> None:
    path = tmp_path / "trace" / "calls.jsonl"
    await _call(clock, llm_trace_file=str(path))
    await _call(clock, llm_trace_file=str(path))
    text = path.read_text(encoding="utf-8")
    assert "very-private" not in text
    lines = [json.loads(x) for x in text.splitlines()]
    assert len(lines) == 2
    assert lines[0]["spec_id"] == "T1.echo" and lines[0]["status"] == "ok"
    assert lines[0]["input_tokens"] == 7 and lines[0]["output_tokens"] == 3


def test_no_file_unless_asked_for() -> None:
    assert make_settings(llm_trace_file="").llm_trace_file is None


async def test_a_trace_that_cannot_be_written_does_not_fail_the_call(
    tmp_path: Path, clock: FakeClock
) -> None:
    (tmp_path / "taken").write_text("a file, not a folder", encoding="utf-8")
    await _call(clock, llm_trace_file=str(tmp_path / "taken" / "calls.jsonl"))


async def test_just_trace_reads_what_the_gateway_writes(tmp_path: Path, clock: FakeClock) -> None:
    spec = importlib.util.spec_from_file_location("llm_trace_under_test", SCRIPT)
    assert spec is not None and spec.loader is not None
    trace = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(trace)
    path = tmp_path / "calls.jsonl"
    await _call(clock, llm_trace_file=str(path))
    with path.open("a", encoding="utf-8") as out:
        out.write('{"torn')  # a stop in the middle of a line
    lines = trace.read(path)
    assert len(lines) == 1
    shown = trace.summary(lines)
    assert (
        "1 model calls" in shown and "T1.echo" in shown and "Failed or had to be fixed: 0" in shown
    )
