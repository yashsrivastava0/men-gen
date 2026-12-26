"""MetaResponsesProvider: Meta's Muse models through Meta Model API (the fourth vendor behind the gateway).

Meta's API speaks the Responses shape, so this is :class:`OpenAIResponsesProvider` with a different base URL
and key. Read 2026-12-26 on https://dev.meta.ai/docs (``protocols/responses``, ``reasoning``,
``structured-output``, ``search-grounding``). Not yet tried against the live service.

Where Meta differs:

* reasoning cannot be switched off (``effort: "none"`` is a 400), so ``none`` is sent as ``minimal``;
* ``max_output_tokens`` must be at least 16.
"""

from __future__ import annotations

from mde_llm_gateway.providers.base import ProviderRequest
from mde_llm_gateway.providers.openai_responses import (
    OpenAIResponsesProvider,
    build_create_kwargs,
)

META_BASE_URL = "https://api.meta.ai/v1"
MIN_OUTPUT_TOKENS = 16


class MetaResponsesProvider(OpenAIResponsesProvider):
    name = "meta-responses"
    vendor_label = "Meta"

    def build_kwargs(self, request: ProviderRequest) -> dict[str, object]:
        kwargs = build_create_kwargs(
            request, store=self._store, include_sources=self._include_sources
        )
        if request.effort == "none":
            kwargs["reasoning"] = {"effort": "minimal"}
        kwargs["max_output_tokens"] = max(request.max_output_tokens, MIN_OUTPUT_TOKENS)
        return kwargs
