"""``just check`` finds the tests a change needs and the parts GitHub has to run (D-526)."""

from __future__ import annotations

import pytest
import yaml

from scripts import check

FILES = [
    f
    for f in check.git("ls-files", "-z", "-co", "--exclude-standard")
    if (check.ROOT / f).is_file()
]


@pytest.mark.parametrize(
    ("changed", "wanted", "at_most"),
    [
        (
            "agents/compass/src/mde_compass/calls/make_variants/spec.py",
            "agents/compass/tests/calls/make_variants/test_make_variants.py",
            8,
        ),
        ("harness/src/trial/build-web.ts", "harness/tests/unit/compose/compose.test.ts", 60),
        ("harness/config/settings.yaml", "harness/tests/unit/config/config.test.ts", 400),
    ],
)
def test_near_tests_are_found_and_they_are_few(changed: str, wanted: str, at_most: int) -> None:
    near = check.near_tests([changed], FILES)
    assert wanted in near
    assert len(near) <= at_most


def test_every_file_has_one_part_and_the_longest_folder_wins() -> None:
    assert check.part_of("packages/spec-core/src/x.py") == "spec-core"
    assert check.part_of("packages/core/src/x.py") == "shared"
    assert check.part_of("evals/spec_book/run.py") == "spec"
    assert check.part_of("apps/web/app/app/root.tsx") == "web"
    assert check.part_of("docs/README.md") == "repo"


def test_every_test_folder_belongs_to_a_part_that_runs_it() -> None:
    """A test file no part runs would never run anywhere: GitHub goes by these parts too."""
    run = [*check.REPO_TESTS, *(f for p in check.PARTS.values() for f in p.folders if f)]
    lost = [
        f
        for f in FILES
        if check.is_test(f)
        and not f.startswith(("tests/live/", "harness/template/"))
        and not any(f.startswith(folder + "/") for folder in run)
    ]
    assert not lost


def test_a_shared_change_runs_every_python_part_and_not_the_harness() -> None:
    parts = check.parts_of(["packages/core/src/mde_core/clock.py"])
    assert {"compass", "research", "spec", "verify", "spec-core", "shared"} == set(parts)
    assert check.parts_of(["harness/src/core/ids.ts"]) == ["harness"]
    assert "compass" in check.parts_of(["uv.lock"])


def test_github_knows_every_part() -> None:
    workflow = yaml.safe_load((check.ROOT / ".github/workflows/ci.yml").read_text("utf-8"))
    jobs = workflow["jobs"]
    assert "check.py --list-parts" in str(jobs["what"])
    assert "scripts/check.py ${{ matrix.part }}" in str(jobs["part"])
