"""GeminiInteractionsProvider: Google's Gemini models through the Interactions API (the third vendor behind the gateway).

Same job and same shape as the two other providers: one call here is one ``POST /v1beta/interactions``; the gateway owns
retries, repair and budget. Plain ``httpx`` with an INJECTED client, no SDK: the API is one JSON request and one JSON answer.
Everything that is specific to this vendor lives in this file and nowhere else (rule 14).

Read on 2026-12-24: the API reference (``ai.google.dev/api/interactions-api``), "Structured outputs", "API errors",
"Troubleshooting". Google recommends this API for new projects; ``generateContent`` is the older one.

Request::

    {model, input: [{type: "text"|"image", ...}], system_instruction, store: false,
     generation_config: {thinking_level, max_output_tokens},
     response_format: {type: "text", mime_type: "application/json", schema}}

* ``store: false`` is always sent: by default Google keeps every request and answer.
* No ``temperature``: Google advises against changing it on these models.
* The schema dialect ignores a few keywords (string lengths, unique items) and takes ``anyOf`` with ``null``. A schema with
  many bounds can be refused as too complex, so the bounds of numbers and lists are not sent. The gateway checks every
  answer against its own model anyway.
* Thinking is billed as output and counts against ``max_output_tokens``, but is reported apart
  (``total_thought_tokens``), so the gateway's ``output_tokens`` is the sum of both.
* ``status: "incomplete"`` is a stop at the token limit. A blocked answer comes as an error with one of the codes in
  ``_BLOCKED``: that is a refusal, not a failure of the service.
"""

from __future__ import annotations

import base64
import json
import re
from collections.abc import Mapping
from typing import Protocol, cast

import httpx

from mde_contracts.gateway import CallMode, Usage
from mde_core.logging import register_secrets
from mde_core.redact import redact_text
from mde_core.settings import Settings
from mde_llm_gateway.gating import require_live
from mde_llm_gateway.pictures import hide_data
from mde_llm_gateway.providers.base import ProviderCallError, ProviderRequest, ProviderResponse

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
API_REVISION = "2026-05-20"
_MAX_RETRY_AFTER = 300.0  # a longer wait is a limit for the day: the caller must know at once
# The gateway's scale has a "none"; every model in use thinks at least a little.
_EFFORT = {"none": "low", "low": "low", "medium": "medium", "high": "high"}
_BOUNDS = frozenset(
    {"minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minItems", "maxItems"}
)
_WAIT = re.compile(
    r"retry(?:Delay|_delay| in| after)?\W{0,6}(?=\d)(?:(\d+) ?h)? ?(?:(\d+) ?m)? ?(?:(\d+(?:\.\d+)?) ?s)?(?!\w)",
    re.IGNORECASE,
)
_BLOCKED = frozenset(
    {
        "safety",
        "recitation",
        "language",
        "prohibited_content",
        "spii",
        "blocklist",
        "content_blocked",
    }
)
_DAILY = "quota_exceeded"  # a daily limit: waiting a few seconds does not help


class HttpClientLike(Protocol):
    """The slice of ``httpx.AsyncClient`` this provider uses."""

    async def post(
        self,
        url: str,
        *,
        json: object,
        headers: Mapping[str, str],
        timeout: float,  # noqa: ASYNC109 - the parameter is httpx's own
    ) -> httpx.Response: ...


def build_body(req: ProviderRequest) -> dict[str, object]:
    """The JSON body of one call (pure; unit-tested)."""
    parts: list[dict[str, object]] = [
        {
            "type": "image",
            "data": base64.b64encode(p.load()).decode("ascii"),
            "mime_type": p.media_type,
        }
        for p in req.pictures
    ]
    parts.append({"type": "text", "text": req.user})
    body: dict[str, object] = {
        "model": req.model,
        "input": parts,
        "store": False,
        "generation_config": {
            "thinking_level": _EFFORT[req.effort],
            "max_output_tokens": req.max_output_tokens,
        },
    }
    if req.system:
        body["system_instruction"] = req.system
    if req.schema is not None:
        body["response_format"] = {
            "type": "text",
            "mime_type": "application/json",
            "schema": _without_bounds(req.schema),
        }
    return body


def _without_bounds(schema: object, *, names: bool = False) -> object:
    """``names``: the keys of this level are names of fields, not keywords."""
    if isinstance(schema, list):
        return [_without_bounds(x) for x in cast("list[object]", schema)]
    if not isinstance(schema, dict):
        return schema
    return {
        key: _without_bounds(value, names=not names and key in ("properties", "$defs"))
        for key, value in cast("dict[str, object]", schema).items()
        if names or key not in _BOUNDS
    }


def _obj(value: object) -> dict[str, object]:
    return cast("dict[str, object]", value) if isinstance(value, dict) else {}


def _rows(value: object) -> list[dict[str, object]]:
    return [_obj(v) for v in cast("list[object]", value)] if isinstance(value, list) else []


def _int(value: object) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) else 0


def usage_from_body(body: Mapping[str, object]) -> Usage | None:
    """Token usage in the gateway's shape: thinking is part of the output, cached tokens are part of the input."""
    raw = _obj(body.get("usage"))
    if not raw:
        return None
    thought = _int(raw.get("total_thought_tokens"))
    return Usage(
        input_tokens=_int(raw.get("total_input_tokens")),
        cached_input_tokens=_int(raw.get("total_cached_tokens")),
        output_tokens=_int(raw.get("total_output_tokens")) + thought,
        reasoning_tokens=thought,
        tool_calls=0,
    )


def _answer(body: Mapping[str, object]) -> str:
    return "".join(
        str(part.get("text", ""))
        for step in _rows(body.get("steps"))
        if step.get("type") == "model_output"
        for part in _rows(step.get("content"))
        if part.get("type") == "text"
    )


def parse_body(body: Mapping[str, object]) -> ProviderResponse:
    """The answer of a call that came back with HTTP 200."""
    usage = usage_from_body(body)
    status = body.get("status")
    response_id = str(body.get("id") or "") or None
    error = _obj(body.get("error"))
    if error.get("code") in _BLOCKED:
        return ProviderResponse(
            text=_answer(body),
            usage=usage,
            refusal=f"the model declined to answer ({error['code']})",
            response_id=response_id,
        )
    if status == "incomplete":
        return ProviderResponse(
            text=_answer(body),
            usage=usage,
            status="incomplete",
            incomplete_reason="max_output_tokens",
            response_id=response_id,
        )
    if status != "completed":
        raise ProviderCallError(
            f"the call ended with status {status!r}, which this provider does not serve",
            retryable=False,
            usage=usage,
            maybe_billed=usage is None,
            details={"response_id": response_id, "code": error.get("code")},
        )
    return ProviderResponse(text=_answer(body), usage=usage, response_id=response_id)


def _retry_after(headers: Mapping[str, str], body: str = "") -> float | None:
    """How long to wait, in seconds: from the header, else from the words of the error ("Please retry in 1h8m5s",
    "retryDelay": "34s")."""
    try:
        return max(float(headers.get("retry-after", "")), 0.0)
    except ValueError:
        pass
    if found := _WAIT.search(body):
        hours, minutes, seconds = (float(x or 0) for x in found.groups())
        return hours * 3600 + minutes * 60 + seconds
    return None


def map_http_error(response: httpx.Response) -> ProviderCallError | ProviderResponse:
    """An HTTP error as the gateway's error; a blocked prompt or answer as a refusal."""
    try:
        error = _obj(_obj(response.json()).get("error"))
    except json.JSONDecodeError:
        error = {}
    code = str(error.get("code") or "")
    status = response.status_code
    if code in _BLOCKED:
        return ProviderResponse(
            text="", usage=None, refusal=f"the model declined to answer ({code})"
        )
    wait = _retry_after(response.headers, response.text)
    soon = wait is None or wait <= _MAX_RETRY_AFTER
    retryable = (status in (408, 429) or status >= 500) and code != _DAILY and soon
    # a service may quote the request in its refusal: a picture's bytes never go into a log or an error
    message = redact_text(hide_data(str(error.get("message") or "")))[0]
    return ProviderCallError(
        f"Gemini returned HTTP {status} {code}: {message}"[:600],
        status=status,
        retryable=retryable,
        retry_after=wait if retryable else None,
        details={"code": code},
    )


class GeminiInteractionsProvider:
    name = "gemini-interactions"
    billable = True

    def __init__(self, client: HttpClientLike, *, api_key: str, settings: Settings) -> None:
        require_live(settings)  # LLM_MODE=live, never under MDE_FORBID_LIVE
        self.mode: CallMode = "live"
        self._client = client
        self._headers = {"x-goog-api-key": api_key, "Api-Revision": API_REVISION}
        register_secrets([*settings.secret_values(), api_key])

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        if request.tools:
            raise ProviderCallError(
                "this provider does not serve specs with tools yet; route this spec to a model "
                "whose provider does (the call was not made)",
                retryable=False,
            )
        try:
            response = await self._client.post(
                URL, json=build_body(request), headers=self._headers, timeout=request.timeout_s
            )
        except httpx.TimeoutException as exc:
            raise ProviderCallError(
                f"request timed out: {type(exc).__name__}", retryable=True, maybe_billed=True
            ) from None
        except httpx.HTTPError as exc:
            raise ProviderCallError(
                f"connection error: {type(exc).__name__}", retryable=True, maybe_billed=True
            ) from None
        if response.status_code != 200:
            problem = map_http_error(response)
            if isinstance(problem, ProviderResponse):
                return problem
            raise problem
        try:
            body = _obj(response.json())
        except json.JSONDecodeError:
            raise ProviderCallError(
                "the answer is not JSON", retryable=False, maybe_billed=True
            ) from None
        return parse_body(body)
