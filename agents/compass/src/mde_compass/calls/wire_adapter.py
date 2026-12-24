"""The one adapter of the package calls (D-285): run the spec, say whether a model wrote the answer.

A call folder names its spec and nothing else::

    class SliceAdapter(WireAdapter[SliceInput, SliceOutput]):
        spec = SPEC

The registry finds the class by its name (it ends in ``Adapter``). The engine checks what comes back.
"""

from __future__ import annotations

from typing import Any, ClassVar, Generic, TypeVar

from pydantic import BaseModel

from mde_compass.calls.base import CallRunner, CompassCallSpec
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.ports import TurnContext, WireResult

In = TypeVar("In", bound=BaseModel)
Out = TypeVar("Out", bound=BaseModel)


class WireAdapter(Generic[In, Out]):
    """Implements ``mde_compass.engine.ports.WireCall``."""

    spec: ClassVar[CompassCallSpec[Any, Any]]

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def run(self, ctx: TurnContext, request: In) -> WireResult[Out]:
        result = await self._runner.run(
            self.spec, request, session_id=ctx.session_id, tenant_id=ctx.tenant_id
        )
        return WireResult(
            output=result.output,
            used_fallback=result.used_fallback,
            reason=(result.reason or "")[:300],
        )


__all__ = ["WireAdapter"]
