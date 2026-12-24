"""Pictures in a call: the input, both vendors' request bodies, keys, budget, limits and what never shows."""

from __future__ import annotations

import base64
import hashlib
import struct
import zlib
from decimal import Decimal
from pathlib import Path
from typing import cast

import pytest
import structlog
from pydantic import BaseModel

from mde_contracts.gateway import CallSpec, WebSearchTool
from mde_core.errors import (
    BudgetExceeded,
    CassetteMissing,
    GatewayError,
    UnknownModelPrice,
    UntrustedWithTools,
)
from mde_llm_gateway import Picture, PictureError, Pricing, pictures
from mde_llm_gateway.http_client import HttpGatewayClient
from mde_llm_gateway.ledger import MemoryLedger
from mde_llm_gateway.providers import ProviderRequest
from mde_llm_gateway.providers.anthropic_messages import build_create_kwargs as anthropic_kwargs
from mde_llm_gateway.providers.base import ProviderResponse
from mde_llm_gateway.providers.cassette import build_cassette, cassette_key, write_cassette
from mde_llm_gateway.providers.openai_responses import build_create_kwargs as openai_kwargs
from mde_llm_gateway.providers.replay import ReplayProvider
from mde_llm_gateway.providers.scripted import ScriptedProvider
from mde_llm_gateway.registry import AnySpec
from mde_llm_gateway.render import PromptRenderer
from mde_llm_gateway.testing_specs import (
    ECHO_SPEC,
    EchoIn,
    build_test_gateway,
    make_ctx,
    make_test_registry,
)


def png(width: int = 30, height: int = 60, shade: int = 7) -> bytes:
    rows = b"".join(b"\x00" + bytes([shade, shade, shade]) * width for _ in range(height))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    head = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", head)
        + chunk(b"IDAT", zlib.compress(rows))
        + chunk(b"IEND", b"")
    )


ONE, TWO = png(shade=1), png(shade=2)


class PicIn(BaseModel):
    words: str
    picture: Picture
    more: list[Picture] = []


class PicOut(BaseModel):
    seen: str


@pytest.fixture
def spec(tmp_path: Path) -> CallSpec[PicIn, PicOut]:
    (tmp_path / "s.jinja").write_text("Describe. {{ untrusted_notice }}", encoding="utf-8")
    (tmp_path / "u.jinja").write_text("Words: {{ words }}\n{{ input_json }}", encoding="utf-8")
    return CallSpec(
        id="T9.picture",
        version=1,
        input_model=PicIn,
        output_model=PicOut,
        system_template="s.jinja",
        user_template="u.jinja",
        template_root=tmp_path,
        route="standard",
        reasoning_effort="low",
        max_output_tokens=200,
        mock_handler="mde_llm_gateway.testing_specs:echo_handle",
        untrusted_inputs=("words",),
        cacheable=True,
    )


def _input(*extra: bytes, words: str = "a page") -> PicIn:
    return PicIn(
        words=words, picture=Picture.from_bytes(ONE), more=[Picture.from_bytes(d) for d in extra]
    )


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _gateway(spec: CallSpec[PicIn, PicOut], provider: object, **kw: object):
    return build_test_gateway(provider, registry=make_test_registry(cast("AnySpec", spec)), **kw)  # type: ignore[arg-type]


def _scripted(times: int = 1, **kw: object) -> ScriptedProvider:
    provider = ScriptedProvider(**kw)  # type: ignore[arg-type]
    answers: list[dict[str, object]] = [{"seen": "yes"}] * times
    provider.queue("T9.picture", *answers)
    return provider


# ------------------------------------------------------------------------------------------------------------ the input
async def test_pictures_leave_the_input_for_the_request_and_never_reach_the_text(spec) -> None:
    provider = _scripted()
    await _gateway(spec, provider).run(spec, _input(TWO), make_ctx())
    (request,) = provider.calls
    assert [p.sha256 for p in request.pictures] == [_sha(ONE), _sha(TWO)]
    assert [(p.width, p.height) for p in request.pictures] == [(30, 60), (30, 60)]
    assert request.pictures[0].data == ONE and request.pictures[0].loader is None
    for text in (request.system, request.user, repr(request), repr(request.input)):
        assert _sha(ONE) not in text and _b64(ONE)[:40] not in text and "PNG" not in text
    assert '"picture"' not in request.user and '"more":[]' in request.user


def test_the_json_form_of_an_input_holds_the_hash_and_no_bytes() -> None:
    text = _input(TWO).model_dump_json()
    assert _sha(ONE) in text and _sha(TWO) in text and _b64(ONE)[:30] not in text
    assert PicIn.model_json_schema()["properties"]["picture"]["type"] == "string"
    assert PromptRenderer().validate_input(_spec_stub(), _input()).picture.data == ONE  # type: ignore[attr-defined]


def _spec_stub() -> CallSpec[PicIn, PicOut]:
    return CallSpec(
        id="T9.stub", version=1, input_model=PicIn, output_model=PicOut, system_template="s",
        user_template="u", template_root=Path("."), route="fast", reasoning_effort="low",
        max_output_tokens=10, mock_handler="x:y",
    )  # fmt: skip


def test_a_picture_from_a_file_is_read_only_when_needed(tmp_path: Path) -> None:
    path = tmp_path / "a.png"
    lazy = Picture.from_file(path, media_type="image/png", sha256=_sha(ONE))
    path.write_bytes(ONE)
    assert pictures.check_picture(lazy).data == ONE
    path.unlink()
    with pytest.raises(PictureError, match="could not be loaded"):
        pictures.check_picture(lazy)


async def test_no_pictures_no_change(tmp_path: Path) -> None:
    rendered = PromptRenderer().render(ECHO_SPEC, EchoIn(question="q"))
    assert rendered.pictures == ()


async def test_tools_and_pictures_do_not_go_together(spec) -> None:
    both = CallSpec(
        id="T9.tools", version=1, input_model=PicIn, output_model=None, system_template="s.jinja",
        user_template="u.jinja", template_root=spec.template_root, route="fast",
        reasoning_effort="low", max_output_tokens=100, mock_handler="x:y",
        tools=(WebSearchTool(),),
    )  # fmt: skip
    provider = ScriptedProvider()
    gateway = build_test_gateway(provider, registry=make_test_registry(cast("AnySpec", both)))
    with pytest.raises(UntrustedWithTools):
        await gateway.run(both, _input(), make_ctx())
    assert provider.calls == []


async def test_the_http_client_refuses_pictures(spec) -> None:
    client = HttpGatewayClient("http://gateway.invalid", "token")
    with pytest.raises(PictureError, match="HTTP"):
        await client.run(spec, _input(), make_ctx())
    await client.aclose()


# --------------------------------------------------------------------------------------------------- the two vendors
async def _request(spec, *extra: bytes) -> ProviderRequest:
    provider = _scripted()
    await _gateway(spec, provider).run(spec, _input(*extra), make_ctx())
    return provider.calls[0]


@pytest.mark.parametrize("extra", [(), (TWO,)], ids=["one", "two"])
async def test_openai_body_with_pictures(spec, extra: tuple[bytes, ...]) -> None:
    """https://developers.openai.com/api/docs/guides/images-vision: ``input_image`` with a data URL, ``detail``."""
    request = await _request(spec, *extra)
    body = openai_kwargs(request)
    assert body["input"] == [
        {
            "role": "user",
            "content": [
                *[
                    {
                        "type": "input_image",
                        "image_url": f"data:image/png;base64,{_b64(data)}",
                        "detail": "high",
                    }
                    for data in (ONE, *extra)
                ],
                {"type": "input_text", "text": request.user},
            ],
        }
    ]
    assert body["instructions"] == request.system


@pytest.mark.parametrize("extra", [(), (TWO,)], ids=["one", "two"])
async def test_anthropic_body_with_pictures(spec, extra: tuple[bytes, ...]) -> None:
    """https://platform.claude.com/docs/en/build-with-claude/vision: ``image`` blocks with a base64 source."""
    request = await _request(spec, *extra)
    body = anthropic_kwargs(request)
    assert body["messages"] == [
        {
            "role": "user",
            "content": [
                *[
                    {
                        "type": "image",
                        "source": {"type": "base64", "media_type": "image/png", "data": _b64(data)},
                    }
                    for data in (ONE, *extra)
                ],
                {"type": "text", "text": request.user},
            ],
        }
    ]


async def test_bodies_without_pictures_are_as_before(spec) -> None:
    request = await _request(spec)
    plain = ProviderRequest(**{**request.__dict__, "pictures": ()})
    assert openai_kwargs(plain)["input"] == request.user
    assert anthropic_kwargs(plain)["messages"] == [{"role": "user", "content": request.user}]


# ------------------------------------------------------------------------------------------------------------- keys
OLD_KEY = "bb6a142c82dd8e29373aaa3dac1ca06f8175dd7cb78336f02b338ff67021dd9c"


def _fixed(**kw: object) -> ProviderRequest:
    base: dict[str, object] = {
        "spec": ECHO_SPEC, "input": EchoIn(question="q"), "model": "gpt-6-luna", "system": "SYSTEM",
        "user": "USER", "effort": "low", "max_output_tokens": 100, "tools": (), "schema": {},
        "schema_name": "n", "schema_hash": "h", "timeout_s": 1.0,
    }  # fmt: skip
    return ProviderRequest(**{**base, **kw})  # type: ignore[arg-type]


def test_the_cassette_key_of_a_text_call_is_what_it_was_and_pictures_change_it() -> None:
    assert cassette_key(_fixed()) == OLD_KEY
    one = cassette_key(_fixed(pictures=(Picture.from_bytes(ONE),)))
    two = cassette_key(_fixed(pictures=(Picture.from_bytes(TWO),)))
    assert len({OLD_KEY, one, two}) == 3


async def test_the_cache_tells_two_pictures_apart(spec) -> None:
    provider = _scripted(2)
    gateway = _gateway(spec, provider)
    other = PicIn(words="a page", picture=Picture.from_bytes(TWO))
    for inp in (_input(), _input(), other):
        await gateway.run(spec, inp, make_ctx())
    assert len(provider.calls) == 2


async def test_replay_serves_a_picture_call_and_the_cassette_has_no_bytes(spec, tmp_path) -> None:
    request = await _request(spec)
    cassette = build_cassette(
        request, ProviderResponse(text='{"seen": "again"}', usage=None), cassette_key(request)
    )
    path = write_cassette(tmp_path / "c", cassette)
    assert _b64(ONE)[:30] not in path.read_text(encoding="utf-8")
    gateway = _gateway(spec, ReplayProvider(tmp_path / "c"))
    result = await gateway.run(spec, _input(), make_ctx())
    assert result.output == PicOut(seen="again")
    with pytest.raises(CassetteMissing):
        await gateway.run(spec, _input(TWO), make_ctx())


# ----------------------------------------------------------------------------------------------------------- budget
def test_token_bounds_per_vendor() -> None:
    pricing = Pricing.load()
    # ceil(1000/32)**2 = 1024 patches, times 2.5, plus 100
    assert pricing.picture_tokens("gpt-6-luna", 1000, 1000) == 2660
    # ceil(1000/28)**2 = 1296 visual tokens (the documented figure), plus 100
    assert pricing.picture_tokens("claude-haiku-5-5", 1000, 1000) == 1396
    assert (
        pricing.picture_tokens("claude-haiku-5-5", 8000, 8000) == 4884
    )  # the largest tier's limit
    bare = Pricing.from_dict({"models": {"m": {"vendor": "new", "input_usd_per_million": "1",
        "cached_input_usd_per_million": "1", "output_usd_per_million": "1"}}})  # fmt: skip
    with pytest.raises(UnknownModelPrice, match="pictures"):
        bare.picture_tokens("m", 10, 10)


async def test_the_reservation_counts_the_picture_and_can_refuse_it(spec) -> None:
    big = PicIn(words="w", picture=Picture.from_bytes(png(4000, 4000)))
    worst: list[int] = []
    for inp in (_input(), big):
        ledger = MemoryLedger()
        gateway = _gateway(spec, _scripted(), ledger=ledger)
        await gateway.run(spec, inp, make_ctx())
        worst += [e.worst_case_micros or 0 for e in ledger.events() if e.event == "reserve"]
    pricing = Pricing.load()
    extra = pricing.picture_tokens("gpt-6-luna", 4000, 4000) - pricing.picture_tokens(
        "gpt-6-luna", 30, 60
    )
    assert worst[1] - worst[0] >= int(Decimal(extra) * Decimal("0.1"))
    provider = _scripted(billable=True, mode="live")
    small = _gateway(spec, provider, ledger=MemoryLedger(), cap_usd="0.0006")
    await small.run(spec, _input(), make_ctx(scope="adhoc:x"))
    refusing = _gateway(
        spec, _scripted(billable=True, mode="live"), ledger=MemoryLedger(), cap_usd="0.0006"
    )
    with pytest.raises(BudgetExceeded):
        await refusing.run(spec, big, make_ctx(scope="adhoc:x"))


# ----------------------------------------------------------------------------------------------------------- limits
def _jpeg(width: int, height: int) -> bytes:
    app = b"\xff\xe0" + struct.pack(">H", 4) + b"ab"
    frame = b"\xff\xc0" + struct.pack(">HBHH", 11, 8, height, width) + b"\x01\x11\x00"
    return b"\xff\xd8" + app + frame + b"\xff\xd9"


def _gif(frames: int) -> bytes:
    frame = b"\x2c" + struct.pack("<HHHHB", 0, 0, 4, 5, 0) + b"\x02\x01\x00\x00"
    loop = b"\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00"
    return b"GIF89a" + struct.pack("<HHBBB", 4, 5, 0, 0, 0) + loop + frame * frames + b"\x3b"


def _webp(kind: bytes, body: bytes) -> bytes:
    chunk = kind + struct.pack("<I", len(body)) + body
    return b"RIFF" + struct.pack("<I", 4 + len(chunk)) + b"WEBP" + chunk


WEBPS = (
    _webp(b"VP8 ", b"\x00\x00\x00\x9d\x01\x2a" + struct.pack("<HH", 4, 5) + bytes(4)),
    _webp(b"VP8L", b"\x2f" + (3 | (4 << 14)).to_bytes(4, "little") + bytes(4)),
    _webp(b"VP8X", bytes(4) + (3).to_bytes(3, "little") + (4).to_bytes(3, "little")),
)


@pytest.mark.parametrize(
    ("data", "kind"),
    [(png(4, 5), "image/png"), (_jpeg(4, 5), "image/jpeg"), (_gif(1), "image/gif")]
    + [(d, "image/webp") for d in WEBPS],
)
def test_the_four_formats_are_read(data: bytes, kind: str) -> None:
    checked = pictures.check_picture(Picture.from_bytes(data))
    assert (checked.media_type, checked.width, checked.height) == (kind, 4, 5)


def _claimed(data: bytes, kind: str = "image/png", sha: str = "") -> Picture:
    return Picture(kind, sha or _sha(data), data=data)


@pytest.mark.parametrize(
    ("picture", "why"),
    [
        (_claimed(b"BM123456", "image/bmp"), "unsupported"),
        (_claimed(b""), "without bytes"),
        (_claimed(b"not a picture at all"), "are not image/png"),
        (_claimed(ONE, "image/jpeg"), "are not image/jpeg"),
        (_claimed(ONE, sha=_sha(TWO)), "hash"),
        (_claimed(png(9000, 1)), "pixels a side"),
        (_claimed(b"\x89PNG\r\n\x1a\n" + bytes(30)), "size of a picture"),
        (_claimed(ONE + bytes(pictures.MAX_BYTES)), "above the limit"),
        (_claimed(_gif(2), "image/gif"), "animated"),
    ],
)
def test_what_is_not_sent(picture: Picture, why: str) -> None:
    with pytest.raises(PictureError, match=why):
        pictures.check_picture(picture)
    assert issubclass(PictureError, GatewayError)  # so an engine falls back


async def test_a_bad_picture_stops_the_call_before_anything_is_reserved(spec) -> None:
    provider, ledger = ScriptedProvider(), MemoryLedger()
    gateway = _gateway(spec, provider, ledger=ledger)
    with pytest.raises(PictureError):
        await gateway.run(spec, PicIn(words="w", picture=_claimed(b"nonsense")), make_ctx())
    with pytest.raises(PictureError, match="at most"):
        await gateway.run(spec, _input(*[TWO] * pictures.MAX_PICTURES), make_ctx())
    assert provider.calls == [] and ledger.events() == []


# ------------------------------------------------------------------------------------------------------------- logs
async def test_no_bytes_in_logs_or_errors(spec) -> None:
    with structlog.testing.capture_logs() as logs:
        await _gateway(spec, _scripted()).run(spec, _input(), make_ctx())
    assert logs and _b64(ONE)[:30] not in repr(logs)
    echoed = f"bad request: data:image/png;base64,{'QUJD' * 100}"
    assert pictures.hide_data(echoed) == "bad request: data:image/png;base64,[data]"
