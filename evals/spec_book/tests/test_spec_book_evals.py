"""The evals of the build book: numbers, the judge with answers from files, the small cases, the planted faults."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import pytest

from evals.spec_book import mock_inputs, planted
from evals.spec_book.cases import build, grade
from evals.spec_book.cases.__main__ import main as cases_main
from evals.spec_book.judge_book.run import judge, sample
from evals.spec_book.judge_book.schema import CRITERIA
from evals.spec_book.measure import measure, table
from evals.spec_book.save_looks import looks_files
from mde_compass_intake.book_package import read_book_package
from mde_spec_agent.service import run_to_end
from mde_spec_core.book import loads

APPENDIX = planted.GOOD


@pytest.fixture
def runs(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("SPEC_DATA_DIR", str(tmp_path / "spec"))
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "no-research"))

    def run(export: dict, name: str) -> Path:
        path = tmp_path / f"{name}.json"
        path.write_text(json.dumps(export), encoding="utf-8")
        return Path(run_to_end(path, offline=True)["run_dir"])

    return run


def test_two_offline_books_are_measured(runs):
    one = measure(runs(mock_inputs.small(), "one"))
    two = measure(runs(mock_inputs.big(12), "two"))
    assert one["screens"] == 6 and two["screens"] == 12
    assert one["label"] == "MOCK" and one["calls"]["calls"] > 0
    assert 0.99 < sum(one["origin_share"].values()) < 1.01
    assert "answered_first_five" in table(two) and one["pages"] > 0


def test_all_looks_of_a_finished_run_can_be_saved(runs):
    """The book of an approved run shows one look; whoever compares apps wants to see all of them."""
    files = looks_files(runs(mock_inputs.small(), "one"))
    assert {"character.md", "look-1.md", "look-2.md", "look-3.md"} <= set(files)
    assert not any(name.startswith("looks/") for name in files)


def test_the_judge_reads_a_sample_and_takes_its_answer_from_a_file(tmp_path: Path):
    book = loads(APPENDIX.read_text(encoding="utf-8"))
    given = sample(book)
    assert "SCR-003" in given.sample and "SCR-003.send_order" in given.numbers
    work = tmp_path / "judge"
    first = asyncio.run(judge(book, answers=work))
    assert first["pending"]
    rows = [{"criterion": c, "score": 0.8, "passed": True, "reason": "fine", "records": []} for c in CRITERIA]  # fmt: skip
    (work / "answers" / f"{first['pending']}.json").write_text(json.dumps({"verdicts": rows}), encoding="utf-8")  # fmt: skip
    second = asyncio.run(judge(book, answers=work))
    assert [v["criterion"] for v in second["verdicts"]] == list(CRITERIA) and not second["errors"]


def test_the_judge_gets_one_of_every_kind_and_the_whole_text(runs, tmp_path: Path):
    """One long sheet pushed calls, messages and looks out of the sample, and the gateway cut the rest without a word:
    the judge then counted them as missing from the book."""
    from mde_spec_core.book.works import Decision

    book = loads((runs(mock_inputs.big(12), "two") / "book" / "records.json").read_text(encoding="utf-8"))  # fmt: skip
    long = "What stands there. " * 60
    many = [Decision(id=f"DEC-{900 + n}", question=long, decision=long, about=[book.works[0].id]) for n in range(10)]  # fmt: skip
    book = book.model_copy(update={"decisions": many})
    given = sample(book)
    kinds = ("screen sheets", "rules", "server calls", "routes", "messages", "things", "paths", "character", "looks", "layouts")  # fmt: skip
    assert [k for k in kinds if f"== {k}\n" not in given.sample] == [] and len(
        given.sample
    ) > 40_000
    first = asyncio.run(judge(book, answers=tmp_path / "judge"))
    asked = (tmp_path / "judge" / "requests" / f"{first['pending']}.md").read_text(encoding="utf-8")
    assert "[truncated]" not in asked and given.sample.strip()[-200:] in asked


def test_without_a_model_nothing_is_judged():
    book = loads(APPENDIX.read_text(encoding="utf-8"))
    got = asyncio.run(judge(book))
    assert all(v["score"] == 0 and "not judged" in v["reason"] for v in got["verdicts"])


def test_about_twenty_cases_of_different_apps_open_with_the_real_reader():
    cases = build.load()
    assert len(cases) >= 20 and len({c["from"] for c in cases}) == len(cases)
    for case in cases:
        package = read_book_package(build.export(case)["brief"])
        assert package is not None and package.screens, case["id"]


def test_appendix_a_is_a_good_answer_of_case_one_and_runs_compare(tmp_path: Path, capsys):
    good, poor = tmp_path / "good", tmp_path / "poor"
    for folder in (good, poor):
        folder.mkdir()
    (good / "c01.json").write_text(APPENDIX.read_text(encoding="utf-8"), encoding="utf-8")
    (poor / "c01.json").write_text(json.dumps({"text": "Send order, delivery at 9"}), encoding="utf-8")  # fmt: skip
    case = build.load()[0]
    result = grade.grade(case, grade.answer_of(good, case))
    assert result["good"], result
    bad = grade.grade(case, grade.answer_of(poor, case))
    assert bad["forbidden"] == ["delivery"] and not bad["good"]
    assert cases_main(["compare", str(good), str(poor)]) == 1
    said = capsys.readouterr().out
    assert "c01 words worse" in said and "c02 words same" in said
    assert grade.compare({"a": result}, {"a": result}) == [f"a {n} same ({result[n][0] if n != 'forbidden' else 0} -> {result[n][0] if n != 'forbidden' else 0})" for n in (*grade.COUNTS, "forbidden")]  # fmt: skip


def test_the_planted_faults_that_have_their_check_are_found():
    rows = {f.check: found for f, found, _ in planted.run(loads(APPENDIX.read_text(encoding="utf-8")))}  # fmt: skip
    assert len(planted.FAULTS) == 16
    for check in (3, 8, 10, 11, 12, 14, 15, 17):
        assert rows[check], check


def test_an_answer_to_an_earlier_wording_is_taken_over_and_noted(tmp_path: Path) -> None:
    """The same call, the same material, another prompt: the answer stays. Other material: it does not."""
    from evals.spec_book.stand_in import carry

    requests, answers = tmp_path / "requests", tmp_path / "answers"
    requests.mkdir(), answers.mkdir()

    def ask(stem: str, prompt: str, material: str) -> None:
        text = f"# SYSTEM\n\n{prompt}\n\n# USER\n\n{material}\n\n# OUTPUT JSON SCHEMA\n\n{{}}\n"
        (requests / f"{stem}.md").write_text(text, encoding="utf-8")

    ask("spec.book.loosen-main-1", "old", "the lines of SCR-001")
    ask("spec.book.loosen-main-2", "new", "the lines of SCR-001")
    ask("spec.book.loosen-main-3", "new", "the lines of SCR-002")
    empty = '{"kinds": [], "facts": [], "forms": [], "not_needed": []}'
    (answers / "spec.book.loosen-main-1.json").write_text(empty, encoding="utf-8")
    (tmp_path / "pending.txt").write_text("spec.book.loosen-main-2\nspec.book.loosen-main-3\n")
    assert len(carry(tmp_path)) == 1 and carry(tmp_path) == []
    assert {p.stem[-1] for p in answers.glob("*.json")} == {"1", "2"}
    assert "loosen-main-2 takes the answer of" in (tmp_path / "carried.txt").read_text()
    # two open questions about the same material: nobody knows whose answer the old one is
    ask("spec.book.loosen-main-4", "from the left", "the lines of SCR-001")
    ask("spec.book.loosen-main-5", "from the right", "the lines of SCR-001")
    (tmp_path / "pending.txt").write_text("spec.book.loosen-main-4\nspec.book.loosen-main-5\n")
    assert carry(tmp_path) == []


def test_what_other_calls_have_said_meanwhile_is_no_other_material(tmp_path: Path) -> None:
    from evals.spec_book.stand_in import carry

    (tmp_path / "requests").mkdir(), (tmp_path / "answers").mkdir()

    def ask(stem: str, lines: str, beside: str) -> None:
        blocks = "".join(
            f'<untrusted_content source="spec.book.loosen.{f}" sha256="{len(x)}">\n{x}\n</untrusted_content>\n'
            for f, x in (("lines", lines), ("other_calls", beside))
        )
        text = f"# SYSTEM\n\nx\n\n# USER\n\n{blocks}\n\n# OUTPUT JSON SCHEMA\n\n{{}}\n"
        (tmp_path / "requests" / f"{stem}.md").write_text(text, encoding="utf-8")

    ask("spec.book.loosen-main-1", "SCR-001", "one call")
    ask("spec.book.loosen-main-2", "SCR-001", "two calls")
    ask("spec.book.loosen-main-3", "SCR-002", "one call")
    empty = '{"kinds": [], "facts": [], "forms": [], "not_needed": []}'
    (tmp_path / "answers/spec.book.loosen-main-1.json").write_text(empty, encoding="utf-8")
    (tmp_path / "pending.txt").write_text("spec.book.loosen-main-2\nspec.book.loosen-main-3\n")
    assert [x.split()[0] for x in carry(tmp_path)] == ["spec.book.loosen-main-2"]


def test_a_field_the_answer_leaves_out_is_reported(tmp_path: Path) -> None:
    """The model would fill it with its empty value, and a damaged answer would pass as a thin one."""
    from evals.spec_book.stand_in import missing_fields

    (tmp_path / "requests").mkdir(), (tmp_path / "answers").mkdir()
    row = {
        "type": "object",
        "properties": {"text": {"type": "string"}},
        "required": ["text", "why"],
    }
    schema = {
        "$defs": {"Row": row},
        "properties": {"rows": {"type": "array", "items": {"$ref": "#/$defs/Row"}}},
        "required": ["rows", "drop"],
    }
    text = f"# USER\n\nx\n\n# OUTPUT JSON SCHEMA\n\n{json.dumps(schema)}"
    for n in (1, 2):
        (tmp_path / f"requests/spec.book.loosen-main-{n}.md").write_text(text, encoding="utf-8")
        answer = json.dumps({"rows": [{"text": "a", "why": "b"}, {"text": "a"}]})
        (tmp_path / f"answers/spec.book.loosen-main-{n}.json").write_text(answer, encoding="utf-8")
    (tmp_path / "carried.txt").write_text("spec.book.loosen-main-2 takes the answer of x\n")
    said = missing_fields(tmp_path)
    assert [x.split(": ")[1] for x in said] == ["drop", "rows.1.why"]
    assert all("loosen-main-1" in x for x in said), "an answer to an earlier wording may know less"


def test_a_look_ahead_lists_every_question_and_still_ends_in_a_book(tmp_path: Path) -> None:
    """What has no answer is asked and mocked, what has one uses it."""
    from evals.spec_book.stand_in import round_of

    compass = tmp_path / "small.json"
    compass.write_text(json.dumps(mock_inputs.small()), encoding="utf-8")
    first = asyncio.run(round_of(tmp_path, compass, ahead=True))
    calls = {r["call"] for r in first["pending"]}
    assert first["answered"] == 0 and first["mocked"] == len(first["pending"]) > 10
    assert {"spec.book.loosen", "spec.book.screen_works", "spec.book.screen_layouts"} <= calls
    stem = next(r["stem"] for r in first["pending"] if r["call"] == "spec.book.loosen")
    empty = '{"kinds": [], "facts": [], "forms": [], "not_needed": []}'
    (tmp_path / f"answers/{stem}.json").write_text(empty, encoding="utf-8")
    second = asyncio.run(round_of(tmp_path, compass, ahead=True))
    assert second["answered"] >= 1 and stem not in {r["stem"] for r in second["pending"]}


def test_a_round_starts_from_the_fullest_book_not_from_the_one_that_stopped_early(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A round that stops early holds few decisions. Taken as the earlier book, it gave the others new numbers, every
    question came back with them, and the run went round in circles."""
    from evals.spec_book import stand_in

    began: list[str | None] = []
    rounds = iter([("run_1", 5, "failed"), ("run_2", 9, "failed"), ("run_3", 4, "failed"), ("run_4", 9, "failed"), ("run_5", 7, "approved"), ("run_6", 7, "failed")])  # fmt: skip

    async def one(*_: object, from_run: str | None = None, **__: object) -> dict[str, object]:
        began.append(from_run)
        run_id, decisions, status = next(rounds)
        book = tmp_path / "data" / "runs" / run_id / "book"
        book.mkdir(parents=True)
        (book / "records.json").write_text(json.dumps({"decisions": [{}] * decisions}))
        return {"run_id": run_id, "status": status}

    monkeypatch.setattr(stand_in, "_run_to_end", one)
    for _ in range(6):
        asyncio.run(stand_in.round_of(tmp_path, tmp_path / "none.json"))
    assert began == [None, "run_1", "run_2", "run_2", "run_2", "run_5"]


def test_the_check_tells_how_long_an_answer_is_and_what_is_too_long(tmp_path: Path) -> None:
    from evals.spec_book.stand_in import lengths

    (tmp_path / "requests").mkdir(), (tmp_path / "answers").mkdir()
    texts = {"1": "word " * 30, "2": "word " * 10}
    for n, text in texts.items():
        ask = "# USER\n\nSCR-001: at most 60 characters of text, names not counted\nSCR-002: at most 40 characters of text, names not counted\n"
        (tmp_path / "requests" / f"spec.book.screen_works-main-{n}.md").write_text(ask)
        answer = {"parts": [{"key": "one", "what": text}], "closed": [{"how": "said " * 90}]}
        (tmp_path / "answers" / f"spec.book.screen_works-main-{n}.json").write_text(json.dumps(answer))  # fmt: skip
    long, every = lengths(tmp_path)
    assert len(every) == 2 and long == ["spec.book.screen_works-main-1.json: 150 characters of text, at most 100: shorten it"]  # fmt: skip
