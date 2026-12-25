"""The ``cmp.package_text`` call spec (D-285): what the person typed on the approval page becomes touches, or an answer."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_text.fallback import wire_fallback
from mde_compass.calls.package_text.schema import TextInput, TextOutput
from mde_compass.calls.package_text.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_text"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[TextInput, TextOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=2,
        input_model=TextInput,
        output_model=TextOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_text.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "text",
            "about",
            "near",
            "lines",
            "plan",
            "left_out",
            "assumed",
            "checks",
            "open_points",
            "look",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_text",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
