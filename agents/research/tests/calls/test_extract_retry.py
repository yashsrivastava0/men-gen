"""The second extraction try lists its retry keys in the prompt (D-206).

Before, the retry input was ``base.model_copy(update={"retry_keys": ...})``. ``model_copy`` runs no validator, so the
topic block (the only place the user message shows the keys) kept the first try's empty "Retry keys:" line, while the
system prompt said "the user message lists retry keys". ``engine.worker.retry_input`` validates again instead.
"""

from __future__ import annotations

from mde_llm_gateway.render import PromptRenderer
from mde_research_agent.calls.extract import JOB_KINDS, KIND_GUIDE, SPECS, ExtractIn
from mde_research_agent.engine.worker import retry_input


def first_try() -> ExtractIn:
    kinds = list(JOB_KINDS["data"])
    return ExtractIn(
        job="data",
        question="What rules, limits, fees and formulas apply to cancellation in Bengaluru?",
        anchor="cancellation",
        place="Bengaluru",
        language="en",
        focus="f",
        kinds=kinds,
        want_kinds=kinds,
        kind_guides=[KIND_GUIDE[k] for k in kinds],
        slots=["rules"],
        page_title="Title",
        page_domain="d.example",
        passages="A late cancel does not get its credit back.",
        retry_keys=[],
        app_kind="yoga studio app",
    )


def test_the_retry_topic_block_lists_the_keys() -> None:
    retry = retry_input(first_try(), ["late cancel", "waitlist"])
    assert retry.retry_keys == ["late cancel", "waitlist"]
    assert "Retry keys: late cancel; waitlist" in retry.topic_text
    assert retry.topic_text.startswith("App: yoga studio app\n")  # everything else is kept


def test_the_rendered_retry_prompt_carries_the_keys_in_both_parts() -> None:
    retry = retry_input(first_try(), ["late cancel"])
    rendered = PromptRenderer().render(SPECS["data"].spec, retry)  # pyright: ignore[reportArgumentType]
    assert "This is a second try" in rendered.system
    assert "Retry keys: late cancel" in rendered.user


def test_the_first_try_is_unchanged() -> None:
    base = first_try()
    assert base.retry_keys == [] and base.topic_text.endswith("Retry keys: ")
    rendered = PromptRenderer().render(SPECS["data"].spec, base)  # pyright: ignore[reportArgumentType]
    assert "This is a second try" not in rendered.system


def test_model_copy_alone_would_lose_the_keys() -> None:
    """Pins the reason for ``retry_input``: if pydantic ever re-validates on copy, this documents the old trap."""
    stale = first_try().model_copy(update={"retry_keys": ["late cancel"]})
    assert stale.topic_text.endswith("Retry keys: ")
