"""The ``cmp.package_outline`` call spec (D-285): the skeleton of the complete package: app, niche, people, areas, groups, screens, rules, messages, things and paths, each with a number and a name."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_outline.fallback import wire_fallback
from mde_compass.calls.package_outline.schema import OutlineInput, OutlineOutput
from mde_compass.calls.package_outline.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_outline"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[OutlineInput, OutlineOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=OutlineInput,
        output_model=OutlineOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_outline.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "chosen",
            "left_out",
            "look",
            "known",
            "words",
            "keep",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_outline",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
