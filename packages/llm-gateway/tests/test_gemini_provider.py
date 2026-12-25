"""The Gemini provider against a made-up transport: request shape, usage, refusals, limits, errors. No network."""

import base64
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import httpx
import pytest
from pydantic import BaseModel, SecretStr

from mde_contracts.gateway import CallSpec
from mde_core.errors import LiveCallForbidden
from mde_core.settings import Settings
from mde_llm_gateway.factory import route_problems
from mde_llm_gateway.pictures import Picture
from mde_llm_gateway.pricing import Pricing
from mde_llm_gateway.providers.base import ProviderCallError, ProviderRequest
from mde_llm_gateway.providers.gemini_interactions import URL, GeminiInteractionsProvider

KEY = "not-a-real-key-for-tests"
LIVE = Settings(llm_mode="live", forbid_live=False, gemini_api_key=SecretStr(KEY))
USAGE = {
    "total_input_tokens": 100,
    "total_cached_tokens": 40,
    "total_output_tokens": 20,
    "total_thought_tokens": 30,
}


class In(BaseModel):
    text: str = "hello"


def request(**changes: Any) -> ProviderRequest:
    spec: Any = CallSpec(
        id="t.call",
        version=1,
        input_model=In,
        output_model=In,
        system_template="s",
        user_template="u",
        template_root=Path("."),
        route="fast",
        reasoning_effort="low",
        max_output_tokens=500,
        mock_handler="x:y",
    )
    fields: dict[str, Any] = {
        "spec": spec,
        "input": In(),
        "model": "some-model",
        "system": "be exact",
        "user": "hello",
        "effort": "low",
        "max_output_tokens": 500,
        "tools": (),
        "schema": {"type": "object", "properties": {}},
        "schema_name": "t",
        "schema_hash": "h",
        "timeout_s": 5.0,
    }
    return ProviderRequest(**{**fields, **changes})


def answer(status: str = "completed", **more: Any) -> dict[str, Any]:
    text = {"type": "model_output", "content": [{"type": "text", "text": '{"text": "x"}'}]}
    steps = [{"type": "thought", "content": [{"type": "text", "text": "hm"}]}, text]
    return {"id": "i1", "status": status, "steps": steps, "usage": USAGE, **more}


def provider(handler: Callable[[httpx.Request], httpx.Response]) -> GeminiInteractionsProvider:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return GeminiInteractionsProvider(client, api_key=KEY, settings=LIVE)


async def test_the_request_and_the_answer() -> None:
    seen: list[httpx.Request] = []

    def handler(r: httpx.Request) -> httpx.Response:
        seen.append(r)
        return httpx.Response(200, json=answer())

    picture = Picture("image/png", "0" * 64, 1, 1, data=b"\x89PNG....")
    out = await provider(handler).complete(request(pictures=(picture,)))
    body = json.loads(seen[0].content)
    assert str(seen[0].url) == URL and seen[0].headers["x-goog-api-key"] == KEY
    assert body["store"] is False, "the vendor must not keep requests"
    assert body["generation_config"] == {"thinking_level": "low", "max_output_tokens": 500}
    assert body["response_format"]["schema"] == {"type": "object", "properties": {}}
    assert body["input"][0] == {
        "type": "image",
        "data": base64.b64encode(picture.load()).decode("ascii"),
        "mime_type": "image/png",
    }
    assert body["input"][1] == {"type": "text", "text": "hello"}
    assert out.text == '{"text": "x"}', "thoughts are not part of the answer"
    assert out.usage is not None
    assert (out.usage.input_tokens, out.usage.cached_input_tokens) == (100, 40)
    assert (out.usage.output_tokens, out.usage.reasoning_tokens) == (50, 30)


async def test_free_text_sends_no_schema() -> None:
    def handler(r: httpx.Request) -> httpx.Response:
        assert "response_format" not in json.loads(r.content)
        return httpx.Response(200, json=answer())

    assert (await provider(handler).complete(request(schema=None))).status == "completed"


async def test_a_stop_at_the_token_limit_is_incomplete() -> None:
    out = await provider(lambda r: httpx.Response(200, json=answer("incomplete"))).complete(
        request()
    )
    assert (out.status, out.incomplete_reason) == ("incomplete", "max_output_tokens")


@pytest.mark.parametrize("http", [200, 400])
async def test_a_blocked_answer_is_a_refusal(http: int) -> None:
    body = answer("failed", error={"code": "safety", "message": "no"})
    out = await provider(lambda r: httpx.Response(http, json=body)).complete(request())
    assert out.refusal is not None and "safety" in out.refusal


@pytest.mark.parametrize(
    ("status", "code", "retryable"),
    [
        (400, "invalid_request", False),
        (401, "authentication", False),
        (402, "payment_required", False),
        (429, "rate_limit_exceeded", True),
        (429, "quota_exceeded", False),
        (503, "service_unavailable", True),
    ],
)
async def test_errors(status: int, code: str, retryable: bool) -> None:
    body = {"error": {"code": code, "message": "why"}}
    with pytest.raises(ProviderCallError) as caught:
        await provider(
            lambda r: httpx.Response(status, json=body, headers={"Retry-After": "7"})
        ).complete(request())
    assert (caught.value.status, caught.value.retryable) == (status, retryable)
    assert caught.value.retry_after == (7.0 if retryable else None)
    assert KEY not in str(caught.value)


async def test_a_timeout_may_have_been_billed() -> None:
    def handler(r: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    with pytest.raises(ProviderCallError) as caught:
        await provider(handler).complete(request())
    assert caught.value.retryable and caught.value.maybe_billed


async def test_an_answer_that_is_not_finished_is_an_error_with_its_cost() -> None:
    with pytest.raises(ProviderCallError) as caught:
        await provider(lambda r: httpx.Response(200, json=answer("requires_action"))).complete(
            request()
        )
    assert caught.value.usage is not None and caught.value.usage.input_tokens == 100


def test_it_needs_live_mode() -> None:
    with pytest.raises(LiveCallForbidden):
        GeminiInteractionsProvider(httpx.AsyncClient(), api_key=KEY, settings=Settings())


def test_a_route_to_it_names_its_key_when_it_is_missing() -> None:
    settings = Settings(
        model_routes=dict.fromkeys(("fast", "standard", "deep"), "gemini-3.8-flash")
    )
    assert route_problems(settings)[0].startswith("GEMINI_API_KEY")
    ready = settings.model_copy(update={"gemini_api_key": SecretStr(KEY)})
    assert route_problems(ready) == []


async def test_the_bounds_of_numbers_and_lists_are_not_sent() -> None:
    """A schema with many bounds can be refused as too complex. A field that is called like a bound stays."""
    sent: list[dict[str, Any]] = []

    def handler(r: httpx.Request) -> httpx.Response:
        sent.append(json.loads(r.content))
        return httpx.Response(200, json=answer())

    number = {"type": "integer", "minimum": 0, "maximum": 100, "description": "How far."}
    schema = {
        "type": "object",
        "properties": {"minimum": number, "rows": {"$ref": "#/$defs/maxItems"}},
        "required": ["minimum", "rows"],
        "$defs": {"maxItems": {"type": "array", "items": number, "maxItems": 5}},
    }
    await provider(handler).complete(request(schema=schema))
    plain = {"type": "integer", "description": "How far."}
    assert sent[0]["response_format"]["schema"] == {
        "type": "object",
        "properties": {"minimum": plain, "rows": {"$ref": "#/$defs/maxItems"}},
        "required": ["minimum", "rows"],
        "$defs": {"maxItems": {"type": "array", "items": plain}},
    }
    assert schema["properties"]["minimum"] is number and "minimum" in number, "ours is unchanged"


@pytest.mark.parametrize(
    ("error", "wait"),
    [
        ({"message": "Too many requests. Please retry in 34.5s."}, 34.5),
        ({"message": "slow down", "details": [{"retryDelay": "21s"}]}, 21.0),
        ({"message": "Please retry in 1m30s."}, 90.0),
        ({"message": "Too many requests, 15 per minute."}, None),
    ],
)
async def test_the_wait_can_stand_in_the_words_of_the_error(
    error: dict[str, Any], wait: float | None
) -> None:
    body = {"error": {"code": "rate_limit_exceeded", **error}}
    with pytest.raises(ProviderCallError) as caught:
        await provider(lambda r: httpx.Response(429, json=body)).complete(request())
    assert caught.value.retry_after == wait


@pytest.mark.parametrize(
    ("words", "header"),
    [
        ("limit: 500 requests per day. Please retry in 1h8m5s or upgrade.", ""),
        ("Please retry in 9000s.", ""),
        ("slow down", "4085"),
    ],
)
async def test_a_limit_for_the_day_is_said_at_once(words: str, header: str) -> None:
    """Seen in the first live call: waiting five minutes for a limit that lasts an hour helps nobody."""
    body = {"error": {"code": "too_many_requests", "message": words}}
    headers = {"Retry-After": header} if header else {}
    with pytest.raises(ProviderCallError) as caught:
        await provider(lambda r: httpx.Response(429, json=body, headers=headers)).complete(
            request()
        )
    assert (caught.value.status, caught.value.retryable) == (429, False)


def test_every_picture_has_the_same_bound() -> None:
    """Gemini bills a picture by its resolution level, not by its size; the reservation takes the highest level."""
    pricing = Pricing.load()
    small = pricing.picture_tokens("gemini-3.8-flash", 30, 60)
    assert small == pricing.picture_tokens("gemini-3.5-flash-lite", 8000, 8000) >= 2240
