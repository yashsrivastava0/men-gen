"""Named edge-case scenarios (``SB-<ID>``): YAML scripts run against the real Service in mock mode.

A scenario marked ``known_issue: BUG-n`` is a strict xfail: the product behaviour is wrong today, the script says
what should happen, and it fails the build when the bug is fixed (remove the mark then).
"""

from __future__ import annotations

from pathlib import Path

import pytest
import yaml

from mde_compass.scenarios import Scenario, load_scenario, run_scenario

DATA = Path(__file__).parent / "data"

# Scripts of the one-card-at-a-time engine, deleted with it (D-521): what they asserted was that engine's own cards.
GONE = {"DC-03", "DC-05", "DC-12", "IV-06"}


def _marks(scn: Scenario) -> list[pytest.MarkDecorator]:
    if not scn.known_issue:
        return []
    return [pytest.mark.xfail(strict=True, reason=f"{scn.known_issue}: {scn.known_issue_note}")]


def _params(prefix: str = "SB-") -> list[object]:
    out: list[object] = []
    for path in sorted(DATA.glob(f"{prefix}*.yaml")):
        scn = load_scenario(path)
        out.append(pytest.param(scn, id=scn.id, marks=_marks(scn)))
    return out


@pytest.mark.parametrize("scn", _params())
async def test_scenario(scn: Scenario) -> None:
    result = await run_scenario(scn)  # a provider fixture, if there is one, is loaded here
    result.raise_if_failed()


def test_every_named_scenario_is_implemented_or_deferred() -> None:
    wanted = {
        *(f"IN-{n:02d}" for n in (6, 11, 12, 13)),
        *(f"IV-{n:02d}" for n in range(1, 12)),
        *(f"DC-{n:02d}" for n in range(1, 15)),
    }
    have = {p.stem.removeprefix("SB-") for p in DATA.glob("SB-*.yaml")}
    deferred = {d["id"] for d in yaml.safe_load((DATA / "DEFERRED.yaml").read_text())["deferred"]}
    wanted -= GONE
    assert wanted <= have, f"missing scenario files: {sorted(wanted - have)}"
    assert {
        "IN-01",
        "IN-02",
        "IN-04",
        "IN-05",
        "IN-07",
        "IN-08",
    } <= deferred
    assert not (deferred & have), "a deferred id also has a scenario file"
    # IN-10 (private links), IN-14 (corrupt files) and IN-15 (duplicates) are exercised against the real
    # service in test_intake_flow.py, not by a YAML script (the runner has no upload step yet).
    flow = (Path(__file__).parent / "test_intake_flow.py").read_text()
    for needle in ("private_link_is_refused", "corrupt_file_is_reported", "same_file_twice"):
        assert needle in flow, needle
