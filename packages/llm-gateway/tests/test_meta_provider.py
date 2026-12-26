"""Meta as a vendor: the request that differs from OpenAI's, the answer parsing, and routing by config only.

The client is a stub and the responses are built with the OpenAI SDK's types: no network, no key.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from openai.types.responses import Response

from mde_core.errors import ConfigError
from mde_llm_gateway.doctor import probe_model
from mde_llm_gateway.factory import create_gateway, route_problems
from mde_llm_gateway.pricing import Pricing
from mde_llm_gateway.providers import ProviderCallError, ProviderRequest
from mde_llm_gateway.providers.meta_responses import MetaResponsesProvider
from mde_llm_gateway.providers.openai_responses import parse_response
from mde_llm_gateway.providers.routing import RoutingProvider
from mde_llm_gateway.testing_specs import (
    ECHO_SPEC,
    EchoIn,
    fake_api_key,
    make_settings,
    make_test_registry,
)

META = {"fast": "muse-ember-1.1", "standard": "muse-spark-1.3", "deep": "muse-spark-1.3"}


def live(**kw: object):
    return make_settings(llm_mode="live", forbid_live=False, **kw)


def request(effort: str = "low", max_output_tokens: int = 100) -> ProviderRequest:
    return ProviderRequest(
        spec=ECHO_SPEC,
        input=EchoIn(question="hi"),
        model="muse-spark-1.3",
        system="s",
        user="u",
        effort=effort,  # type: ignore[arg-type]
        max_output_tokens=max_output_tokens,
        tools=(),
        schema={"type": "object", "properties": {}, "required": [], "additionalProperties": False},
        schema_name="x",
        schema_hash="h",
        timeout_s=5.0,
    )


def provider(client: object = None) -> MetaResponsesProvider:
    return MetaResponsesProvider(client or object(), settings=live())  # type: ignore[arg-type]


def test_reasoning_is_never_switched_off_and_output_has_the_minimum() -> None:
    kwargs = provider().build_kwargs(request(effort="none", max_output_tokens=4))
    assert kwargs["reasoning"] == {"effort": "minimal"}
    assert kwargs["max_output_tokens"] == 16
    assert provider().build_kwargs(request(effort="high"))["reasoning"] == {"effort": "high"}
    assert kwargs["text"]["format"]["type"] == "json_schema"  # type: ignore[index]


def _message(text: str, phase: str | None = None) -> dict[str, object]:
    out: dict[str, object] = {
        "id": f"msg_{text}",
        "type": "message",
        "role": "assistant",
        "status": "completed",
        "content": [{"type": "output_text", "text": text, "annotations": []}],
    }
    if phase:
        out["phase"] = phase
    return out


def test_commentary_is_not_part_of_the_answer_when_the_answer_has_no_label() -> None:
    response = Response.model_validate(
        {
            "id": "resp_1",
            "object": "response",
            "created_at": 1,
            "model": "muse-spark-1.3",
            "status": "completed",
            "output": [_message("Let me look. ", "commentary"), _message('{"a":1}')],
            "parallel_tool_calls": True,
            "tool_choice": "auto",
            "tools": [],
        }
    )
    assert parse_response(response).text == '{"a":1}'


async def test_an_http_error_names_meta() -> None:
    import httpx2
    import openai

    class Refuses:
        async def create(self, **kwargs: object) -> Response:
            response = httpx2.Response(
                401, request=httpx2.Request("POST", "https://api.meta.ai/v1")
            )
            raise openai.AuthenticationError("no", response=response, body=None)

    class Client:
        responses = Refuses()

    with pytest.raises(ProviderCallError, match="Meta returned HTTP 401"):
        await provider(Client()).complete(request())


def test_a_meta_only_config_needs_only_the_meta_key(tmp_path: Path) -> None:
    settings = live(
        model_routes=META, meta_api_key=fake_api_key(), llm_budget_ledger=tmp_path / "l.jsonl"
    )
    gw = create_gateway(settings, make_test_registry())
    assert isinstance(gw.provider, MetaResponsesProvider) and gw.guard.bills
    client = gw.provider._client
    assert str(client.base_url) == "https://api.meta.ai/v1/"  # type: ignore[attr-defined]
    assert client.max_retries == 0  # type: ignore[attr-defined]


def test_a_missing_meta_key_is_named_with_its_route(tmp_path: Path) -> None:
    settings = live(model_routes=META, llm_budget_ledger=tmp_path / "l.jsonl")
    with pytest.raises(ConfigError, match=r"META_API_KEY.*route fast uses muse-ember-1.1"):
        create_gateway(settings, make_test_registry())
    assert route_problems(settings) == ["META_API_KEY (route fast uses muse-ember-1.1)"]


def test_meta_can_serve_one_route_beside_another_vendor(tmp_path: Path) -> None:
    settings = live(
        model_routes={**META, "fast": "gpt-6-luna"}, llm_budget_ledger=tmp_path / "l.jsonl"
    )
    gw = create_gateway(
        settings, make_test_registry(), openai_client=object(), meta_client=object()
    )
    assert isinstance(gw.provider, RoutingProvider)
    assert gw.provider.vendors == ["meta", "openai"]


def test_every_meta_model_has_a_price_and_a_picture_bound() -> None:
    pricing = Pricing.load()
    for model in ("muse-ember-1.1", "muse-spark-1.3", "muse-wonder-1.0"):
        assert pricing.vendor_for(model) == "meta"
        assert pricing.picture_tokens(model, 1280, 1280) == 3300


def test_the_doctor_asks_meta_about_a_meta_model() -> None:
    asked: list[str] = []

    class Models:
        def retrieve(self, model: str) -> None:
            asked.append(model)

    class Client:
        models = Models()

    text = probe_model(live(model_routes=META), meta_client=Client())  # type: ignore[arg-type]
    assert asked == ["muse-ember-1.1", "muse-spark-1.3"]
    assert text == "muse-ember-1.1: available; muse-spark-1.3: available"
