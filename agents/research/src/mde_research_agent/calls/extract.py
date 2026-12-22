"""RSCH-2: extraction. Reads passages of ONE page and returns typed, flat items, each with a verbatim quote.

One call spec per job (``rsch.extract.<job>``): its output is one array per kind the job produces (competitors,
screen patterns, rules, ...), each item flat (common fields plus the kind's own fields, no URL, action or tool
fields), so the strict schema stays at depth 5 and a page can plant nothing the pipeline would act on. CODE verifies
every quote against the stored page afterwards (RV-02). The call has no tools and the page text is wrapped as
untrusted. Mock handler: a deterministic extractor that builds valid items from real sentences of the passages
(quotes are verbatim substrings), so offline runs exercise the whole pipeline. Fallback: nothing extracted.

The topic block names the kind of app researched (``app_kind``, the planner's category phrase through the query privacy
guard), so the model can tell a fact about this kind of app from one about another business that uses the same words.
"""

from __future__ import annotations

import types
import typing
from pathlib import Path
from typing import Any, Literal, get_args, get_origin

from pydantic import BaseModel, ConfigDict, create_model, model_validator
from pydantic.fields import FieldInfo

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.catalog.content import dossier_config
from mde_research_agent.catalog.loader import JOB_NAMES
from mde_research_agent.core.passages import SEPARATOR, windows
from mde_research_agent.core.privacy import find_private
from mde_research_agent.core.text import STOP_WORDS, tokens
from mde_research_agent.domain.atoms import COMMON_FIELDS, PAYLOADS, AtomCommon, wire_atom_model
from mde_research_agent.domain.input import PrivateTerms

JOB_KINDS: dict[str, tuple[str, ...]] = {
    "features": ("competitor", "reference_check", "trend"),
    "structure": ("screen_pattern", "navigation_pattern", "role_pattern"),
    "flows": ("workflow",),
    "data": ("entity_pattern", "lifecycle", "rule", "compliance_note"),
    "services": ("provider_fact", "service_option", "compliance_note"),
    "design": ("design_convention", "script_need", "trend"),
    "screens": ("screen_pattern",),
    "local": ("local_format", "data_hint"),
    "trust": ("compliance_note", "rule", "service_option"),
    "platform": ("platform_constraint",),
}
# v2: provider_fact and platform_constraint kinds, the compliance register fields (D-159, D-162)
# v3: the topic block names the kind of app ("App: ...") and the prompt says a fact about another kind of business is noise
SPEC_VERSION = 3
APP_KIND_MAX_CHARS = 80


def app_kind_of(category: str, private: PrivateTerms) -> str:
    """The app's generic category phrase for the extractor ("yoga studio app"), at most ``APP_KIND_MAX_CHARS``.

    The phrase is the one the planner already puts in queries (``Plan.category_phrase``). It goes through the same
    privacy guard as a query (``core/privacy.py``, RV-11): when it names anything private (the brand, a phone, an
    address) it is dropped and the extractor sees no app line, exactly as before."""
    text = " ".join(category.split())
    if len(text) > APP_KIND_MAX_CHARS:
        text = text[: APP_KIND_MAX_CHARS + 1].rsplit(" ", 1)[0][:APP_KIND_MAX_CHARS].strip()
    if not text or find_private(text, private):
        return ""
    return text


def _provider_fact_guide() -> str:
    """The guide for ``provider_fact``: the field keys and what each means come from ``data/dossiers.yaml``."""
    fields = "; ".join(f"{k} ({v.text})" for k, v in dossier_config().extractable().items())
    return (
        "provider_fact: ONE fact about a provider with ONE quote, never two facts in one item. provider: the name as the page "
        "writes it. need: what the provider is for (payments, messaging, maps ...). field: exactly one of these keys, the one "
        f"the fact belongs to: {fields}. value: the fact as the page states it, in a short phrase. typed: ONLY for a fee, a "
        "limit or a time, else null: amount is the number exactly as the quote writes it (2.9 for 2.9%, 0.30 for $0.30; plain "
        "digits, never a calculation), currency is the ISO code and only when the quote shows the currency, unit and period "
        "use the words of the quote (percent, transaction, month), condition is what the amount depends on. countries: the "
        "countries or regions the fact is stated for, as the page writes them (empty when it does not say). The quote is the "
        "sentence that states THAT fact and contains its number."
    )


KIND_GUIDE: dict[str, str] = {
    "competitor": "competitor: one comparable app or product: its name, kind, region, platforms, pricing model, and every feature it lists (feature_key short lowercase, level core/standard/premium) and screens it shows.",
    "reference_check": "reference_check: what the page says about a named app the person mentioned: status found, not_found or ambiguous, candidates, its features and flows.",
    "screen_pattern": "screen_pattern: one screen: screen_key, purpose, role, sections in the order the passages give them, key components, user actions, states the passages describe (loading, empty, error, success, offline with what each shows), validations, microcopy notes.",
    "navigation_pattern": "navigation_pattern: a navigation pattern (bottom_tabs, drawer, stack, dashboard_hub, wizard ...), when it is used, typical items.",
    "role_pattern": "role_pattern: a user role, its typical tasks and permissions.",
    "workflow": "workflow: one journey: name, role, the steps in the order the passages give them (one short action each), alternates, exceptions, empty/error/offline cases the passages mention.",
    "entity_pattern": "entity_pattern: one data entity: its fields (the name; the type, whether it is required, the allowed values joined with | and the validation ONLY when the passages state them, else null), relations to other entities, KPIs.",
    "lifecycle": "lifecycle: an entity's states and the transitions between them with the trigger of each, only as the passages give them.",
    "rule": "rule: one business or regulatory rule: statement, subject, value, unit, formula, authority. Copy numbers exactly; the value must be in the quote.",
    "service_option": "service_option: a one-sentence summary of one provider or portal for a need (provider, need, region fit, current status). When the job also offers provider_fact, put each detailed fact (authentication, events, sandbox, fees, limits) in its own provider_fact; fill the other fields only when the passages state them, else null.",
    "provider_fact": _provider_fact_guide(),
    "platform_constraint": "platform_constraint: ONE platform or toolchain rule for one capability, with ONE quote: capability (push notifications, background location ...), platform (ios, android, both, expo, react_native or web, as the page states; null when it does not say), rule (what the app must declare, request, configure or avoid, in one sentence), effect_on_build ONLY when the page says what the rule means for the build (needs_development_build, needs_permission, needs_config_plugin, review_risk, none; else null), status (required, deprecated ... only when stated).",
    "compliance_note": "compliance_note: a regulatory or compliance requirement as information: topic, authority, summary, effective date; also regime (the law or scheme by name), country, applies_to (flows, roles or kinds of data it covers, as the page states them) and penalty (only when the page states one): each only when the passages state it, else null or empty.",
    "design_convention": "design_convention: one UI/UX convention with its aspect (layout, navigation, onboarding, components, color_mood, typography, density, iconography, motion, accessibility), the convention and examples.",
    "script_need": "script_need: font, direction and text-expansion needs of a script: script, languages, direction, font notes, text expansion.",
    "local_format": "local_format: an unusual format or ID: kind (currency, phone, address, date, number, id_format), pattern, example, validation.",
    "data_hint": "data_hint: sample data the passages show: kind (name_style, price_range, unit, edge_case, sample_record), value range, examples.",
    "trend": "trend: something that changed recently: topic, what changed, since when, direction (rising, declining, stable, unknown).",
}


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ExtractIn(W):
    job: str
    question: str
    anchor: str
    place: str
    language: str  # the language of the page text, when known
    focus: str  # what to pull out for this job
    kinds: list[str]  # kinds this call may return
    want_kinds: list[str]  # kinds the topic's open slots need most
    kind_guides: list[str]
    slots: list[str]  # plain descriptions of what the topic still needs
    page_title: str
    page_domain: str
    page_published: str | None = None
    passages: str
    retry_keys: list[str]  # a second try: copy these items' quotes EXACTLY from the passages
    app_kind: str = (
        ""  # the kind of app researched (app_kind_of: privacy-filtered, capped); "" adds no line
    )
    topic_text: str = ""  # the topic as ONE untrusted block (built from the fields above)

    @model_validator(mode="after")
    def _build_topic(self) -> ExtractIn:
        self.topic_text = "\n".join(
            [
                *([f"App: {self.app_kind}"] if self.app_kind else []),
                f"Topic: {self.question}",
                f"Anchor: {self.anchor}; place: {self.place}",
                f"Still needed for this topic: {' | '.join(self.slots)}",
                f"Retry keys: {'; '.join(self.retry_keys)}",
            ]
        )
        return self


_MODELS: dict[str, type[BaseModel]] = {}


def extract_out_model(job: str) -> type[BaseModel]:
    """Output model of ``rsch.extract.<job>``: one array of flat items per kind of the job."""
    if job not in _MODELS:
        fields: dict[str, Any] = {k: (list[wire_atom_model(k)], ...) for k in JOB_KINDS[job]}  # type: ignore[misc]
        _MODELS[job] = create_model(f"Extract{job.capitalize()}Out", __base__=W, **fields)
    return _MODELS[job]


# --- the deterministic mock extractor -------------------------------------------------------------------


def _words(text: str) -> list[str]:
    return [t for t in tokens(text) if t not in STOP_WORDS and len(t) > 2]


def _phrase(sentence: str, n: int = 3) -> str:
    return " ".join(list(dict.fromkeys(_words(sentence)))[:n]) or "item"


def _fill(annotation: Any, sentence: str, depth: int = 0) -> Any:
    """A valid value for a field of a payload, built from the sentence's own words."""
    origin = get_origin(annotation)
    args = get_args(annotation)
    if origin in (typing.Union, types.UnionType):
        non_null = [a for a in args if a is not type(None)]
        return _fill(non_null[0], sentence, depth) if non_null else None
    if origin is Literal:
        return args[0]
    if origin is list:
        inner = args[0]
        if inner is str:
            return list(dict.fromkeys(_words(sentence)))[:6]
        if isinstance(inner, type) and issubclass(inner, BaseModel):
            return [_fill_model(inner, sentence, i) for i in range(3)]
        return []
    if annotation is str:
        return _phrase(sentence, 4)
    if annotation is bool:
        return True
    if annotation is int:
        return 1
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return _fill_model(annotation, sentence, 0)
    return None


def _fill_model(model: type[BaseModel], sentence: str, i: int) -> dict[str, Any]:
    words = list(dict.fromkeys(_words(sentence)))
    out: dict[str, Any] = {}
    for name, info in model.model_fields.items():
        out[name] = _fill_field(info, sentence, words, i)
    return out


def _fill_field(info: FieldInfo, sentence: str, words: list[str], i: int) -> Any:
    ann = info.annotation
    if ann is str:
        return words[i] if i < len(words) else (words[0] if words else "item")
    return _fill(ann, sentence)


def synthesize_payload(kind: str, sentence: str) -> dict[str, Any]:
    """Payload fields of ``kind`` filled from ``sentence`` (valid per the kind's model, no wire-excluded fields)."""
    wire = wire_atom_model(kind)
    out: dict[str, Any] = {}
    for name, info in wire.model_fields.items():
        if name in COMMON_FIELDS:
            continue
        out[name] = _fill(info.annotation, sentence)
    if (
        kind == "provider_fact"
    ):  # the field key is checked against data/dossiers.yaml and a typed value against the quote
        keys = sorted(dossier_config().extractable())
        out["field"] = keys[sum(map(ord, sentence)) % len(keys)]
        out["typed"] = None
    if kind == "platform_constraint":
        out["platform"] = "both"
        out["effect_on_build"] = None
    return out


def _quote_of(sentence: str, max_words: int = 25) -> str:
    return " ".join(sentence.split()[:max_words])


def mock_extract(inp: ExtractIn) -> BaseModel:
    """Deterministic items from real sentences: the same input always gives the same output."""
    model = extract_out_model(inp.job)
    text = inp.passages
    spans = windows(text, window_chars=180)
    cues = {w for t in (inp.anchor, *inp.slots, inp.question) for w in _words(t)}
    scored: list[tuple[int, int, str]] = []
    for start, end in spans:
        sentence = " ".join(text[start:end].replace(SEPARATOR.strip(), " ").split())
        if len(sentence.split()) < 6:
            continue
        scored.append((-len(cues & set(_words(sentence))), start, sentence))
    scored.sort()
    kinds = [k for k in (inp.want_kinds or inp.kinds) if k in inp.kinds] or list(inp.kinds[:1])
    data: dict[str, list[dict[str, Any]]] = {k: [] for k in inp.kinds}
    for i, (_, _, sentence) in enumerate(scored[:4]):
        kind = kinds[i % len(kinds)]
        words = list(dict.fromkeys(_words(sentence)))
        common = {
            "norm_key": " ".join(words[:3]) or "item",
            "label": " ".join(sentence.split()[:6]),
            "claim": " ".join(sentence.split()[:38]),
            "quote": _quote_of(sentence),
            "impact": "high"
            if any(c.isdigit() for c in sentence)
            and kind
            in {"rule", "compliance_note", "service_option", "provider_fact", "local_format"}
            else "normal",
            "about_region": "unknown",
            "about_entity": None,
        }
        data[kind].append({**common, **synthesize_payload(kind, sentence)})
    return model.model_validate(data)


def handle(inp: ExtractIn) -> BaseModel:
    return mock_extract(inp)


def nothing(inp: ExtractIn) -> BaseModel:
    return extract_out_model(inp.job).model_validate({k: [] for k in inp.kinds})


def _spec_for(job: str) -> ResearchCallSpec[ExtractIn, Any]:
    return ResearchCallSpec(
        spec=CallSpec(
            id=f"rsch.extract.{job}",
            version=SPEC_VERSION,
            input_model=ExtractIn,
            output_model=extract_out_model(job),
            system_template="extract.system.jinja",
            user_template="extract.user.jinja",
            template_root=Path(__file__).parent / "templates",
            route="fast",
            reasoning_effort="low",
            max_output_tokens=9000,
            mock_handler="mde_research_agent.calls.extract:handle",
            untrusted_inputs=("page_title", "passages", "topic_text"),
            cacheable=True,
            repair=True,
            fallback="research.extract",
        ),
        timeout_s=60.0,
        fallback=nothing,
    )


SPECS: dict[str, ResearchCallSpec[ExtractIn, Any]] = {job: _spec_for(job) for job in JOB_NAMES}

__all__ = [
    "JOB_KINDS",
    "KIND_GUIDE",
    "SPECS",
    "SPEC_VERSION",
    "ExtractIn",
    "app_kind_of",
    "extract_out_model",
    "mock_extract",
]
_ = (AtomCommon, PAYLOADS)  # re-exported for callers that build atoms
