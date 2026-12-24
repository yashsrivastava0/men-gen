"""Structural check on the second reading. An empty list is a good answer; a finding without a text is not one."""

from __future__ import annotations

from mde_compass.calls.review_package.schema import PackageReviewInput, PackageReviewOutput


def structural(inp: PackageReviewInput, out: PackageReviewOutput) -> list[str]:
    del inp
    if any(not f.text.strip() for f in out.findings):
        return ["a finding without a text"]
    return []
