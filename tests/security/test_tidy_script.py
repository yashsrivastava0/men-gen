"""``just tidy`` removes only what ``main`` on GitHub already has (D-530). Played in throwaway repositories."""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

from scripts import tidy


def _git(folder: Path, *args: str) -> str:
    who = ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]
    return subprocess.run(
        ["git", *who, *args], cwd=folder, capture_output=True, text=True, check=True
    ).stdout.strip()


def _commit(folder: Path, name: str) -> None:
    (folder / name).write_text(name, encoding="utf-8")
    _git(folder, "add", name)
    _git(folder, "commit", "-q", "-m", name)


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    hub, here = tmp_path / "hub.git", tmp_path / "here"
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(hub)], check=True)
    subprocess.run(["git", "init", "-q", "-b", "main", str(here)], check=True)
    _git(here, "remote", "add", "origin", str(hub))
    _commit(here, "one")
    _git(here, "push", "-q", "origin", "main")
    for name in ("done", "unsaved", "ahead", "used"):
        _git(here, "worktree", "add", "-q", "-b", name, str(tmp_path / name))
    (tmp_path / "unsaved" / "note").write_text("not committed", encoding="utf-8")
    _commit(tmp_path / "ahead", "two")
    _git(here, "branch", "old")
    _git(here, "branch", "feat/combined-work")
    _git(here, "push", "-q", "origin", "done", "ahead", "feat/combined-work")
    monkeypatch.setattr(tidy, "ROOT", here)
    monkeypatch.setattr(tidy, "RECENT_DAYS", 0)
    monkeypatch.setattr(tidy, "used_by", lambda folder: folder.name == "used")
    return here


def _branches(folder: Path) -> set[str]:
    return set(_git(folder, "for-each-ref", "--format=%(refname:short)", "refs/heads").splitlines())


def test_it_only_lists_unless_told(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    before = _branches(repo)
    assert tidy.main(["--remote"]) == 0
    out = capsys.readouterr().out
    assert "can go  old" in out
    assert "can go  done on GitHub" in out
    assert "ahead: has 1 commit(s) that main lacks" in out
    assert _branches(repo) == before
    assert (repo.parent / "done").is_dir()


def test_yes_removes_only_what_main_has(repo: Path) -> None:
    assert tidy.main(["--yes", "--remote"]) == 0
    assert _branches(repo) == {"main", "feat/combined-work", "ahead", "unsaved", "used"}
    assert not (repo.parent / "done").exists()
    assert (repo.parent / "unsaved" / "note").is_file()
    assert _branches(repo.parent / "hub.git") == {"main", "feat/combined-work", "ahead"}


def test_a_branch_somebody_may_be_working_on_stays(
    repo: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(tidy, "RECENT_DAYS", 3)
    assert tidy.main(["--yes", "--remote"]) == 0
    assert "done" in _branches(repo.parent / "hub.git")


def test_without_github_nothing_happens(repo: Path) -> None:
    _git(repo, "remote", "set-url", "origin", str(repo.parent / "nowhere.git"))
    before = _branches(repo)
    assert tidy.main(["--yes"]) == 1
    assert _branches(repo) == before
