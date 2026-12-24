"""``PackagePlanAdapter``: the engine's ``PackagePlanner`` port over ``cmp.plan_package``. A field that is too long is cut at a line; a
failed call answers with the deterministic floor, flagged. Nothing here edits the output."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.plan_package.schema import PackagePlanInput, PackagePlanOutput
from mde_compass.calls.plan_package.spec import SPEC
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.package_wire import FIELD_MAX, rows, table
from mde_compass.engine.ports import CallResult, PackagePlanner, TurnContext


class PackagePlanAdapter:
    """Implements ``mde_compass.engine.ports.PackagePlanner``."""

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def plan(
        self, ctx: TurnContext, request: PackagePlanInput
    ) -> CallResult[PackagePlanOutput]:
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


def build_package_planner(runner: CallRunner, catalog: Catalog) -> PackagePlanner:
    return PackagePlanAdapter(runner, catalog)


__all__ = ["PackagePlanAdapter", "build_package_planner"]
