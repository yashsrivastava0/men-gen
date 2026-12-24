"""Only a proposal that cannot be shown at all is refused. Everything smaller (a wrong area, a long name, a repeated or a
refused line, a "your words" without the words) is mended by ``engine/feature_card``."""

from __future__ import annotations

from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput

FEWEST = 8
FEWEST_IF_UNKNOWN = 4  # nothing is known about the app: a long list would only be made up


def structural(inp: FeaturesInput, out: FeaturesOutput) -> list[str]:
    lines = [f for g in out.groups for f in g.features if f.name.strip()]
    errors: list[str] = []
    if len(lines) < (FEWEST_IF_UNKNOWN if inp.few else FEWEST):
        wanted = "6 to 10" if inp.few else "12 to 25"
        errors.append(f"only {len(lines)} features: go through all ten areas, {wanted} lines")
    if lines and not any(f.choice == "first" for f in lines):
        errors.append("no line is chosen for the first version")
    return errors
