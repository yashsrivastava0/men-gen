"""The ``cmp.package_repair`` call spec (D-285): the one repair: the records a finding is about, written again."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_repair.fallback import wire_fallback
from mde_compass.calls.package_repair.schema import RepairInput, RepairOutput
from mde_compass.calls.package_repair.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_repair"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[RepairInput, RepairOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=2,
        input_model=RepairInput,
        output_model=RepairOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_repair.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "findings",
            "change",
            "around",
            "plan",
            "left_out",
            "words",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_repair",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
