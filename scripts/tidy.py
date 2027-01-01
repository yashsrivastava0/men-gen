"""Branches and worktrees that hold nothing which is not in ``main`` already.

Usage:  uv run python scripts/tidy.py [--yes] [--remote]      (or: just tidy)

It lists them. ``--yes`` removes the ones with nothing unsaved: the worktree folder, then its local branch. With
``--remote`` also the branches on GitHub whose every commit is in ``main`` (not possible from a cloud session: its
connection to GitHub refuses to delete a branch). Never touched: ``main``, ``feat/combined-work``, the branch you are
on, a worktree with changes that are not committed or that a process is using, a branch on GitHub that got a commit in
the last three days (a session may still be at work on it), and anything with a commit ``main`` lacks.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

from mde_core.paths import git_executable

ROOT = Path(__file__).resolve().parent.parent
KEPT = frozenset({"main", "feat/combined-work"})
TRUNK = "origin/main"
RECENT_DAYS = 3  # a branch on GitHub this young may belong to a session that is still at work


def git(*args: str, cwd: Path | None = None) -> tuple[int, str]:
    exe = git_executable()
    if exe is None:
        return 127, "git was not found on PATH"
    done = subprocess.run(
        [exe, *args], cwd=cwd or ROOT, capture_output=True, text=True, check=False
    )
    return done.returncode, (done.stdout or done.stderr).strip()


@dataclass(frozen=True)
class Tree:
    folder: Path
    branch: str  # "" when it stands on a commit without a branch
    head: str
    locked: bool


def worktrees() -> list[Tree]:
    found: list[Tree] = []
    for block in git("worktree", "list", "--porcelain")[1].split("\n\n"):
        facts: dict[str, str] = {}
        for line in block.splitlines():
            key, _, value = line.partition(" ")
            facts[key] = value
        if "worktree" in facts:
            branch = facts.get("branch", "").removeprefix("refs/heads/")
            found.append(
                Tree(Path(facts["worktree"]), branch, facts.get("HEAD", ""), "locked" in facts)
            )
    return found


def missing_in_trunk(commit: str) -> int:
    """How many commits ``main`` on GitHub does not have; -1 when it cannot be told."""
    code, out = git("rev-list", "--count", commit, f"^{TRUNK}")
    return int(out) if code == 0 and out.isdigit() else -1


def age_days(ref: str) -> float:
    code, out = git("log", "-1", "--format=%ct", ref)
    return (time.time() - int(out)) / 86_400 if code == 0 and out.isdigit() else 0.0


def used_by(folder: Path) -> bool:
    """A process works in the folder (a session, an agent, an editor's language server)."""
    sys.path.insert(0, str(ROOT))
    from scripts.ram import is_inside, read_processes, working_folders

    places = working_folders(list(read_processes()))
    return any(is_inside(place, str(folder)) for place in places.values())


def why_kept(tree: Tree) -> str:
    """Empty when the worktree can go."""
    if tree.folder == worktrees()[0].folder:
        return "the main checkout"
    if not tree.folder.is_dir():
        return ""
    if tree.locked:
        return "locked"
    if git("status", "--porcelain", cwd=tree.folder)[1]:
        return "has changes that are not committed"
    behind = missing_in_trunk(tree.head)
    if behind:
        return f"has {behind} commit(s) that main lacks" if behind > 0 else "cannot be compared"
    return "a process is using it" if used_by(tree.folder) else ""


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Branches and worktrees that are fully in main")
    parser.add_argument("--yes", action="store_true", help="remove the ones with nothing unsaved")
    parser.add_argument("--remote", action="store_true", help="also look at the branches on GitHub")
    args = parser.parse_args(argv)
    code, out = git("fetch", "--quiet", "origin", "main")
    if code != 0:
        print(f"GitHub did not answer, so nothing can be compared:\n{out}", file=sys.stderr)
        return 1

    trees = worktrees()
    current = git("branch", "--show-current")[1]
    failed = 0

    def remove(what: str, *command: str) -> bool:
        nonlocal failed
        if not args.yes:
            print(f"  can go  {what}")
            return False
        code, out = git(*command)
        failed += code != 0
        print(f"  {'removed' if code == 0 else 'FAILED '} {what}{'' if code == 0 else ': ' + out}")
        return code == 0

    print("Worktrees:")
    gone: set[str] = set()
    for tree in trees[1:]:
        name = f"{tree.folder} ({tree.branch or tree.head[:8]})"
        if why := why_kept(tree):
            print(f"  kept    {name}: {why}")
        elif remove(name, "worktree", "remove", str(tree.folder)) or not args.yes:
            gone.add(tree.branch)
    busy = {t.branch for t in trees} - gone | KEPT | {current}

    print("Local branches:")
    for name in git("for-each-ref", "--format=%(refname:short)", "refs/heads")[1].splitlines():
        behind = missing_in_trunk(f"refs/heads/{name}")
        if name in busy:
            print(f"  kept    {name}{'' if name in KEPT else ': in use'}")
        elif behind:
            print(f"  kept    {name}: has {behind} commit(s) that main lacks")
        else:
            remove(name, "branch", "-D", name)  # checked above against main on GitHub

    if args.remote:
        print("Branches on GitHub:")
        git("fetch", "--quiet", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*")
        refs = git("for-each-ref", "--format=%(refname:lstrip=3)", "refs/remotes/origin")[1]
        for name in refs.splitlines():
            if name == "HEAD":
                continue
            behind = missing_in_trunk(f"refs/remotes/origin/{name}")
            if name in KEPT:
                print(f"  kept    {name}")
            elif behind:
                print(f"  kept    {name}: has {behind} commit(s) that main lacks")
            elif age_days(f"refs/remotes/origin/{name}") < RECENT_DAYS:
                print(f"  kept    {name}: worked on in the last {RECENT_DAYS} days")
            else:
                # the lease: only if it is still the commit that was compared
                head = git("rev-parse", f"refs/remotes/origin/{name}")[1]
                remove(
                    f"{name} on GitHub",
                    "push",
                    "origin",
                    f"--force-with-lease={name}:{head}",
                    f":{name}",
                )
    if not args.yes:
        print("Nothing was removed. Run it again with --yes to remove what can go.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
