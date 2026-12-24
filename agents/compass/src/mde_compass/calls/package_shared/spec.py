"""The ``cmp.package_shared`` call spec (D-285): what belongs to the whole app: paths, messages, the life of things, services, offline, the pretend world, the look in words, open points and look-ups."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.package_shared.fallback import wire_fallback
from mde_compass.calls.package_shared.schema import SharedInput, SharedOutput
from mde_compass.calls.package_shared.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.package_shared"
_P = CALL_PROFILES[CALL_ID]

SPEC: CompassCallSpec[SharedInput, SharedOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=2,
        input_model=SharedInput,
        output_model=SharedOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.package_shared.mock:handle",
        # the person's words and everything made from them are data: no tools
        untrusted_inputs=(
            "todo",
            "app",
            "plan",
            "left_out",
            "look",
            "known",
            "words",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.package_shared",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
