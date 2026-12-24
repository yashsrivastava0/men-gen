"""``cmp.review_package``: the second reading gets the printed document and nothing else."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.review_package.adapter import PackageReviewAdapter
from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput
from mde_compass.calls.review_package.spec import SPEC
from mde_compass.calls.review_package.validate import structural
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.loader import load_catalog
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


def test_a_finding_needs_a_text() -> None:
    empty = PackageReviewOutput(findings=[ReviewRow(kind="gap", text=" ")])
    assert structural(request(), empty) == ["a finding without a text"]
    assert structural(request(), PackageReviewOutput()) == []


async def test_a_failed_reading_is_flagged() -> None:
    gateway = ScriptedGateway(ProviderError("down"))
    result = await PackageReviewAdapter(CallRunner(gateway), load_catalog()).read(CTX, request())  # pyright: ignore[reportArgumentType]
    assert result.used_fallback
