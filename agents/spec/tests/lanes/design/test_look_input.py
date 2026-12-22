"""DSG-01: the person's brand colour words and logo reach the design call, through fields its template already renders.

The `brief` field ("The Brief, in the person's words (data)") gets one line per thing said about the look and the use;
`has_logo` ("The user supplies a logo.") is true when the brand sentence mentions a logo. A colour counts as Locked
only when a Locked brand setting carries a hex code, as before (FN-27, FN-28).
"""

from __future__ import annotations

from mde_compass_intake.spec_input import Setting, Trust
from mde_llm_gateway.render import PromptRenderer
from mde_spec_agent.lanes.design.brief import brand_facts, build_dsgn_input
from mde_spec_agent.lanes.design.dsgn.spec import SPEC as DSGN
from mde_spec_core.config import default_config


def test_the_freight_colour_words_and_logo_reach_the_design_call(env):
    si, graph = env.baseline("thorough")
    inp, brand = build_dsgn_input(graph, si, default_config(), "prog", "h")
    assert "deep blue and orange" in inp.brief and "truck-and-bridge mark" in inp.brief
    assert inp.has_logo and brand.has_logo
    assert (
        not inp.brand_locked and inp.brand_colour == ""
    )  # words, not a hex, and not Locked: the model chooses
    prompt = PromptRenderer(max_untrusted_chars=120_000).render(DSGN.spec, inp)
    assert "deep blue and orange" in prompt.user and "deep blue and orange" not in prompt.system
    assert "The user supplies a logo." in prompt.user


def test_what_was_not_said_adds_no_line(env):
    si, graph = env.baseline("standard")
    bare = si.model_copy(
        update={k: Setting() for k in ("brand_assets", "traits", "usage_context")}
        | {"liked_apps": ()}
    )
    inp, _ = build_dsgn_input(graph, bare, default_config(), "prog", "h")
    assert not any(
        ln.startswith(
            ("Brand colours and logo:", "The users:", "Where it is used:", "Apps they like:")
        )
        for ln in inp.brief.splitlines()
    )
    assert not inp.has_logo


def test_a_locked_brand_sentence_with_a_hex_locks_the_colour(env):
    si, _ = env.baseline("thorough")
    locked = si.model_copy(
        update={
            "brand_assets": Setting(
                values=("Our colour is #1F3A93 and we have a logo",),
                trust=Trust(grade="locked", quote_ids=("FCT-200",)),
            )
        }
    )
    facts = brand_facts(locked)
    assert facts.colour == "#1f3a93" and facts.has_logo
    unlocked = locked.model_copy(
        update={"brand_assets": locked.brand_assets.model_copy(update={"trust": Trust()})}
    )
    assert brand_facts(unlocked).colour is None  # only a Locked setting fixes the colour
