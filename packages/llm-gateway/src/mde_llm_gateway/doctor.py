"""``agent_models``: which model each agent would use (no network, no key value), and ``probe_model``: the cheap
availability check used by ``scripts/doctor.py --live``.

The probe asks each vendor for the metadata of every model the routes use (``models.retrieve``: no tokens, no
cost) and needs live mode to be enabled (``LLM_MODE=live``). The vendor of a model comes from the price
list, like everywhere else (rule 14). The result string never contains a key.

A model that is "available" here can still be refused by a real call (a spent balance answers real
calls, not metadata requests), so this is a reachability and permission check only.
"""

from __future__ import annotations

from typing import cast

import anthropic
import openai

from mde_core.errors import ConfigError, UnknownModelPrice
from mde_core.redact import redact_text
from mde_core.settings import AGENTS, ROUTES, Settings
from mde_llm_gateway.gating import VENDOR_KEYS, require_api_key, require_live
from mde_llm_gateway.pricing import Pricing, how_to_add
from mde_llm_gateway.providers.meta_responses import META_BASE_URL
from mde_llm_gateway.providers.openrouter_responses import OPENROUTER_BASE_URL


def agent_models(settings: Settings) -> list[str]:
    """``"spec: fast, deep -> claude-haiku-5-5 (anthropic, ANTHROPIC_API_KEY present, from SPEC_MODEL_ROUTES)"``."""
    pricing = Pricing.for_settings(settings)
    lines: list[str] = []
    for agent in AGENTS:
        own = settings.for_agent(agent)
        routes: dict[tuple[str, str], list[str]] = {}
        for route in ROUTES:
            key = (own.model_for_route(route), own.routes_setting(route))
            routes.setdefault(key, []).append(route)
        for (model, setting), names in routes.items():
            try:
                vendor = pricing.vendor_for(model)
                field, key_name = VENDOR_KEYS[vendor]
                there = "present" if own.has_key(field) else "ABSENT"
                what = f"({vendor}, {key_name} {there}, from {setting})"
            except UnknownModelPrice:  # not a stop here: the doctor shows every problem at once
                what = f"(from {setting}): NO PRICE, so every call is refused. {how_to_add(model)}"
            lines.append(f"{agent}: {', '.join(names)} -> {model} {what}".rstrip())
    return lines


def probe_model(
    settings: Settings,
    *,
    client: openai.OpenAI | None = None,
    anthropic_client: anthropic.Anthropic | None = None,
    meta_client: openai.OpenAI | None = None,
    openrouter_client: openai.OpenAI | None = None,
) -> str:
    """``"<model>: available"`` (or a one-line reason it is not) for each distinct model of the agents."""
    require_live(settings)
    pricing = Pricing.for_settings(settings)
    lines: list[str] = []
    models = [settings.for_agent(a).model_for_route(route) for a in AGENTS for route in ROUTES]
    for model in dict.fromkeys(models):
        try:
            vendor = pricing.vendor_for(model)
        except UnknownModelPrice:
            lines.append(f"{model}: no price on file (every call to it would be refused)")
            continue
        if vendor == "anthropic":
            lines.append(_probe_anthropic(settings, model, anthropic_client))
        elif vendor == "openai":
            lines.append(_probe_openai(settings, model, client))
        elif vendor == "meta":
            lines.append(_probe_openai(settings, model, meta_client, "meta", META_BASE_URL))
        elif vendor == "openrouter":
            lines.append(
                _probe_openai(settings, model, openrouter_client, vendor, OPENROUTER_BASE_URL)
            )
        else:
            lines.append(f"{model}: no probe for vendor {vendor!r}")
    return "; ".join(lines)


def _probe_openai(
    settings: Settings,
    model: str,
    client: openai.OpenAI | None,
    vendor: str = "openai",
    base_url: str | None = None,
) -> str:
    """Also used for a vendor whose API speaks the same protocol (``base_url`` says where it is)."""
    api = client or openai.OpenAI(
        api_key=require_api_key(settings, vendor), base_url=base_url, max_retries=0, timeout=15.0
    )
    try:
        if vendor == "openrouter":  # the models this key may use, its privacy settings included
            listed = cast(
                "dict[str, list[dict[str, str]]]", api.get("/models/user", cast_to=object)
            )
            if model not in {row["id"] for row in listed["data"]}:
                return f"{model}: NOT in the list of models this key may use"
        else:
            api.models.retrieve(model)
    except openai.NotFoundError:
        return f"{model}: NOT available on this key (HTTP 404); do not fall back to another model"
    except openai.AuthenticationError:
        return f"{model}: authentication failed (HTTP 401); check {VENDOR_KEYS[vendor][1]}"
    except openai.PermissionDeniedError:
        return f"{model}: not permitted for this project (HTTP 403)"
    except openai.APIStatusError as exc:
        return f"{model}: probe failed (HTTP {exc.status_code})"
    except openai.APIConnectionError as exc:
        return f"{model}: probe failed ({redact_text(type(exc).__name__)[0]}: network)"
    except openai.OpenAIError as exc:  # pragma: no cover - defensive
        raise ConfigError(f"probe failed: {type(exc).__name__}") from None
    return f"{model}: available"


def _probe_anthropic(settings: Settings, model: str, client: anthropic.Anthropic | None) -> str:
    api = client or anthropic.Anthropic(
        api_key=require_api_key(settings, "anthropic"), max_retries=0, timeout=15.0
    )
    try:
        api.models.retrieve(model)
    except anthropic.NotFoundError:
        return f"{model}: NOT available on this key (HTTP 404); do not fall back to another model"
    except anthropic.AuthenticationError:
        return f"{model}: authentication failed (HTTP 401); check {VENDOR_KEYS['anthropic'][1]}"
    except anthropic.PermissionDeniedError:
        return f"{model}: not permitted for this workspace (HTTP 403)"
    except anthropic.APIStatusError as exc:
        return f"{model}: probe failed (HTTP {exc.status_code})"
    except anthropic.APIConnectionError as exc:
        return f"{model}: probe failed ({redact_text(type(exc).__name__)[0]}: network)"
    except anthropic.AnthropicError as exc:  # pragma: no cover - defensive
        raise ConfigError(f"probe failed: {type(exc).__name__}") from None
    return f"{model}: available"
