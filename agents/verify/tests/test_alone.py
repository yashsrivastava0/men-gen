"""``python -m mde_verify_agent``: Verify alone, in practice mode, through the real gateway with its mock provider."""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
import structlog
from verify_support.book_sample import MAIN, sample

from mde_core.errors import BudgetExceeded
from mde_spec_core.book import RECORDS_FILE, dumps
from mde_spec_core.verify_port import BookReview
from mde_verify_agent.__main__ import (
    EXIT_NOT_CHECKED,
    EXIT_OK,
    EXIT_USAGE,
    FIELD_CHARS,
    check,
    find_book,
    main,
)


@pytest.fixture(autouse=True)
def _practice(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("LLM_MODE", "mock")
    before, root = structlog.get_config(), logging.getLogger()
    handlers, level = root.handlers[:], root.level
    yield
    # main() sends the log of the whole process to this test's stderr, which is closed when the test ends
    structlog.configure(**before)
    root.handlers[:] = handlers
    root.setLevel(level)


def _write(folder: Path, book: Any) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / RECORDS_FILE).write_text(dumps(book), encoding="utf-8")
    return folder


def test_a_good_book_has_no_finding_and_is_not_changed(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    folder = _write(tmp_path / "book", sample())
    before = (folder / RECORDS_FILE).read_bytes()
    assert main([str(folder)]) == EXIT_OK
    said = capsys.readouterr().out
    assert "Mode: practice" in said and "No model reads the book" in said
    assert "Nothing found." in said and "Cost: USD 0.0000" in said
    assert (folder / RECORDS_FILE).read_bytes() == before
    assert [p.name for p in folder.iterdir()] == [RECORDS_FILE]


def test_what_code_sees_is_printed_and_written(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    book = sample()
    book.character.must_hold = [x for x in book.character.must_hold if MAIN not in x]
    book.works[0].actions[0].does = "Opens."
    run = tmp_path / "run_1"
    _write(run / "book", book)
    out = tmp_path / "reports" / "review.json"
    assert main([str(run), "--out", str(out)]) == EXIT_OK
    said = capsys.readouterr().out
    assert "The person chose it and the book lost it (1)" in said and MAIN in said
    assert f"{book.works[0].id}, what it does [thin]: " in said
    found = BookReview.model_validate(json.loads(out.read_text(encoding="utf-8")))
    assert len(found.hold) == 1 and [n.source for n in found.notes] == ["thin"]


def test_no_book_or_another_file_is_said_in_plain_words(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main([str(tmp_path)]) == EXIT_USAGE
    assert "no records.json there" in capsys.readouterr().err
    (tmp_path / RECORDS_FILE).write_text('{"meta": 1}', encoding="utf-8")
    assert main([str(tmp_path)]) == EXIT_USAGE
    assert "not in the form Spec writes" in capsys.readouterr().err


def test_the_book_is_found_in_a_folder_a_run_and_by_its_file(tmp_path: Path) -> None:
    file = _write(tmp_path / "run" / "book", sample()) / RECORDS_FILE
    assert find_book(tmp_path / "run") == find_book(file.parent) == find_book(file) == file
    assert find_book(tmp_path) is None


async def test_a_call_that_fails_or_is_too_long_is_said_as_not_checked() -> None:
    class Refuses:
        async def run(self, *_: Any) -> Any:
            raise BudgetExceeded("the limit is reached")

    found, ask = await check(sample(), Refuses())  # type: ignore[arg-type]
    assert found.not_checked and len(ask.failed) == len(found.not_checked)
    assert "the limit is reached" in ask.failed[0] and ask.cost_micros == 0

    book = sample()
    book.works[0].actions[0].does = "x" * (FIELD_CHARS + 1)
    found, ask = await check(book, Refuses())  # type: ignore[arg-type]
    assert any("too long to send" in x for x in ask.failed)


def test_a_question_without_an_answer_ends_with_its_own_number(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    from mde_verify_agent import __main__ as alone

    class Refuses:
        async def run(self, *_: Any) -> Any:
            raise BudgetExceeded("the limit is reached")

    monkeypatch.setattr(alone, "gateway", lambda _settings: Refuses())
    assert main([str(_write(tmp_path / "book", sample()))]) == EXIT_NOT_CHECKED
    said = capsys.readouterr().out
    assert "Not checked, because the call failed" in said and "the limit is reached" in said
