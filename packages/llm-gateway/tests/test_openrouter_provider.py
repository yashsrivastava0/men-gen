"""OpenRouter as a vendor: what differs from OpenAI's request, its answers and errors, prices, and the choice by config.

The real SDK talks to a stand-in transport that answers as OpenRouter's documentation shows (read 2027-01-01):
no network, no key.
"""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import httpx2
import openai
import pytest

from mde_contracts.gateway import ToolSpec, Usage
from mde_core.errors import ConfigError, UnknownModelPrice
from mde_core.settings import Settings
from mde_llm_gateway.doctor import probe_model
from mde_llm_gateway.factory import create_gateway, route_prices, route_problems
from mde_llm_gateway.ledger import MemoryLedger
from mde_llm_gateway.pricing import Pricing
from mde_llm_gateway.providers import ProviderCallError, ProviderRequest
from mde_llm_gateway.providers.openrouter_responses import (
    OPENROUTER_BASE_URL,
    OpenRouterResponsesProvider,
)
from mde_llm_gateway.providers.routing import RoutingProvider
from mde_llm_gateway.testing_specs import (
    ECHO_SPEC,
    EchoIn,
    fake_api_key,
    make_ctx,
    make_settings,
    make_test_registry,
)

LLAMA = "meta-llama/llama-4-maverick"
NEW = "some-maker/model-9"  # no row in pricing.yaml
ANSWER = {"answer": "hello there", "confidence": 0.5}
SCHEMA: dict[str, object] = {
    "type": "object",
    "properties": {"n": {"type": "integer", "minimum": 1, "description": "How many."}},
    "required": ["n"],
    "additionalProperties": False,
}


def live(**kw: object) -> Settings:
    return make_settings(llm_mode="live", forbid_live=False, **kw)


def body(text: str = json.dumps(ANSWER), **more: object) -> dict[str, object]:
    """An answer of ``POST /responses`` in OpenRouter's form: ``usage.cost`` is in USD."""
    return {
        "id": "gen-1",
        "object": "response",
        "created_at": 1,
        "model": LLAMA,
        "status": "completed",
        "output": [
            {
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "status": "completed",
                "content": [{"type": "output_text", "text": text}],
            }
        ],
        "usage": {
            "input_tokens": 1000,
            "input_tokens_details": {"cached_tokens": 400},
            "output_tokens": 200,
            "output_tokens_details": {"reasoning_tokens": 50},
            "total_tokens": 1200,
            "cost": 0.00036,
            "is_byok": False,
        },
        **more,
    }


class Host:
    """The far side: answers each request with the next of ``replies`` and keeps what was sent."""

    def __init__(self, *replies: httpx2.Response | dict[str, object]) -> None:
        self.replies, self.sent = list(replies), []

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.sent.append(json.loads(request.content))
        reply = self.replies.pop(0)
        return reply if isinstance(reply, httpx2.Response) else httpx2.Response(200, json=reply)

    @property
    def client(self) -> Any:
        http = openai.DefaultAsyncHttpxClient(transport=httpx2.MockTransport(self))
        return openai.AsyncOpenAI(
            api_key=fake_api_key(), base_url=OPENROUTER_BASE_URL, max_retries=0, http_client=http
        )


def refusal(status: int, message: str = "no", **headers: str) -> httpx2.Response:
    error = {"error": {"code": status, "message": message}}
    return httpx2.Response(
        status, json=error, headers={k.replace("_", "-"): v for k, v in headers.items()}
    )


def request(**kw: Any) -> ProviderRequest:
    given: dict[str, Any] = {
        "spec": ECHO_SPEC,
        "input": EchoIn(question="hi"),
        "model": LLAMA,
        "system": "Be brief.",
        "user": "u",
        "effort": "low",
        "max_output_tokens": 100,
        "tools": (),
        "schema": SCHEMA,
        "schema_name": "x",
        "schema_hash": "h",
        "timeout_s": 5.0,
    }
    return ProviderRequest(**{**given, **kw})


def provider(host: Host | None = None) -> OpenRouterResponsesProvider:
    return OpenRouterResponsesProvider(
        (host or Host()).client, settings=live(), price_of=lambda _: (Decimal("0.35"), Decimal(1))
    )


# ----------------------------------------------------------------------------- the request
async def test_the_request_in_the_documented_form() -> None:
    host = Host(body())
    await provider(host).complete(request(effort="high"))
    sent = host.sent[0]
    assert sent["model"] == LLAMA and sent["input"] == "u" and sent["store"] is False
    assert sent["reasoning"] == {"effort": "high"} and sent["max_output_tokens"] == 100
    limits = {"prompt": "0.35", "completion": "1", "request": "0"}
    assert sent["provider"] == {"max_price": limits}  # no dearer host may answer
    form = sent["text"]["format"]
    assert form["type"] == "json_schema" and form["strict"] is True
    assert form["schema"]["properties"]["n"] == {
        "type": "integer",
        "description": "How many. Constraints: minimum 1.",
    }
    # a host without strict output ignores ``text.format`` in silence: the instructions say it too
    assert sent["instructions"].startswith("Be brief.\n\nAnswer with ONE JSON document")
    assert '"minimum":1' in sent["instructions"]
    assert "tools" not in sent and "previous_response_id" not in sent


def test_reasoning_is_never_switched_off_and_output_has_a_minimum() -> None:
    kwargs = provider().build_kwargs(request(effort="none", max_output_tokens=4, schema=None))
    assert kwargs["reasoning"] == {"effort": "minimal"} and kwargs["max_output_tokens"] == 16
    assert kwargs["instructions"] == "Be brief." and "text" not in kwargs


async def test_no_tools_and_no_model_with_its_own_web_search() -> None:
    for bad in (request(tools=(ToolSpec(),)), request(model=LLAMA + ":online")):
        host = Host()
        with pytest.raises(ProviderCallError, match="the call was not made"):
            await provider(host).complete(bad)
        assert host.sent == []


# ----------------------------------------------------------------------------- the answer
async def test_tokens_and_the_charge_are_read_and_a_fence_is_taken_off() -> None:
    got = await provider(Host(body('```json\n{"n": 2}\n```'))).complete(request())
    assert got.text == '{"n": 2}' and got.status == "completed"
    assert got.usage == Usage(
        input_tokens=1000,
        cached_input_tokens=400,
        output_tokens=200,
        reasoning_tokens=50,
        cost_micros=360,
    )


async def test_a_cut_off_answer_and_a_failed_one() -> None:
    cut = body(status="incomplete", incomplete_details={"reason": "max_output_tokens"})
    got = await provider(Host(cut)).complete(request())
    assert (got.status, got.incomplete_reason) == ("incomplete", "max_output_tokens")
    failed = body(status="failed", error={"code": "server_error", "message": "host went away"})
    with pytest.raises(ProviderCallError, match="host went away") as err:
        await provider(Host(failed)).complete(request())
    assert err.value.retryable and err.value.usage and err.value.usage.cost_micros == 360


@pytest.mark.parametrize(
    ("reply", "status", "again", "wait"),
    [
        (refusal(401), 401, False, None),
        (refusal(402), 402, False, None),  # the account is empty
        (refusal(402, retry_after="7"), 429, True, 7.0),  # too much under way at once
        (refusal(403), 403, False, None),
        (refusal(429, retry_after="3"), 429, True, 3.0),
        (refusal(503, "No provider meets your routing requirements"), 503, True, None),
    ],
)
async def test_errors(reply: httpx2.Response, status: int, again: bool, wait: float | None) -> None:
    with pytest.raises(ProviderCallError, match="OpenRouter returned HTTP") as err:
        await provider(Host(reply)).complete(request())
    assert (err.value.status, err.value.retryable, err.value.retry_after) == (status, again, wait)


async def test_a_host_that_cannot_take_the_schema_gets_it_in_words_from_then_on() -> None:
    host = Host(refusal(400, "Invalid schema for response_format"), body(), body())
    the_provider = provider(host)
    for _ in range(2):
        await the_provider.complete(request())
    assert ["text" in sent for sent in host.sent] == [True, False, False]
    with pytest.raises(ProviderCallError, match="HTTP 400"):  # any other 400 is the caller's
        await provider(Host(refusal(400, "max_output_tokens is too large"))).complete(request())


# ----------------------------------------------------------------------------- by configuration only
def test_one_key_and_one_setting_are_enough(tmp_path: Path) -> None:
    settings = live(
        model_routes=LLAMA,
        openrouter_api_key=fake_api_key(),
        llm_budget_ledger=tmp_path / "l.jsonl",
    )
    assert route_problems(settings) == []
    gw = create_gateway(settings, make_test_registry())
    assert isinstance(gw.provider, OpenRouterResponsesProvider) and gw.guard.bills
    client: Any = gw.provider._client
    assert str(client.base_url) == "https://openrouter.ai/api/v1/" and client.max_retries == 0
    kwargs: Any = gw.provider.build_kwargs(request())
    assert kwargs["extra_body"]["provider"]["max_price"]["completion"] == "1.00"  # its price row


def test_a_missing_key_is_named_with_its_route(tmp_path: Path) -> None:
    settings = live(model_routes=LLAMA, llm_budget_ledger=tmp_path / "l.jsonl")
    assert route_problems(settings) == [f"OPENROUTER_API_KEY (route fast uses {LLAMA})"]
    with pytest.raises(ConfigError, match=r"OPENROUTER_API_KEY.*route fast uses meta-llama"):
        create_gateway(settings, make_test_registry())


def test_it_can_serve_one_route_beside_another_vendor(tmp_path: Path) -> None:
    gw = create_gateway(
        live(
            model_routes={"fast": LLAMA, "standard": "gpt-6-luna", "deep": "gpt-6-luna"},
            llm_budget_ledger=tmp_path / "l.jsonl",
        ),
        make_test_registry(),
        openai_client=object(),
        openrouter_client=object(),
    )
    assert isinstance(gw.provider, RoutingProvider)
    assert gw.provider.vendors == ["openai", "openrouter"]


async def test_the_budget_books_the_charge_when_it_is_above_the_price_list(tmp_path: Path) -> None:
    dear = body()
    dear["usage"] = {**body()["usage"], "cost": 0.00123}  # type: ignore[dict-item]
    for reply, booked in ((body(), 600 * 0.35 + 400 * 0.17 + 200), (dear, 1230)):
        ledger = MemoryLedger()
        gw = create_gateway(
            live(model_routes=LLAMA, llm_budget_ledger=tmp_path / "l.jsonl"),
            make_test_registry(),
            openrouter_client=Host(reply).client,
            ledger=ledger,
        )
        result = await gw.run(ECHO_SPEC, EchoIn(question="hi"), make_ctx())
        assert result.status == "ok" and result.usage.cost_micros == round(booked)
        assert ledger.snapshot().spent_micros == round(booked)


# ----------------------------------------------------------------------------- prices
def test_a_model_without_a_price_is_refused_with_the_lines_to_add() -> None:
    (problem, *rest) = route_problems(live(model_routes=NEW))
    assert len(rest) == 2 and problem.startswith(f"a price for {NEW} in the gateway's pricing.yaml")
    for line in (f"  {NEW}:\n", "    vendor: openrouter\n", f"OPENROUTER_PRICES={NEW}=<USD in>"):
        assert line in problem
    with pytest.raises(UnknownModelPrice, match="vendor: <one of anthropic, gemini, meta, openai>"):
        Pricing.load().price_for("gpt-99")


def test_the_lines_to_add_are_a_valid_row() -> None:
    import yaml

    from mde_llm_gateway.pricing import how_to_add

    lines = how_to_add(NEW).split("\n")
    row = "\n".join(["models:", *(x for x in lines if x.startswith("  "))]).replace("<USD>", "1.5")
    assert Pricing.from_dict(yaml.safe_load(row)).vendor_for(NEW) == "openrouter"


def test_a_price_from_the_setting_is_enough(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("OPENROUTER_PRICES", f"{NEW}=1.25/3.75, x/free:free = 0/0, {LLAMA}=0.5/2")
    settings = Settings(model_routes=NEW, openrouter_api_key=fake_api_key())  # type: ignore[arg-type]
    assert route_problems(settings) == []
    assert route_prices(settings)["deep"].output_usd_per_million == "3.75"
    pricing = Pricing.for_settings(settings)
    assert pricing.price_for(NEW).cached_input_per_m == Decimal("1.25")  # never booked too low
    assert pricing.price_for(LLAMA).output_per_m == 2
    assert pricing.worst_case_micros("x/free:free", input_tokens=9, max_output_tokens=9) == 0


@pytest.mark.parametrize(
    "text", ["a/b", "a/b=1", "a/b=x/2", "a/b=1/NaN", "a/b=-1/2", "gpt-6-luna=1/2", "a/b:online=1/2"]
)
def test_a_bad_price_setting_is_refused_at_start(text: str) -> None:
    with pytest.raises(ValueError, match="OPENROUTER_PRICES"):
        Settings(openrouter_prices=text)  # type: ignore[arg-type]


def test_the_price_list_knows_no_free_model_and_bounds_a_picture() -> None:
    pricing = Pricing.load()
    rows = [m for m in pricing.known_models() if pricing.vendor_for(m) == "openrouter"]
    assert LLAMA in rows and not [m for m in rows if m.endswith((":free", ":online"))]
    others = ("gpt-6-luna", "claude-haiku-5-5", "gemini-3.8-flash", "muse-ember-1.1")
    for size in ((40, 40), (1280, 1280), (4000, 3000)):
        assert pricing.picture_tokens(LLAMA, *size) > max(
            pricing.picture_tokens(m, *size) for m in others
        )


def test_the_doctor_asks_which_models_the_key_may_use() -> None:
    asked: list[str] = []

    def get(path: str, cast_to: object) -> object:
        asked.append(path)
        return {"data": [{"id": LLAMA}]}

    settings = live(model_routes={"fast": LLAMA, "standard": NEW, "deep": LLAMA}, openrouter_prices=f"{NEW}=1/2")  # fmt: skip
    text = probe_model(settings, openrouter_client=SimpleNamespace(get=get))  # type: ignore[arg-type]
    assert set(asked) == {"/models/user"}
    assert text == f"{LLAMA}: available; {NEW}: NOT in the list of models this key may use"
