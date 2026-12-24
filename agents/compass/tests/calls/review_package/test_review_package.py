"""``cmp.review_package``: the second reading gets the printed document and nothing else."""

from __future__ import annotations

from pathlib import Path
from typing import get_args

from mde_compass.calls.base import CallRunner
from mde_compass.calls.review_package.adapter import PackageReviewAdapter
from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput
from mde_compass.calls.review_package.spec import SPEC
from mde_compass.calls.review_package.validate import structural
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.engine.package_links import WRITTEN_PARTS
from mde_compass.engine.package_testing import CTX, example
from mde_compass.engine.package_wire import ReviewRow
from mde_compass.views.package_document import document_parts
from mde_core.errors import ProviderError
from mde_llm_gateway.strict_schema import to_strict_schema


def request() -> PackageReviewInput:
    parts = [*document_parts(example()), "", "", ""][:4]
    return PackageReviewInput(
        language="en", part_a=parts[0], part_b=parts[1], part_c=parts[2], part_d=parts[3]
    )


def test_the_spec_takes_the_document_and_nothing_else() -> None:
    s = SPEC.spec
    assert s.id == "cmp.review_package" and s.version == 1 and not s.tools
    assert set(PackageReviewInput.model_fields) == {"language", *s.untrusted_inputs}
    assert set(s.untrusted_inputs) == {"part_a", "part_b", "part_c", "part_d"}
    assert to_strict_schema(PackageReviewOutput)


async def test_the_worked_example_has_nothing_to_find_in_mock_mode() -> None:
    reader = PackageReviewAdapter(CallRunner(make_client([SPEC])), load_catalog())
    result = await reader.read(CTX, request())
    assert not result.used_fallback and result.output.findings == []


async def test_a_number_that_leads_nowhere_is_found_in_mock_mode() -> None:
    inp = request()
    inp.part_a = f"See S99 for more.\n{inp.part_a}"
    reader = PackageReviewAdapter(CallRunner(make_client([SPEC])), load_catalog())
    found = (await reader.read(CTX, inp)).output.findings
    assert found and "S99" in found[0].text


def test_the_prompt_names_every_kind_and_every_target_a_finding_can_have() -> None:
    text = (Path(SPEC.spec.template_root or "") / "system.jinja").read_text(encoding="utf-8")
    each = text.split("EACH FINDING")[1]
    kinds = get_args(ReviewRow.model_fields["kind"].annotation)
    assert len(kinds) == 4 and all(f"{kind} (" in each for kind in kinds)
    assert all(f"{part} (part " in each for part in WRITTEN_PARTS)
    assert all(f"- {name}" in each for name in ("kind", "text", "targets", "fix", "only_the_user"))


def test_there_is_room_for_twenty_four_findings() -> None:
    row = ReviewRow(kind="gap", text="x" * 300, targets=["F01", "S02", "R03"], fix="y" * 300)
    many = PackageReviewOutput(findings=[row] * 24)
    assert structural(request(), many) == []
    # about four characters a token, and as much again for thinking
    assert SPEC.spec.max_output_tokens >= 1.4 * len(many.model_dump_json()) / 4


def test_a_finding_needs_a_text() -> None:
    empty = PackageReviewOutput(findings=[ReviewRow(kind="gap", text=" ")])
    assert structural(request(), empty) == ["a finding without a text"]
    assert structural(request(), PackageReviewOutput()) == []


async def test_a_failed_reading_is_flagged() -> None:
    gateway = ScriptedGateway(ProviderError("down"))
    result = await PackageReviewAdapter(CallRunner(gateway), load_catalog()).read(CTX, request())  # pyright: ignore[reportArgumentType]
    assert result.used_fallback
