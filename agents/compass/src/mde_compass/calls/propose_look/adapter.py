"""``LookAdapter``: the engine's ``look_proposer`` port over the ``cmp.propose_look`` call."""

from __future__ import annotations

from mde_compass.calls.propose_look.schema import LookInput, LookOutput
from mde_compass.calls.propose_look.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class LookAdapter(WireAdapter[LookInput, LookOutput]):
    spec = SPEC


__all__ = ["LookAdapter"]
