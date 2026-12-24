"""``cmp.propose_look``: the spec, the floor, the prompts and the port."""

from __future__ import annotations

from pathlib import Path

import jinja2

from mde_compass.calls import registry
from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_look.adapter import LookAdapter
from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.schema import LookInput, LookOutput
from mde_compass.calls.propose_look.spec import SPEC
from mde_compass.calls.propose_look.validate import structural
from mde_compass.calls.testing import make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.look import PARTS, look_data, replaced_slots
from mde_llm_gateway.strict_schema import to_strict_schema

FOLDER = Path(SPEC.spec.template_root)


def test_the_spec_is_a_standard_route_call_without_tools() -> None:
    s = SPEC.spec
    assert s.id == "cmp.propose_look" and s.route == "standard" and not s.tools
    assert set(s.untrusted_inputs) <= set(LookInput.model_fields)
    assert {"project_card", "features", "niche", "said_about_look"} <= set(s.untrusted_inputs)
    assert s.mock_handler.endswith("propose_look.mock:handle")
    assert to_strict_schema(LookOutput)


def test_the_prompt_names_every_field_of_the_answer_and_no_vendor() -> None:
    system = (FOLDER / "system.jinja").read_text(encoding="utf-8")
    for word in ("sketch", "styles", "palettes", "main_screens", "text_on_second", "4.5"):
        assert word in system
    for vendor in ("claude", "openai", "gpt", "gemini"):
        assert vendor not in system.lower()
    jinja2.Environment(autoescape=True).parse((FOLDER / "user.jinja").read_text(encoding="utf-8"))


def test_the_floor_is_honest_and_passes_the_validator() -> None:
    inp = LookInput(project_card="x", parts=list(PARTS), features=["FTR-001/first: Keep a list"])
    out = wire_fallback(inp)
    assert structural(inp, out) == []
    assert out.sketch.items[0] == "Keep a list" and out.sketch.details == []
    assert len(out.styles) == 4 and len(out.palettes) >= 8
    assert {m.layout for m in out.main_screens} <= set(look_data().layout_keys)
    assert [q.part for q in out.questions] == list(PARTS)
    assert structural(inp, LookOutput()) != []


def test_every_layout_style_and_palette_has_a_name_in_both_languages() -> None:
    strings = load_catalog().strings
    data = look_data()
    keys = [f"look.layout.{x.key}.name" for x in data.layouts]
    keys += [f"look.style.{x.id}.name" for x in data.styles]
    keys += [f"look.palette.{x.id}.name" for x in data.palettes]
    keys += [f"look.q.{p}" for p in PARTS] + [f"look.words.{p}" for p in PARTS]
    for lang in ("en", "hi"):
        assert [k for k in keys if k not in strings[lang]] == []


def test_the_replaced_slots_exist() -> None:
    assert set(replaced_slots()) <= set(load_catalog().slots)


def test_the_engine_gets_the_real_port() -> None:
    ports = registry.build_ports(CallRunner(make_client([SPEC])), load_catalog())
    assert isinstance(ports.look_proposer, LookAdapter)
