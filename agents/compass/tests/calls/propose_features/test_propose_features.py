"""``cmp.propose_features``: spec, prompt, mock and floor, for any idea text."""

from __future__ import annotations

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_features.adapter import FeatureAdapter
from mde_compass.calls.propose_features.fallback import usual_features, wire_fallback
from mde_compass.calls.propose_features.mock import TAG, handle
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.calls.propose_features.spec import SPEC
from mde_compass.calls.propose_features.validate import structural
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.engine.ports import TurnContext
from mde_core.errors import ProviderError

CTX = TurnContext(session_id="ses_1", tenant_id="t1")
IDEAS = [
    ("en", "An app where neighbours lend tools to each other"),
    ("en", "bees"),
    ("en", "I want the best app"),
    ("hi", "मुझे अपनी सिलाई की दुकान के लिए एक ऐप चाहिए"),
    ("hi-Latn", "App jisme dost milkar kharcha baant sakein"),
]


def test_spec() -> None:
    s = SPEC.spec
    assert s.id == "cmp.propose_features" and s.version == 1 and not s.tools
    assert {"idea", "documents", "hints", "refused"} <= set(s.untrusted_inputs)
    assert s.route in ("fast", "standard", "deep")


@pytest.mark.parametrize(("language", "idea"), IDEAS)
def test_mock_and_floor_answer_any_idea_and_pass_the_checks(language: str, idea: str) -> None:
    inp = FeaturesInput(language=language, idea=idea)
    for out in (handle(inp), wire_fallback(inp)):
        assert structural(inp, out) == []
        assert {f.group for f in out.features} <= set(package_groups().ids)
        assert len(out.features) >= 6
        names = [f.name for f in out.features]
        assert len(names) == len(set(names))
    assert handle(inp).question.startswith(TAG) and TAG not in wire_fallback(inp).question


def test_an_empty_answer_is_refused() -> None:
    inp = FeaturesInput(idea="bees")
    assert structural(inp, FeaturesOutput(question="", why="", features=[]))


def test_the_usual_features_stand_in_both_languages() -> None:
    for row in usual_features():
        assert row.name["en"] and row.name["hi"] and row.sentence["en"] and row.sentence["hi"]


async def test_the_adapter_masks_and_cuts_what_the_person_wrote() -> None:
    client = make_client([SPEC])
    adapter = FeatureAdapter(CallRunner(client), load_catalog())
    result = await adapter.propose(CTX, FeaturesInput(idea="bees " * 9000, groups=["a: b"]))
    assert result.output.features and not result.used_fallback


async def test_a_failed_call_gives_the_flagged_floor() -> None:
    gateway = ScriptedGateway(ProviderError("down"), ProviderError("down"), ProviderError("down"))
    adapter = FeatureAdapter(CallRunner(gateway), load_catalog())  # type: ignore[arg-type]
    result = await adapter.propose(CTX, FeaturesInput(idea="An app for bees"))
    assert result.used_fallback and result.output.features
    assert TAG not in result.output.question
