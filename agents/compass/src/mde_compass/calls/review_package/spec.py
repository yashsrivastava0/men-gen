"""The ``cmp.review_package`` call spec (prompt 14, 3.5 and 3.6): the second reading: only the printed document goes in, what does not fit comes out."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CompassCallSpec
from mde_compass.calls.review_package.fallback import wire_fallback
from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput
from mde_compass.calls.review_package.validate import structural
from mde_compass.config import CALL_PROFILES, CallProfile
from mde_contracts.gateway import CallSpec

CALL_ID = "cmp.review_package"
_P = CALL_PROFILES.get(CALL_ID) or CallProfile(CALL_ID, "medium", 8000, "critic", "standard", 110.0)

SPEC: CompassCallSpec[PackageReviewInput, PackageReviewOutput] = CompassCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=PackageReviewInput,
        output_model=PackageReviewOutput,
        system_template="system.jinja",
        user_template="user.jinja",
        template_root=Path(__file__).parent,
        route=_P.route,
        reasoning_effort=_P.effort,
        max_output_tokens=_P.max_output_tokens,
        mock_handler="mde_compass.calls.review_package.mock:handle",
        # the document quotes the person: data, no tools
        untrusted_inputs=(
            "part_a",
            "part_b",
            "part_c",
            "part_d",
        ),
        cacheable=False,
        repair=True,
        fallback="compass.review_package",
    ),
    lane=_P.lane,
    timeout_s=_P.timeout_s,
    fallback=wire_fallback,
    validators=(structural,),
)
