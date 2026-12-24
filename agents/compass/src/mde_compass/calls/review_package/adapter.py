"""``PackageReviewAdapter``: the engine's ``PackageReader`` port over ``cmp.review_package``. A field that is too long is cut at a line; a
failed call answers with the deterministic floor, flagged. Nothing here edits the output."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput
from mde_compass.calls.review_package.spec import SPEC
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.package_wire import FIELD_MAX, rows, table
from mde_compass.engine.ports import CallResult, PackageReader, TurnContext


class PackageReviewAdapter:
    """Implements ``mde_compass.engine.ports.PackageReader``."""

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def read(
        self, ctx: TurnContext, request: PackageReviewInput
    ) -> CallResult[PackageReviewOutput]:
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


def build_package_reader(runner: CallRunner, catalog: Catalog) -> PackageReader:
    return PackageReviewAdapter(runner, catalog)


__all__ = ["PackageReviewAdapter", "build_package_reader"]
