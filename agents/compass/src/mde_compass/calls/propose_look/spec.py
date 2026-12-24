"""The ``cmp.propose_look`` call spec (prompt 14, 3.3): the choices of the look batch for THIS app, drawn on the person's
own main screen."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.schema import LookInput, LookOutput
from mde_compass.calls.propose_look.validate import structural
from mde_compass.config import CALL_PROFILES, CallProfile
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.propose_look"
_P = CALL_PROFILES.get(CALL_ID) or CallProfile(CALL_ID, "low", 3500, "writer", "standard", 55.0)

SPEC: CompassCallSpec[LookInput, LookOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=2,
        input_model=LookInput,
        output_model=LookOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.propose_look.mock:handle",
        # everything built from the person's words is data: no tools
        untrusted_inputs=(
            "project_card",
            "features",
            "niche",
            "said_about_look",
            "avoid",
            "issues",
            "words",
            "answers",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.propose_look",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
