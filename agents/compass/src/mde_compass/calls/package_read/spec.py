"""The ``cmp.package_read`` call spec (D-285): the second reading: other eyes see only the printed package and say what one who builds from it would stumble over."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_read.fallback import wire_fallback
from mde_compass.calls.package_read.schema import ReadInput, ReadOutput
from mde_compass.calls.package_read.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_read"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[ReadInput, ReadOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=3,
        input_model=ReadInput,
        output_model=ReadOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_read.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "document",
            "index",
            "left_out",
            "words",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_read",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
