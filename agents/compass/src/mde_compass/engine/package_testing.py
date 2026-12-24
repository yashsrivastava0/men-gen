"""What the tests of the complete package share: the worked example, a small and a larger talk, ports in mock mode.
Imported by tests only."""

from __future__ import annotations

from pathlib import Path

from mde_compass.calls.base import CallRunner
from mde_compass.calls.registry import all_specs, build_ports
from mde_compass.calls.testing import make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, UserWords
from mde_compass.engine.package_build import PackageBuild, build_package
from mde_compass.engine.package_checks import FeatureDecision
from mde_compass.engine.package_frame import KnownPerson, PackageInputs
from mde_compass.engine.ports import Ports, TurnContext

CTX = TurnContext(session_id="ses_1", tenant_id="ten_1")
EXAMPLE = Path(__file__).parents[3] / "tests/fixtures/package_example.json"


def example() -> AppPackage:
    return AppPackage.model_validate_json(EXAMPLE.read_text(encoding="utf-8"))


def mock_ports() -> Ports:
    """Every call through the real gateway pipeline, answered by the mock handlers."""
    return build_ports(CallRunner(make_client(all_specs())), load_catalog())


def small_talk() -> PackageInputs:
    """Six options of a feature card, three of them first, one refused, two for later."""
    said = [
        ("", "An app where parents of one school swap outgrown clothes."),
        ("Which parts first?", "Keep the list. No prices, nobody pays. Maybe a calendar later."),
        ("How long is something kept for somebody?", "Three days"),
        ("Who may join?", "Parents with a child at our school, we know each other from the gate."),
        ("Which colours?", "Our school blue please"),
    ]
    words = tuple(
        UserWords(id=f"WRD-{n:03d}", asked=asked, answer=answer)
        for n, (asked, answer) in enumerate(said, 1)
    )
    first, no, later = ("WRD-001", "WRD-002"), ("WRD-002",), ("WRD-002",)
    return PackageInputs(
        project_card="Parents of one school swap clothes their children have outgrown.",
        user_words=words,
        look_words=frozenset({"WRD-005"}),
        people=(KnownPerson("Parent", "give and get clothes"),),
        features=(
            FeatureDecision("List of clothes", group="main_thing", from_user=True, words=first),
            FeatureDecision(
                "Keep it for me", group="between_people", from_user=True, words=("WRD-003",)
            ),
            FeatureDecision("Paying", decision="no", group="money", from_user=True, words=no),
            FeatureDecision(
                "Calendar", decision="later", group="own_profile", from_user=True, words=later
            ),
            FeatureDecision("Messages when somebody asks", group="messages"),
            FeatureDecision("Star ratings", decision="later", group="safety"),
        ),
    )


def larger_talk(features: int = 22) -> PackageInputs:
    """Enough features in all ten groups for an app of the middle size, three kinds of person."""
    groups = package_groups().ids
    words = (UserWords(id="WRD-001", answer="Many small things for one neighbourhood"),)
    names = ("lamp", "ladder", "garden", "table", "bench", "letter", "window", "basket", "bridge")
    return PackageInputs(
        project_card="Neighbours share things and help each other.",
        user_words=words,
        people=(KnownPerson("Neighbour"), KnownPerson("Helper"), KnownPerson("Caretaker")),
        features=tuple(
            FeatureDecision(
                f"{names[n % len(names)].title()} corner {n}",
                group=groups[n % len(groups)],
                from_user=n % 2 == 0,
                words=("WRD-001",) if n % 2 == 0 else (),
            )
            for n in range(features)
        ),
    )


async def build_mock(inputs: PackageInputs, ids: IdLedger | None = None) -> PackageBuild:
    return await build_package(
        mock_ports(), CTX, inputs, ids=ids if ids is not None else IdLedger(), max_parallel=4
    )


__all__ = ["CTX", "build_mock", "example", "larger_talk", "mock_ports", "small_talk"]
