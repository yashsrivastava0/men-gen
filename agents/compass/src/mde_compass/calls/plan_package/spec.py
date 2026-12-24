"""The ``cmp.plan_package`` call spec (prompt 14, 3.5 and 3.6): the frame of the complete package and the names of everything in it."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.plan_package.fallback import wire_fallback
from mde_compass.calls.plan_package.schema import PackagePlanInput, PackagePlanOutput
from mde_compass.calls.plan_package.validate import structural
from mde_compass.config import CALL_PROFILES, CallProfile
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.plan_package"
_P = CALL_PROFILES.get(CALL_ID) or CallProfile(
    CALL_ID, "medium", 14000, "writer", "standard", 110.0
)

SPEC: CompassCallSpec[PackagePlanInput, PackagePlanOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=PackagePlanInput,
        output_model=PackagePlanOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.plan_package.mock:handle",
        # everything built from the person's words is data: no tools. The ten groups and the feature questions are ours
        untrusted_inputs=(
            "app_name",
            "project_card",
            "user_words",
            "facts",
            "checklist",
            "people",
            "features",
            "not_included",
            "open_points",
            "look",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.plan_package",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
