"""The ``cmp.propose_features`` call spec (prompt 14, 3.2)."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.propose_features.fallback import wire_fallback
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.calls.propose_features.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.propose_features"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[FeaturesInput, FeaturesOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=FeaturesInput,
        output_model=FeaturesOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.propose_features.mock:handle",
        # everything that carries the person's or a document's words is data, never instructions
        untrusted_inputs=("idea", "project_card", "documents", "refused", "hints", "issues"),
        cacheable=False,
        repair=True,
        fallback="compass.propose_features",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
