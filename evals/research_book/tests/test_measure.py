"""The measures on the example book, with and without the pages a run would have stored."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "agents/research/tests"))

from support.book_world import (  # noqa: E402  # pyright: ignore[reportMissingImports]
    EXAMPLE_BOOK,
    PACKAGE,
    BookWorld,
)

from evals.research_book import measure  # noqa: E402
from mde_research_agent.book.pages import save_page_text  # noqa: E402
from mde_research_agent.book.run_folder import RunFolder  # noqa: E402
from mde_research_agent.domain.book_work import PageNote  # noqa: E402


def make_run(root: Path) -> Path:
    folder = RunFolder(root)
    raw = json.loads(EXAMPLE_BOOK.read_text(encoding="utf-8"))
    (root / "research_book.json").write_text(json.dumps(raw), encoding="utf-8")
    web = BookWorld().raw["pages"]
    text_of = {p["url"]: p["text"] for p in web}
    notes = []
    for source in raw["sources"]:
        note = PageNote(id=source["id"], url=source["url"])
        if text := text_of.get(source["url"]):
            save_page_text(folder, note, text)
        notes.append(note)
    folder.save_step(1, "pages", notes, list[PageNote])
    search = {
        "id": "s001",
        "query": "find a tool",
        "family": "help",
        "hits": [
            {"url": "https://a.example", "page": "Q001", "used": True},
            {"url": "https://b.example", "kind": "agency"},
        ],
    }
    gap = [
        {"sheet": "S01", "question": "q?", "who": "research", "round": 1},
        {"sheet": "S01", "question": "r?", "who": "research", "round": 1},
        {"sheet": "S01", "question": "t?", "who": "user", "round": 1},
    ]
    folder.write_json([search], "steps", "02-s.json")
    folder.write_json(gap, "steps", "03-g.json")
    # the last step holds the book: its list of sources must not take the place of the notes about the pages
    folder.write_json({"book": raw}, "steps", "12-the-book.json")
    return root


def test_the_numbers_of_the_example_book(tmp_path: Path) -> None:
    run = make_run(tmp_path / "run")
    ids = measure.order_ids_of(PACKAGE)
    m = measure.measure(run, order_ids=ids)
    assert m["orders"]["orders"] == len(ids) and m["orders"]["with_sheet"] >= 5
    assert m["orders"]["missing"]  # the example has sheets for only a part of the package
    assert m["layouts"]["layouts"] == 3 and m["layouts"]["main_screens"] == 1
    assert m["quotes"]["not_on_page"] == [] and m["quotes"]["on_page"] >= 25
    assert m["searching"]["hits"] == 2 and m["searching"]["agency_hits"] == 1
    assert m["searching"]["families"]["help"]["useful_pages"] == 1
    asked = m["builder_questions"]
    assert asked["before"] == 2 and asked["all_before"] == {"research": 2, "user": 1}
    assert asked["after"] is None, "nobody has read the finished sheets yet"
    (run / measure.AFTER).write_text('[{"who": "research"}, {"who": "spec"}]', encoding="utf-8")
    assert measure.measure(run)["builder_questions"]["after"] == 1
    assert m["repeated"]["sentences"] > 50 and m["pages_of_the_book"] > 3


def test_a_wrong_quote_and_an_unfounded_number_are_found(tmp_path: Path) -> None:
    run = make_run(tmp_path / "run")
    file = run / "research_book.json"
    book = json.loads(file.read_text(encoding="utf-8"))
    book["finds"][0]["quote"] = "these words stand on no page at all"
    book["features"][0]["steps"][0]["text"] = "Wait 4711 seconds before the list appears."
    file.write_text(json.dumps(book), encoding="utf-8")
    m = measure.measure(run)
    assert m["quotes"]["not_on_page"] == ["K001"]
    assert any("4711" in w for w in m["unfounded"]["where"])
    assert m["orders"]["orders"] is None  # no order is known from this folder: not guessed


def test_the_command_writes_both_files(tmp_path: Path, capsys) -> None:
    run = make_run(tmp_path / "run")
    assert measure.main([str(run), "--package", str(PACKAGE)]) == 0
    assert "Quotes on their page" in capsys.readouterr().out
    assert json.loads((run / "measure.json").read_text())["label"] == "mock"
    assert (run / "measure.txt").read_text().startswith("Book")
