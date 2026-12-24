"""``FeatureAdapter``: the engine's ``FeatureProposer`` port over ``cmp.propose_features``. The person's words are
secret-redacted and cut to the size one untrusted field may have; a failed call answers with the floor, flagged."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.calls.propose_features.spec import SPEC
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.ports import CallResult, FeatureProposer, TurnContext
from mde_core.redact import redact_text

_TEXT = 18_000  # one untrusted field holds 20,000 characters
_LINES = 80
_LINE = 200


def _text(value: str) -> str:
    return redact_text(value)[0][:_TEXT]


def _cut(lines: list[str]) -> list[str]:
    return [redact_text(x)[0][:_LINE] for x in lines[:_LINES]]


class FeatureAdapter:
    """Implements ``mde_compass.engine.ports.FeatureProposer``."""

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def propose(self, ctx: TurnContext, request: FeaturesInput) -> CallResult[FeaturesOutput]:
        bounded = request.model_copy(
            update={
                "idea": _text(request.idea),
                "project_card": _text(request.project_card),
                "documents": _text(request.documents),
                "refused": _cut(request.refused),
                "hints": _cut(request.hints),
                "issues": _cut(request.issues),
            }
        )
        result = await self._runner.run(
            SPEC, bounded, session_id=ctx.session_id, tenant_id=ctx.tenant_id
        )
        return CallResult(
            output=result.output,
            used_fallback=result.used_fallback,
            reason=(result.reason or "")[:300],
        )


def build_feature_proposer(runner: CallRunner, catalog: Catalog) -> FeatureProposer:
    return FeatureAdapter(runner, catalog)


__all__ = ["FeatureAdapter", "build_feature_proposer"]
