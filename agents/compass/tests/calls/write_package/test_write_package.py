"""``cmp.write_package``: spec, the real pipeline in mock mode, the floor on the worked example, the validator, the port."""

from __future__ import annotations

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.calls.write_package.adapter import PackageSliceAdapter
from mde_compass.calls.write_package.fallback import wire_fallback
from mde_compass.calls.write_package.schema import PackageSliceInput, PackageSliceOutput
from mde_compass.calls.write_package.spec import SPEC
from mde_compass.calls.write_package.validate import structural
from mde_compass.catalog.loader import load_catalog
from mde_compass.engine.package_checks import NEEDED_FEATURE_LINES
from mde_compass.engine.package_slices import Background, cut, slice_input
from mde_compass.engine.package_testing import CTX, example
from mde_core.errors import ProviderError
from mde_llm_gateway.strict_schema import to_strict_schema


def requests(*, current: bool = False, issues: tuple[str, ...] = ()) -> list[PackageSliceInput]:
    package = example()
    things = {t.id: ("", bool(t.states)) for t in package.things}
    background = Background(project_card="An app", things=things)
    return [
        slice_input(package, piece, background, current=current, issues=issues)
        for piece in cut(package, things)
    ]


def test_the_spec_has_no_tools_and_treats_everything_written_as_data() -> None:
    s = SPEC.spec
    assert s.id == "cmp.write_package" and s.version == 4 and not s.tools
    assert set(s.untrusted_inputs) == set(PackageSliceInput.model_fields) - {"language"}
    assert to_strict_schema(PackageSliceOutput)


def test_no_field_of_a_slice_is_longer_than_the_gateway_takes() -> None:
    for inp in requests(current=True, issues=("x" * 400,) * 80):
        assert all(len(v) <= 20_000 for v in inp.model_dump().values() if isinstance(v, str))


async def test_mock_mode_writes_every_feature_of_the_slice_whole() -> None:
    writer = PackageSliceAdapter(CallRunner(make_client([SPEC])), load_catalog())
    for inp in requests():
        result = await writer.write(CTX, inp)
        assert not result.used_fallback
        kinds: dict[str, set[str]] = {}
        for line in result.output.lines:
            kinds.setdefault(line.of, set()).add(line.kind)
            assert line.mark != "guess" or line.reason
            assert line.mark != "said" or line.words
        for of, have in kinds.items():
            if of.startswith("FTR-"):
                assert set(NEEDED_FEATURE_LINES) <= have


async def test_mock_mode_gives_a_thing_what_it_lacks_and_every_state_its_next() -> None:
    writer = PackageSliceAdapter(CallRunner(make_client([SPEC])), load_catalog())
    package = example()
    thing = package.things[0]
    thing.how_many, details = "", list(thing.details)
    things = {t.id: ("", bool(t.states)) for t in package.things}
    for piece in cut(package, things):
        inp = slice_input(package, piece, Background(things=things), issues=("a hole",))
        out = (await writer.write(CTX, inp)).output
        assert all(s.how and s.others and s.then for s in out.states)
        for row in out.things:
            assert row.details or row.how_many
    assert thing.details == details


def test_only_a_first_writing_that_says_nothing_is_refused() -> None:
    first, repair = requests()[0], requests(current=True, issues=("a hole",))[0]
    assert structural(first, PackageSliceOutput()) == ["the slice is empty"]
    assert structural(repair, PackageSliceOutput()) == []


@pytest.mark.parametrize("answer", [ProviderError("down"), PackageSliceOutput()])
async def test_no_answer_or_an_empty_one_becomes_the_floor(
    answer: ProviderError | PackageSliceOutput,
) -> None:
    inp = requests()[0]
    gateway = ScriptedGateway(answer)
    result = await PackageSliceAdapter(CallRunner(gateway), load_catalog()).write(CTX, inp)  # pyright: ignore[reportArgumentType]
    assert result.used_fallback and result.output == wire_fallback(inp)
