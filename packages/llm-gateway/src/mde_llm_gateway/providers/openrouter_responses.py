"""OpenRouterResponsesProvider: several hundred models of every maker, with one key.

OpenRouter speaks the Responses shape, so this is :class:`OpenAIResponsesProvider` with another base URL and
key. Read 2027-01-01 on https://openrouter.ai/docs (the Responses, provider selection, structured outputs,
reasoning, limits and errors pages). Not yet tried against the live service.

Where OpenRouter differs:

* one model can be sold by several hosts at different prices. ``provider.max_price`` carries the price of the
  gateway's price list, so no dearer host may answer: the budget is booked with that price;
* it reports what it charged (``usage.cost``); the budget books the higher of that and the price list;
* a host without strict output ignores ``text.format`` in silence. So the schema also stands in the
  instructions, its bounds are words (the makers' strict modes differ), and a markdown fence is taken off;
* not every model can switch reasoning off, so ``none`` is sent as ``minimal`` (an unknown level is mapped to
  the nearest one, and a model that does not reason ignores it);
* HTTP 402 with a ``Retry-After`` is a limit of calls under way, not an empty account;
* the model name suffix ``:online`` adds a web search to every call: refused, like a spec with tools (rule 5).
"""

from __future__ import annotations

import dataclasses
import re
from collections.abc import Callable
from decimal import Decimal

import openai

from mde_core.settings import Settings
from mde_llm_gateway.providers.base import ProviderCallError, ProviderRequest, ProviderResponse
from mde_llm_gateway.providers.openai_responses import (
    OpenAIClientLike,
    OpenAIResponsesProvider,
    map_error,
    retry_after_seconds,
)
from mde_llm_gateway.providers.schema_text import relaxed, unfence_json, with_schema

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
MIN_OUTPUT_TOKENS = 16  # some hosts refuse less
_SCHEMA_REFUSED = re.compile(r"schema|grammar|response_format|text\.format", re.IGNORECASE)


class OpenRouterResponsesProvider(OpenAIResponsesProvider):
    name = "openrouter-responses"
    vendor_label = "OpenRouter"

    def __init__(
        self,
        client: OpenAIClientLike,
        *,
        settings: Settings,
        price_of: Callable[[str], tuple[Decimal, Decimal]],
    ) -> None:
        super().__init__(client, settings=settings)
        self._price_of = price_of  # model -> USD per million tokens (in, out)
        self._unconstrained: set[tuple[str, str]] = set()  # (model, schema hash) a host refused

    def build_kwargs(self, request: ProviderRequest) -> dict[str, object]:
        schema = request.schema
        if schema is not None:
            request = dataclasses.replace(
                request, system=with_schema(request.system, schema), schema=relaxed(schema)
            )
        kwargs = super().build_kwargs(request)
        if (request.model, request.schema_hash) in self._unconstrained:
            kwargs.pop("text", None)
        if request.effort == "none":
            kwargs["reasoning"] = {"effort": "minimal"}
        kwargs["max_output_tokens"] = max(request.max_output_tokens, MIN_OUTPUT_TOKENS)
        read, written = self._price_of(request.model)
        limits = {"prompt": str(read), "completion": str(written), "request": "0"}
        kwargs["extra_body"] = {"provider": {"max_price": limits}}
        return kwargs

    def map_error(self, exc: Exception) -> ProviderCallError:
        if isinstance(exc, openai.APIStatusError) and exc.status_code == 402:
            wait = retry_after_seconds(exc.response.headers)
            if wait is not None:
                text = str(map_error(exc, self.vendor_label))
                return ProviderCallError(text, status=429, retryable=True, retry_after=wait)
        return super().map_error(exc)

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        if request.tools or request.model.endswith(":online"):
            raise ProviderCallError(
                "this provider serves no spec with tools and no model with its own web search; route this "
                "spec to another model (the call was not made)",
                retryable=False,
            )
        try:
            answer = await super().complete(request)
        except ProviderCallError as exc:
            key = (request.model, request.schema_hash)
            refused = exc.status == 400 and _SCHEMA_REFUSED.search(str(exc))
            if request.schema is None or key in self._unconstrained or not refused:
                raise
            # The host cannot use this schema (not billed): from now on it stands in the instructions alone.
            self._unconstrained.add(key)
            answer = await super().complete(request)
        if request.schema is None:
            return answer
        return dataclasses.replace(answer, text=unfence_json(answer.text))
