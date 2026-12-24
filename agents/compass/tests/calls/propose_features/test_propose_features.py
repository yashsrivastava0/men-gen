"""``cmp.propose_features``: the spec, the templates through the real mock pipeline, the validator, the fallback."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_features.fallback import wire_fallback
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.calls.propose_features.spec import SPEC
from mde_compass.calls.propose_features.validate import structural
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.engine.feature_card import areas_in

INP = FeaturesInput(
    language="en",
    idea="Neighbours lend each other ladders. Never any selling.",
    own_words=["ladder", "neighbour"],
    own_features=["Lend a ladder"],
    refused=["selling"],
    areas=areas_in("en"),
)


def test_the_person_is_data_and_the_call_has_no_tools() -> None:
    s = SPEC.spec
    assert s.id == "cmp.propose_features" and s.version == 1 and not s.tools
    assert set(s.untrusted_inputs) == {"idea", "facts", "own_words", "own_features", "refused"}


async def test_the_mock_runs_through_the_real_pipeline() -> None:
    res = await CallRunner(make_client([SPEC])).run(SPEC, INP, session_id="s", tenant_id="t")
    assert not res.used_fallback, res.reason
    lines = [f for g in res.output.groups for f in g.features]
    assert lines[0].name == "Lend a ladder" and len(lines) >= 12
    assert all(f.sentence.startswith("[mock]") for f in lines)


async def test_a_list_that_is_too_short_becomes_the_flagged_fallback() -> None:
    short = FeaturesOutput(question="?", why="", groups=[])
    assert structural(INP, short) and structural(INP, wire_fallback(INP)) == []
    gateway = ScriptedGateway(short, short)
    res = await CallRunner(gateway).run(SPEC, INP, session_id="s", tenant_id="t")  # type: ignore[arg-type]
    assert res.used_fallback and res.output == wire_fallback(INP)
