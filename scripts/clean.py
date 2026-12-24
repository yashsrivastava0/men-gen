"""Remove caches and build output from the checkout, and nothing else (D-259).

Usage:  uv run python scripts/clean.py [--dry-run] [--web]      (or: just clean)

Removed: the tool caches (``.cache/`` at the root, ``__pycache__``, ``.pytest_cache``,
``.ruff_cache``, ``.hypothesis``, ``.import_linter_cache``, ``.mypy_cache``, ``htmlcov``), stray
``*.pyc``/``*.pyo``/``*.tsbuildinfo`` files and operating-system litter (``.DS_Store``,
``Thumbs.db``, ``.coverage``). With ``--web`` also the website's build output in ``apps/web/app``
(``build``, ``.react-router``, ``test-results``, ``playwright-report``, ``shots``), all of which
``pnpm build``, ``pnpm typecheck``, the browser tests and ``pnpm shoot`` make again.

Never touched: anything git tracks, ``.git``, ``.venv``, ``node_modules``, the root ``data/``
(runtime: Postgres, budget ledger, hand-off repos) and every ``.runtime/`` (agents' runs and spend
records). If git cannot list the tracked files, nothing is removed.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

from mde_core.paths import git_executable

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIRS = frozenset(
    {
        "__pycache__",
        ".pytest_cache",
        ".ruff_cache",
        ".hypothesis",
        ".import_linter_cache",
        ".mypy_cache",
        "htmlcov",
    }
)
CACHE_FILES = frozenset({".DS_Store", "Thumbs.db", ".coverage"})
CACHE_SUFFIXES = (".pyc", ".pyo", ".tsbuildinfo")
ROOT_CACHE = ".cache"
WEB_APP = "apps/web/app"
WEB_OUTPUT = ("build", ".react-router", "test-results", "playwright-report", "shots")
NEVER_ENTER = frozenset({".git", ".venv", "node_modules", ".runtime"})
NEVER_ENTER_AT_ROOT = frozenset({"data"})


def tracked_paths(root: Path) -> set[str]:
    """Every path git tracks, relative and with forward slashes."""
    git = git_executable()
    if git is None:
        raise SystemExit("clean: git was not found on PATH; nothing was removed")
    out = subprocess.run(
        [git, "ls-files", "-z"], cwd=root, capture_output=True, check=True
    ).stdout.decode("utf-8")
    return {p for p in out.split("\0") if p}


def _holds_tracked(rel: str, tracked: set[str], tracked_dirs: set[str]) -> bool:
    return rel in tracked or rel in tracked_dirs


def find_targets(root: Path, tracked: set[str], *, web: bool = False) -> list[Path]:
    """The cache and build paths under ``root`` that may go, outermost first."""
    tracked_dirs = {"/".join(p.split("/")[:i]) for p in tracked for i in range(1, p.count("/") + 1)}
    targets: list[Path] = []

    def keep_or_take(path: Path) -> None:
        rel = path.relative_to(root).as_posix()
        if not _holds_tracked(rel, tracked, tracked_dirs):
            targets.append(path)

    if (root / ROOT_CACHE).exists():
        keep_or_take(root / ROOT_CACHE)
    if web:
        for name in WEB_OUTPUT:
            if (root / WEB_APP / name).exists():
                keep_or_take(root / WEB_APP / name)
    taken = set(targets)
    for here, dirs, files in os.walk(root):
        base = Path(here)
        keep: list[str] = []
        for name in dirs:
            path = base / name
            if name in NEVER_ENTER or path in taken:
                continue
            if base == root and (name in NEVER_ENTER_AT_ROOT or name == ROOT_CACHE):
                continue
            if name in CACHE_DIRS:
                keep_or_take(path)
                continue
            keep.append(name)
        dirs[:] = keep
        for name in files:
            if name in CACHE_FILES or name.endswith(CACHE_SUFFIXES):
                keep_or_take(base / name)
    return targets


def _size(path: Path) -> int:
    if path.is_file() or path.is_symlink():
        return path.lstat().st_size
    return sum(p.lstat().st_size for p in path.rglob("*") if p.is_file() and not p.is_symlink())


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Remove caches and build output, nothing else.")
    ap.add_argument("--dry-run", action="store_true", help="list what would go, remove nothing")
    ap.add_argument("--web", action="store_true", help="also the website's build output")
    args = ap.parse_args(argv)
    targets = find_targets(ROOT, tracked_paths(ROOT), web=args.web)
    total = 0
    for path in targets:
        total += _size(path)
        print(("would remove " if args.dry_run else "removed ") + path.relative_to(ROOT).as_posix())
        if not args.dry_run:
            if path.is_dir() and not path.is_symlink():
                shutil.rmtree(path)
            else:
                path.unlink()
    verb = "would free" if args.dry_run else "freed"
    print(f"clean: {len(targets)} path(s), {verb} {total / 1_048_576:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
