"""Pictures: they reach each provider in its own form, never the prompt, the log or a cassette, and cost is bounded.

Also the proof that a call WITHOUT pictures keeps every key it had: the literals below were taken before pictures existed.
All offline: the clients are stubs that return real SDK objects.
"""

from __future__ import annotations

import base64
import inspect
import json
from pathlib import Path
from types import SimpleNamespace

import anthropic
import httpx2
import openai
import pytest
from anthropic.resources.messages import AsyncMessages
from anthropic.types import Message
from openai.resources.responses import AsyncResponses
from openai.types.responses import Response
from pydantic import BaseModel

from mde_contracts.gateway import CallSpec
from mde_core.errors import ProviderError, ValidationFailed
from mde_core.settings import Settings
from mde_llm_gateway.budget import PICTURE_MAX_TOKENS, picture_tokens
from mde_llm_gateway.picture_input import MAX_PICTURES, MAX_SIDE_PIXELS, take_pictures
from mde_llm_gateway.pictures import MAX_PICTURE_BYTES, Picture
from mde_llm_gateway.providers import ProviderRequest
from mde_llm_gateway.providers.anthropic_messages import AnthropicMessagesProvider
from mde_llm_gateway.providers.anthropic_messages import build_create_kwargs as anthropic_kwargs
from mde_llm_gateway.providers.base import ProviderResponse
from mde_llm_gateway.providers.cassette import (
    build_cassette,
    cassette_key,
    read_cassette,
    write_cassette,
)
from mde_llm_gateway.providers.openai_responses import OpenAIResponsesProvider
from mde_llm_gateway.providers.openai_responses import build_create_kwargs as openai_kwargs
from mde_llm_gateway.providers.scripted import ScriptedProvider
from mde_llm_gateway.render import PromptRenderer
from mde_llm_gateway.testing_specs import (
    CACHEABLE_SPEC,
    EchoIn,
    build_test_gateway,
    fake_api_key,
    make_ctx,
    make_settings,
)

RAW = b"\x89PNG\r\n\x1a\n" + b"pixels" * 100
SECOND = b"\x89PNG\r\n\x1a\n" + b"others" * 100
GOOD: dict[str, object] = {"seen": "a page"}


def one(raw: bytes = RAW, width: int = 300, height: int = 600) -> Picture:
    return Picture.of(raw, "image/png", width=width, height=height)


class LookIn(BaseModel):
    note: str
    shot: Picture
    more: list[Picture] = []


class LookOut(BaseModel):
    seen: str


def handle(inp: LookIn) -> LookOut:
    return LookOut(seen=f"{inp.shot.width}x{inp.shot.height} and {len(inp.more)} more")


@pytest.fixture
def spec(tmp_path: Path) -> CallSpec[LookIn, LookOut]:
    (tmp_path / "s.jinja").write_text("Look.", encoding="utf-8")
    (tmp_path / "u.jinja").write_text(
        "{{ note }} {{ shot }} {{ more | join(' ') }}|{{ input_json }}", encoding="utf-8"
    )
    return CallSpec(
        id="T9.look",
        version=1,
        input_model=LookIn,
        output_model=LookOut,
        system_template="s.jinja",
        user_template="u.jinja",
        template_root=tmp_path,
        route="standard",
        reasoning_effort="low",
        max_output_tokens=200,
        mock_handler=f"{__name__}:handle",
        cacheable=True,
    )


class Registry:
    def __init__(self, spec: CallSpec[LookIn, LookOut]) -> None:
        self.spec = spec

    def get(self, spec_id: str, version: int | None = None) -> object:
        return self.spec


def inp(**kw: object) -> LookIn:
    base: dict[str, object] = {"note": "n", "shot": one(), "more": [one(SECOND)]}
    return LookIn.model_validate({**base, **kw})


# ------------------------------------------------------------------------------------------------ the prompt


def test_the_template_sees_stand_ins_and_never_the_bytes(spec: CallSpec[LookIn, LookOut]) -> None:
    rendered = PromptRenderer().render(spec, inp())  # type: ignore[arg-type]
    assert "[picture 1] [picture 2]" in rendered.user
    assert inp().shot.data not in rendered.user
    assert [p.sha256 for p in rendered.pictures] == [one().sha256, one(SECOND).sha256]
    data, pictures = take_pictures(inp(more=[]))
    assert data["shot"] == "[picture 1]" and len(pictures) == 1


async def test_the_mock_handler_gets_the_picture_and_the_log_only_hash_and_size(
    spec: CallSpec[LookIn, LookOut], capsys: pytest.CaptureFixture[str]
) -> None:
    gateway = build_test_gateway(registry=Registry(spec))  # type: ignore[arg-type]
    result = await gateway.run(spec, inp(), make_ctx())
    assert result.output is not None and result.output.seen == "300x600 and 1 more"
    logged = capsys.readouterr().out
    assert one().sha256 in logged and str(len(RAW)) in logged
    assert one().data not in logged


@pytest.mark.parametrize(
    "bad",
    [
        {"shot": one(width=MAX_SIDE_PIXELS + 1)},
        {"more": [one()] * MAX_PICTURES},
        {
            "more": [one(b"x" * MAX_PICTURE_BYTES)] * 4,
        },
    ],
)
async def test_too_large_is_refused_before_anything_is_sent(
    spec: CallSpec[LookIn, LookOut], bad: dict[str, object]
) -> None:
    provider = ScriptedProvider()
    gateway = build_test_gateway(provider, registry=Registry(spec))  # type: ignore[arg-type]
    with pytest.raises(ValidationFailed) as caught:
        await gateway.run(spec, inp(**bad), make_ctx())
    assert provider.calls == []
    assert one().data[:40] not in str(caught.value) + str(caught.value.details)


def test_a_picture_over_the_byte_limit_cannot_be_made() -> None:
    with pytest.raises(ValueError, match="a picture must have"):
        Picture.of(b"x" * (MAX_PICTURE_BYTES + 1), "image/png")


async def test_repair_and_the_longer_retry_keep_the_pictures(
    spec: CallSpec[LookIn, LookOut],
) -> None:
    provider = ScriptedProvider().queue("T9.look", "not json", GOOD)
    gateway = build_test_gateway(provider, registry=Registry(spec))  # type: ignore[arg-type]
    result = await gateway.run(spec, inp(), make_ctx())
    assert result.repaired
    assert [c.kind for c in provider.calls] == ["main", "repair"]
    assert all(len(c.pictures) == 2 for c in provider.calls)


async def test_a_quoted_picture_in_a_refusal_is_removed(spec: CallSpec[LookIn, LookOut]) -> None:
    echoed = base64.b64encode(b"z" * 600).decode()
    provider = ScriptedProvider().queue(
        "T9.look", ProviderError(f"bad image data:{echoed}", status=400, retryable=False)
    )
    gateway = build_test_gateway(provider, registry=Registry(spec))  # type: ignore[arg-type]
    with pytest.raises(ProviderError) as caught:
        await gateway.run(spec, inp(), make_ctx())
    assert echoed[:100] not in str(caught.value)


# ------------------------------------------------------------------------------------------------ the providers


def request(spec: CallSpec[LookIn, LookOut], pictures: tuple[Picture, ...]) -> ProviderRequest:
    return ProviderRequest(
        spec=spec,  # type: ignore[arg-type]
        input=inp(),
        model="m",
        system="s",
        user="u [picture 1]",
        effort="low",
        max_output_tokens=50,
        tools=(),
        schema=None,
        schema_name="look",
        schema_hash="h",
        timeout_s=5.0,
        pictures=pictures,
    )


def test_openai_sends_pictures_as_data_urls_in_one_user_message(
    spec: CallSpec[LookIn, LookOut],
) -> None:
    p = one()
    sent = openai_kwargs(request(spec, (p,)))
    assert sent["input"] == [
        {
            "role": "user",
            "content": [
                {"type": "input_text", "text": "[picture 1]"},
                {
                    "type": "input_image",
                    "image_url": f"data:image/png;base64,{p.data}",
                    "detail": "high",
                },
                {"type": "input_text", "text": "u [picture 1]"},
            ],
        }
    ]
    assert set(sent) <= set(inspect.signature(AsyncResponses.create).parameters)
    assert openai_kwargs(request(spec, ()))["input"] == "u [picture 1]"


def test_anthropic_sends_image_blocks_before_the_text(spec: CallSpec[LookIn, LookOut]) -> None:
    p = one()
    sent = anthropic_kwargs(request(spec, (p,)))
    assert sent["messages"] == [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "[picture 1]"},
                {
                    "type": "image",
                    "source": {"type": "base64", "media_type": "image/png", "data": p.data},
                },
                {"type": "text", "text": "u [picture 1]"},
            ],
        }
    ]
    assert set(sent) <= set(inspect.signature(AsyncMessages.create).parameters)
    assert anthropic_kwargs(request(spec, ()))["messages"] == [
        {"role": "user", "content": "u [picture 1]"}
    ]


class _Recorder:
    """A made-up transport behind the real SDK client: it keeps the request body and answers like the service."""

    def __init__(self, answer: dict[str, object]) -> None:
        self.answer, self.bodies = answer, list[dict[str, object]]()

    def __call__(self, req: httpx2.Request) -> httpx2.Response:
        self.bodies.append(json.loads(req.content))
        return httpx2.Response(200, json=self.answer)


def _live(**kw: object) -> Settings:
    return make_settings(llm_mode="live", forbid_live=False, **kw)


async def test_openai_provider_puts_the_picture_on_the_wire(
    spec: CallSpec[LookIn, LookOut],
) -> None:
    message = {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "status": "completed",
        "content": [{"type": "output_text", "text": "{}", "annotations": []}],
    }
    answer = Response.model_validate(
        {
            "id": "r",
            "object": "response",
            "created_at": 1.0,
            "model": "m",
            "status": "completed",
            "output": [message],
            "parallel_tool_calls": True,
            "tool_choice": "auto",
            "tools": [],
        }
    ).model_dump(mode="json")
    wire = _Recorder(answer)
    client = openai.AsyncOpenAI(
        api_key=fake_api_key(),
        http_client=httpx2.AsyncClient(transport=httpx2.MockTransport(wire)),
        max_retries=0,
    )
    provider = OpenAIResponsesProvider(client, settings=_live(openai_api_key=fake_api_key()))  # pyright: ignore[reportArgumentType]
    await provider.complete(request(spec, (one(),)))
    parts = wire.bodies[0]["input"][0]["content"]  # type: ignore[index]
    assert parts[1]["image_url"].endswith(one().data)


async def test_anthropic_provider_puts_the_picture_on_the_wire(
    spec: CallSpec[LookIn, LookOut],
) -> None:
    answer = Message.model_validate(
        {
            "id": "msg_1",
            "type": "message",
            "role": "assistant",
            "model": "m",
            "content": [{"type": "text", "text": "{}"}],
            "stop_reason": "end_turn",
            "stop_sequence": None,
            "usage": {"input_tokens": 1, "output_tokens": 1},
        }
    ).model_dump(mode="json")
    wire = _Recorder(answer)
    client = anthropic.AsyncAnthropic(
        api_key=fake_api_key(),
        http_client=httpx2.AsyncClient(transport=httpx2.MockTransport(wire)),
        max_retries=0,
    )
    provider = AnthropicMessagesProvider(client, settings=_live(anthropic_api_key=fake_api_key()))  # pyright: ignore[reportArgumentType]
    await provider.complete(request(spec, (one(),)))
    blocks = wire.bodies[0]["messages"][0]["content"]  # type: ignore[index]
    assert blocks[1]["source"]["data"] == one().data


# ------------------------------------------------------------------------------------------------ keys


def test_a_call_without_pictures_keeps_the_keys_it_had() -> None:
    plain = ProviderRequest(
        spec=SimpleNamespace(id="x.y", version=1),  # type: ignore[arg-type]
        input=None,  # type: ignore[arg-type]
        model="m",
        system="s",
        user="u",
        effort="low",
        max_output_tokens=1,
        tools=(),
        schema=None,
        schema_name="",
        schema_hash="h",
        timeout_s=1,
    )
    assert cassette_key(plain) == "37289868bd6f0b675b666654e2ad6c7b6ee5fb215b8442f1c7debcb6641d087d"


async def test_the_cache_key_without_pictures_is_the_old_one() -> None:
    gateway = build_test_gateway()
    await gateway.run(CACHEABLE_SPEC, EchoIn(question="hello"), make_ctx())  # type: ignore[arg-type]
    assert list(gateway._cache) == [  # pyright: ignore[reportPrivateUsage]
        "8bc4916b205be1145a834f2d6dcf5fd9638091cd58344b701a0566ba2a92589f"
    ]


def test_the_recorded_cassettes_still_have_their_keys() -> None:
    root = Path(__file__).resolve().parents[3] / "tests" / "cassettes"
    same = 0
    for path in root.rglob("*.json"):
        c = read_cassette(path)
        r = c.request
        assert not r.pictures
        again = ProviderRequest(
            spec=SimpleNamespace(id=r.spec_id, version=r.spec_version),  # type: ignore[arg-type]
            input=None,  # type: ignore[arg-type]
            model=r.model,
            system=r.system,
            user=r.user,
            effort=r.effort,  # type: ignore[arg-type]
            max_output_tokens=1,
            tools=tuple(r.tools),  # type: ignore[arg-type]
            schema=None,
            schema_name="",
            schema_hash=r.schema_hash,
            timeout_s=1,
        )
        same += bool(not r.tools and cassette_key(again) == c.key)
    # The others hold redacted text, so their key cannot be worked out from the file; it could not before either.
    assert same >= 80


async def test_two_pictures_make_two_keys_and_a_cassette_holds_hashes_only(
    spec: CallSpec[LookIn, LookOut], tmp_path: Path
) -> None:
    first, other = request(spec, (one(),)), request(spec, (one(SECOND),))
    assert cassette_key(first) != cassette_key(other)
    assert cassette_key(first) != cassette_key(request(spec, ()))
    for req, name in ((first, "with"), (request(spec, ()), "without")):
        made = build_cassette(req, ProviderResponse(text="{}", usage=None), cassette_key(req))
        path = write_cassette(tmp_path / name, made)
        text = path.read_text(encoding="utf-8")
        assert one().data[:40] not in text
        assert ('"pictures"' in text) == bool(req.pictures)
        assert read_cassette(path).request.pictures == [p.sha256 for p in req.pictures]
    gateway = build_test_gateway(registry=Registry(spec))  # type: ignore[arg-type]
    await gateway.run(spec, inp(), make_ctx())
    await gateway.run(spec, inp(shot=one(SECOND)), make_ctx())
    assert len(gateway._cache) == 2  # pyright: ignore[reportPrivateUsage]


# ------------------------------------------------------------------------------------------------ money


def test_the_token_bound_covers_both_services() -> None:
    for width, height in ((90, 180), (1179, 2556), (4000, 4000), (8000, 300)):
        ours = picture_tokens(width, height)
        claude = min(-(-width // 28) * -(-height // 28), 4_784)
        openai_high = min(-(-width // 32) * -(-height // 32), 2_500) * 1.2
        assert ours >= claude and ours >= openai_high
    assert picture_tokens(0, 0) == PICTURE_MAX_TOKENS >= 4_784


async def test_the_reservation_counts_the_pictures(spec: CallSpec[LookIn, LookOut]) -> None:
    gateway = build_test_gateway(registry=Registry(spec))  # type: ignore[arg-type]
    seen: list[int] = []
    real = gateway.guard.reserve

    def spy(scopes: object, worst: int, **kw: object) -> object:
        seen.append(worst)
        return real(scopes, worst, **kw)  # type: ignore[arg-type]

    gateway.guard.reserve = spy  # type: ignore[method-assign,assignment]
    await gateway.run(spec, inp(more=[]), make_ctx())
    await gateway.run(spec, inp(shot=one(SECOND, width=0, height=0), more=[]), make_ctx())
    assert seen[1] > seen[0]
