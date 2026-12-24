"""Mock handler of ``cmp.review_package``: the deterministic floor, so whole talks run offline. It calls no model."""

from __future__ import annotations

from mde_compass.calls.review_package.fallback import wire_fallback
from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput


def handle(inp: PackageReviewInput) -> PackageReviewOutput:
    return wire_fallback(inp)
