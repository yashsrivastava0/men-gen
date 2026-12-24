"""The ``cmp.write_package`` call spec (prompt 14, 3.5 and 3.6): one slice of the complete package, a repair or an edit of one."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.write_package.fallback import wire_fallback
from mde_compass.calls.write_package.schema import PackageSliceInput, PackageSliceOutput
from mde_compass.calls.write_package.validate import structural
from mde_compass.config import CALL_PROFILES, CallProfile
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.write_package"
_P = CALL_PROFILES.get(CALL_ID) or CallProfile(CALL_ID, "low", 9000, "writer", "standard", 110.0)

SPEC: CompassCallSpec[PackageSliceInput, PackageSliceOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=4,
        input_model=PackageSliceInput,
        output_model=PackageSliceOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.write_package.mock:handle",
        # the person's words and what was written from them are data: no tools
        untrusted_inputs=(
            "project_card",
            "user_words",
            "facts",
            "plan",
            "buttons",
            "one_way",
            "not_included",
            "rules",
            "switches",
            "features",
            "screens",
            "things",
            "people",
            "paths",
            "ways",
            "look",
            "current",
            "request",
            "issues",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.write_package",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
