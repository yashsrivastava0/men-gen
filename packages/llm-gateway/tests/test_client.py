"""The in-process client and the registry of call specs."""

from __future__ import annotations

import pytest

from mde_core.clock import FakeClock
from mde_core.errors import NotFound
from mde_llm_gateway.client import InProcessGatewayClient
from mde_llm_gateway.providers import ScriptedProvider
from mde_llm_gateway.registry import StaticRegistry
from mde_llm_gateway.testing_specs import (
    ALL_SPECS,
    ECHO_SPEC,
    SEARCH_SPEC,
    EchoIn,
    EchoOut,
    build_test_gateway,
    make_ctx,
)

GOOD = EchoOut(answer="hello there", confidence=0.5)


async def test_in_process_client_runs_and_reports_budget(clock: FakeClock) -> None:
    provider = ScriptedProvider(mode="live", billable=True, clock=clock).queue("T1.echo", GOOD)
    client = InProcessGatewayClient(build_test_gateway(provider, clock=clock))
    result = await client.run(ECHO_SPEC, EchoIn(question="q"), make_ctx())
    assert result.output == GOOD
    status = await client.budget_status()
    assert status.spent_micros == result.usage.cost_micros > 0


def test_static_registry_lookup_and_errors() -> None:
    registry = StaticRegistry(ALL_SPECS)
    assert registry.get("T1.echo") is ECHO_SPEC
    assert registry.get("T4.search", 2) is SEARCH_SPEC
    assert {s.id for s in registry.catalog()} == {s.id for s in ALL_SPECS}
    with pytest.raises(NotFound, match="unknown call id"):
        registry.get("nope")
    with pytest.raises(NotFound, match="v9"):
        registry.get("T1.echo", 9)
