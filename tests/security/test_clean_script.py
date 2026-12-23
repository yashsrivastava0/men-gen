"""``scripts/clean.py`` removes caches and build output and never anything else (D-259)."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import ModuleType

ROOT = Path(__file__).resolve().parents[2]


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("clean_under_test", ROOT / "scripts" / "clean.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _touch(root: Path, rel: str) -> None:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("x", encoding="utf-8")


def _tree(tmp_path: Path) -> None:
    for rel in (
        # caches and litter: these go
        ".cache/pytest/v/cache/nodeids",
        "packages/core/src/mde_core/__pycache__/ids.cpython-313.pyc",
        "tests/__pycache__/conftest.cpython-313.pyc",
        ".hypothesis/examples/abc",
        ".pytest_cache/README.md",
        ".ruff_cache/0.17/x",
        ".import_linter_cache/x.data.json",
        "agents/.DS_Store",
        "scripts/stray.pyc",
        "apps/web/app/build/client/index.html",
        "apps/web/app/.react-router/types/x.ts",
        "apps/web/app/shots/home.png",
        # needed or tracked: these stay
        "README.md",
        "docs/spec-agent/outputs/run/pack/build/build-plan.json",
        "packages/tracked/__pycache__/kept.pyc",
        ".venv/lib/python3.13/site-packages/x/__pycache__/x.pyc",
        "apps/web/app/node_modules/pkg/.DS_Store",
        "data/pg/postgresql.conf",
        "data/__pycache__/runtime.pyc",
        "agents/spec/.runtime/spend-record.json",
        "agents/spec/.runtime/__pycache__/x.pyc",
        ".git/config",
    ):
        _touch(tmp_path, rel)


TRACKED = {
    "README.md",
    "docs/spec-agent/outputs/run/pack/build/build-plan.json",
    "packages/tracked/__pycache__/kept.pyc",
}


def _rels(paths: list[Path], root: Path) -> set[str]:
    return {p.relative_to(root).as_posix() for p in paths}


def test_caches_go_and_needed_or_tracked_paths_stay(tmp_path: Path) -> None:
    clean = _load()
    _tree(tmp_path)
    found = _rels(clean.find_targets(tmp_path, TRACKED), tmp_path)
    assert found == {
        ".cache",
        "packages/core/src/mde_core/__pycache__",
        "tests/__pycache__",
        ".hypothesis",
        ".pytest_cache",
        ".ruff_cache",
        ".import_linter_cache",
        "agents/.DS_Store",
        "scripts/stray.pyc",
    }


def test_website_output_goes_only_with_the_web_flag(tmp_path: Path) -> None:
    clean = _load()
    _tree(tmp_path)
    plain = _rels(clean.find_targets(tmp_path, TRACKED), tmp_path)
    web = _rels(clean.find_targets(tmp_path, TRACKED, web=True), tmp_path)
    added = {"apps/web/app/build", "apps/web/app/.react-router", "apps/web/app/shots"}
    assert not (plain & added)
    assert web - plain == added
    assert not any("node_modules" in rel for rel in web)


def test_a_folder_that_holds_a_tracked_file_is_never_removed(tmp_path: Path) -> None:
    clean = _load()
    _touch(tmp_path, ".hypothesis/tracked-on-purpose.txt")
    found = _rels(clean.find_targets(tmp_path, {".hypothesis/tracked-on-purpose.txt"}), tmp_path)
    assert ".hypothesis" not in found


def test_the_script_has_no_bare_git_and_honours_dry_run() -> None:
    source = (ROOT / "scripts" / "clean.py").read_text(encoding="utf-8")
    assert '["git"' not in source, "use mde_core.paths.git_executable, never a bare 'git'"
    assert "--dry-run" in source
