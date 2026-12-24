"""``LookAdapter``: the engine's ``LookProposer`` port over ``cmp.propose_look``. Long inputs are cut to the size one
untrusted field may have; a failed call answers with the deterministic floor, flagged."""

from __future__ import annotations

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_look.schema import LookInput, LookOutput
from mde_compass.calls.propose_look.spec import SPEC
from mde_compass.catalog.loader import Catalog
from mde_compass.engine.ports import CallResult, LookProposer, TurnContext

# one untrusted field holds 20,000 characters; lists are cut well below that
_TEXT = 18_000
_LINES = 120
_LINE = 140


def _cut(lines: list[str]) -> list[str]:
    return [x[:_LINE] for x in lines[:_LINES]]


class LookAdapter:
    """Implements ``mde_compass.engine.ports.LookProposer``."""

    def __init__(self, runner: CallRunner, catalog: Catalog) -> None:
        self._runner = runner
        self._catalog = catalog

    async def propose(self, ctx: TurnContext, request: LookInput) -> CallResult[LookOutput]:
        bounded = request.model_copy(
            update={
                "project_card": request.project_card[:_TEXT],
                "niche": request.niche[:_TEXT],
                "features": _cut(request.features),
                "said_about_look": _cut(request.said_about_look),
                "avoid": _cut(request.avoid[-40:]),
                "issues": _cut(request.issues),
                # their own text is long: whole sentences up to the field's size, the latest answers kept
                "words": [w[:2_000] for w in request.words[-8:]],
                "answers": [a[:400] for a in request.answers[-16:]],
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


def build_look_proposer(runner: CallRunner, catalog: Catalog) -> LookProposer:
    return LookAdapter(runner, catalog)


__all__ = ["LookAdapter", "build_look_proposer"]
