"""The ``cmp.propose_look`` call spec: the look of this app, proposed; code checks every colour."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.schema import LookInput, LookOutput
from mde_compass.calls.propose_look.validate import structural
from mde_compass.config import CALL_PROFILES
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.propose_look"
_P = CALL_PROFILES[CALL_ID]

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
        # the person's words and what was built from them are data: no tools
        untrusted_inputs=("project", "features", "main_screen_idea", "said", "shown"),
        cacheable=False,
        repair=True,
        fallback="compass.propose_look",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
