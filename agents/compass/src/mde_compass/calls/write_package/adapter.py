"""``PackageSliceAdapter``: the engine's ``PackageWriter`` port over ``cmp.write_package``. A field that is too long is cut at a line; a
failed call answers with the deterministic floor, flagged. Nothing here edits the output."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.write_package.schema import PackageSliceInput, PackageSliceOutput
from mde_compass.calls.write_package.spec import SPEC
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.package_wire import FIELD_MAX, rows, table
from mde_compass.engine.ports import CallResult, PackageWriter, TurnContext


class PackageSliceAdapter:
    """Implements ``mde_compass.engine.ports.PackageWriter``."""

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def write(
        self, ctx: TurnContext, request: PackageSliceInput
    ) -> CallResult[PackageSliceOutput]:
        bounded = request.model_copy(
            update={n: _fits(getattr(request, n)) for n in SPEC.spec.untrusted_inputs}
        )
        result = await self._runner.run(
            SPEC, bounded, session_id=ctx.session_id, tenant_id=ctx.tenant_id
        )
        return CallResult(
            output=result.output,
            used_fallback=result.used_fallback,
            reason=(result.reason or "")[:300],
        )


def _fits(text: str) -> str:
    return text if len(text) <= FIELD_MAX else table(rows(text))


def build_package_writer(runner: CallRunner, catalog: Catalog) -> PackageWriter:
    return PackageSliceAdapter(runner, catalog)


__all__ = ["PackageSliceAdapter", "build_package_writer"]
