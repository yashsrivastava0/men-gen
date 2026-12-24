"""The extractor is told what kind of app it researches (audit RES-05, W3 of the 2026-12-23 plan).

The topic block of ``rsch.extract.<job>`` carries one line ``App: <category phrase>``: the phrase the planner already
puts in queries, through the same privacy guard as a query (RV-11), capped. Empty or filtered: no line, as before. The
line stays inside the untrusted topic block; the system prompt says a fact about another kind of business is noise.
"""

from __future__ import annotations

from typing import Any

from support.testing import load_fixture, run_engine

from mde_llm_gateway.render import PromptRenderer
from mde_research_agent.calls.extract import (
    APP_KIND_MAX_CHARS,
    JOB_KINDS,
    KIND_GUIDE,
    SPEC_VERSION,
    SPECS,
    ExtractIn,
    app_kind_of,
    mock_extract,
)
from mde_research_agent.domain.input import PrivateTerm, PrivateTerms

QUICK = "quick-yoga-studio-bengaluru"  # category "yoga studio app"; its Brief names the brand "Sunrise Yoga"
BRAND = PrivateTerms(terms=(PrivateTerm(kind="brand", text="Sunrise Yoga"),))


def extract_in(app_kind: str = "") -> ExtractIn:
    kinds = list(JOB_KINDS["data"])
    return ExtractIn(
        job="data",
        question="What rules, limits, fees and formulas apply to cancellation in Bengaluru?",
        anchor="cancellation",
        place="Bengaluru",
        language="en",
        focus="f",
        kinds=kinds,
        want_kinds=["rule"],
        kind_guides=[KIND_GUIDE[k] for k in kinds],
        slots=["rules"],
        page_title="Refund rules",
        page_domain="rules.example",
        passages="Tickets cancelled less than 4 hours before departure get no refund.",
        retry_keys=[],
        app_kind=app_kind,
    )


def test_the_topic_block_names_the_app_on_its_own_first_line() -> None:
    lines = extract_in("yoga studio app").topic_text.splitlines()
    assert lines[0] == "App: yoga studio app" and lines[1].startswith("Topic: ")


def test_without_an_app_kind_the_topic_block_is_exactly_as_before() -> None:
    text = extract_in("").topic_text
    assert "App:" not in text and text.splitlines()[0].startswith("Topic: ")
    assert extract_in().topic_text == text, "the field is optional; older callers are unchanged"


def test_the_app_line_survives_the_gateways_revalidation_and_a_retry_copy() -> None:
    base = extract_in("yoga studio app")
    retry = base.model_copy(update={"retry_keys": ["refund window"]})
    again = ExtractIn.model_validate(retry.model_dump())  # what the gateway does before rendering
    assert (
        again.topic_text.startswith("App: yoga studio app\n")
        and "refund window" in again.topic_text
    )


def test_app_kind_is_the_phrase_with_its_spaces_tidied() -> None:
    assert app_kind_of("  yoga   studio app ", PrivateTerms()) == "yoga studio app"
    assert app_kind_of("", PrivateTerms()) == "" and app_kind_of("   ", PrivateTerms()) == ""


def test_app_kind_naming_something_private_is_dropped_like_a_query() -> None:
    assert app_kind_of("Sunrise Yoga studio app", BRAND) == ""
    assert app_kind_of("yoga studio app", BRAND) == "yoga studio app", "a generic phrase passes"
    phone = PrivateTerms(terms=(PrivateTerm(kind="phone", text="+91 98765 43210"),))
    assert app_kind_of("studio app 9876543210", phone) == ""


def test_app_kind_is_capped_on_a_word_boundary() -> None:
    long = " ".join(["booking"] * 30)
    out = app_kind_of(long, PrivateTerms())
    assert 0 < len(out) <= APP_KIND_MAX_CHARS and out.split() == ["booking"] * len(out.split())
    one_word = "x" * 200
    assert app_kind_of(one_word, PrivateTerms()) == "x" * APP_KIND_MAX_CHARS


def test_the_app_line_reaches_the_model_inside_the_untrusted_block_and_the_rule_is_in_the_system_prompt() -> (
    None
):
    rendered = PromptRenderer().render(SPECS["data"].spec, extract_in("yoga studio app"))  # pyright: ignore[reportArgumentType]
    block_start = rendered.user.index("<untrusted_content")
    assert rendered.user.index("App: yoga studio app") > block_start
    assert "yoga studio app" not in rendered.system, "Brief words never enter the system prompt"
    assert "different kind of business" in rendered.system
    without = PromptRenderer().render(SPECS["data"].spec, extract_in(""))  # pyright: ignore[reportArgumentType]
    assert "App:" not in without.user and without.system == rendered.system


def test_the_mock_extractor_ignores_the_app_line() -> None:
    assert mock_extract(extract_in("yoga studio app")) == mock_extract(extract_in(""))


def test_the_prompt_change_bumped_every_extraction_spec_to_v3() -> None:
    assert SPEC_VERSION == 3
    assert {s.spec.version for s in SPECS.values()} == {3}


def _recording(seen: list[str]) -> Any:
    def handle(inp: ExtractIn):  # type: ignore[no-untyped-def]
        seen.append(inp.app_kind)
        return mock_extract(inp)

    return handle


async def test_a_run_tells_every_extraction_the_plans_category_phrase() -> None:
    seen: list[str] = []
    run = await run_engine(load_fixture(QUICK), overrides={"rsch.extract": _recording(seen)})
    assert run.ctx.plan.category_phrase == "yoga studio app"
    assert seen and set(seen) == {"yoga studio app"}


async def test_a_run_whose_category_names_the_brand_sends_no_app_line() -> None:
    data = load_fixture(QUICK)
    data["brief"]["idea"]["category"]["value"] = "Sunrise Yoga studio app"
    data["consumer_views"]["research"]["idea"]["category"] = "Sunrise Yoga studio app"
    seen: list[str] = []
    run = await run_engine(data, overrides={"rsch.extract": _recording(seen)})
    assert "sunrise yoga" in run.ctx.plan.category_phrase.casefold()
    assert seen and set(seen) == {""}, "the brand never reaches the extractor through the app line"
