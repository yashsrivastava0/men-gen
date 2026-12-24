"""The ``cmp.package_change`` call spec (D-285): after a touch on the approval page: the records that point to the changed line, and the card and screens of a feature that comes in."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_change.fallback import wire_fallback
from mde_compass.calls.package_change.schema import ChangeInput, ChangeOutput
from mde_compass.calls.package_change.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_change"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[ChangeInput, ChangeOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=ChangeInput,
        output_model=ChangeOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_change.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "asked",
            "write",
            "change",
            "around",
            "plan",
            "left_out",
            "words",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_change",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
