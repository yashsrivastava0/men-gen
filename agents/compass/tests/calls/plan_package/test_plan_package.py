"""``cmp.plan_package``: spec, prompt, the real pipeline in mock mode, the deterministic floor, the validator, the port."""

from __future__ import annotations

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.plan_package.adapter import PackagePlanAdapter
from mde_compass.calls.plan_package.fallback import wire_fallback
from mde_compass.calls.plan_package.schema import PackagePlanInput, PackagePlanOutput
from mde_compass.calls.plan_package.spec import SPEC
from mde_compass.calls.plan_package.validate import structural
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.ids import IdLedger
from mde_compass.engine.package_frame import plan_input, prepare
from mde_compass.engine.package_testing import CTX, larger_talk, small_talk
from mde_core.errors import ProviderError
from mde_llm_gateway.strict_schema import to_strict_schema


def request(large: bool = False) -> PackagePlanInput:
    return plan_input(prepare(larger_talk() if large else small_talk(), IdLedger()))


def test_the_spec_has_no_tools_and_treats_the_talk_as_data() -> None:
    s = SPEC.spec
    assert s.id == "cmp.plan_package" and s.version == 1 and not s.tools
    ours = {"language", "groups", "feature_questions"}
    assert set(s.untrusted_inputs) == set(PackagePlanInput.model_fields) - ours
    assert s.fallback == "compass.plan_package" and s.mock_handler.endswith("mock:handle")
    assert to_strict_schema(PackagePlanOutput)


def test_the_talk_reaches_the_planner_word_for_word() -> None:
    inp = request()
    assert "No prices, nobody pays." in inp.user_words and "WRD-005" in inp.user_words
    assert "List of clothes" in inp.features and "Paying" in f"{inp.features}{inp.not_included}"
    assert all(group in inp.groups for group in package_groups().ids)


@pytest.mark.parametrize("large", [False, True])
async def test_mock_mode_answers_through_the_real_pipeline(large: bool) -> None:
    client = make_client([SPEC])
    result = await PackagePlanAdapter(CallRunner(client), load_catalog()).plan(CTX, request(large))
    out = result.output
    assert not result.used_fallback and structural(request(large), out) == []
    assert {g.group for g in out.groups} == set(package_groups().ids)
    refs = {f.ref for f in out.features}
    served = {f for s in out.screens for f in s.features}
    assert refs <= served
    assert all(f.reason or f.mark != "guess" for f in out.features)


def test_the_floor_marks_only_what_was_said_as_said() -> None:
    out = wire_fallback(request())
    known = {w.id for w in small_talk().user_words}
    for row in [*out.features, *out.groups, *out.people]:
        assert (row.mark == "said") <= bool(set(row.words) & known)


@pytest.mark.parametrize("language", ["en", "hi"])
def test_the_floor_has_one_way_for_what_cannot_be_done_and_names_the_states(language: str) -> None:
    out = wire_fallback(request().model_copy(update={"language": language}))
    (way,) = [x for x in out.lines if x.of == "offline"]
    assert way.kind == "way" and way.text and (way.mark != "guess" or way.reason)
    lives = [t.states for t in out.things if t.states]
    assert lives and all(len(set(states)) == len(states) >= 3 for states in lives)


def test_an_empty_plan_is_refused() -> None:
    assert len(structural(request(), PackagePlanOutput())) == 2


async def test_a_failed_call_is_answered_by_the_floor_and_says_so() -> None:
    gateway = ScriptedGateway(ProviderError("down"))
    result = await PackagePlanAdapter(CallRunner(gateway), load_catalog()).plan(CTX, request())  # pyright: ignore[reportArgumentType]
    assert result.used_fallback and result.output == wire_fallback(request())


async def test_an_empty_answer_is_answered_by_the_floor_too() -> None:
    gateway = ScriptedGateway(PackagePlanOutput())
    result = await PackagePlanAdapter(CallRunner(gateway), load_catalog()).plan(CTX, request())  # pyright: ignore[reportArgumentType]
    assert result.used_fallback and result.output.features
