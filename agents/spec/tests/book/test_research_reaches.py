"""What was found on the web reaches the steps that write no screen, each only with the part that helps it."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from mde_spec_agent.lanes.book.research_in import ResearchIn
from mde_spec_core.book.trace import read_trace

FOUND = {"text": "A free hour is booked with one touch.", "mark": "found", "finds": []}


def _book() -> dict[str, Any]:
    line = lambda text: {"text": text, "mark": "advice", "finds": []}  # noqa: E731
    return {
        "schema": "research.book.v1",
        "screens": [
            {
                "number": "S01",
                "name": "Free times",
                "in_short": FOUND,
                "data": [line("Slots: five a day.")],
                "rules": [line("No slot on Sundays.")],
                "buttons": [line("A button nobody but a screen writer needs.")],
            }
        ],
        "journeys": [
            {"number": "P1", "name": "First booking", "gives_up": [line("A code typed twice.")]}
        ],
        "summary": [line("The good apps show the day as rows.")],
        "look": {
            "all_do": [line("Rows of hours.")],
            "nobody_does": [line("The flat's name on every hour.")],
            "directions": [
                {
                    "name": "Paper Sheet",
                    "idea": "The list on the door, printed clean.",
                    "fits": "Blue and white.",
                }
            ],
        },
    }


def test_only_the_asked_parts_of_a_sheet_are_given() -> None:
    research = ResearchIn(_book())
    text = research.parts(["SCR-001", "SCR-001"], ("data", "rules"))
    assert "Slots: five a day." in text and "No slot on Sundays." in text
    assert "A button nobody" not in text and text.count("SHEET S01") == 1
    assert "A code typed twice." in research.parts(["FLW-001"], ("gives_up",))
    assert (
        research.parts(["SCR-009"], ("data",)) == ""
        and ResearchIn().parts(["SCR-001"], ("data",)) == ""
    )


def test_the_character_is_told_how_good_apps_do_it() -> None:
    text = ResearchIn(_book()).how_good_apps_do_it()
    for said in (
        "The good apps show the day as rows.",
        "Rows of hours.",
        "The flat's name on every hour.",
        "Paper Sheet",
    ):
        assert said in text
    assert ResearchIn().how_good_apps_do_it() == ""


def test_a_run_with_research_tells_every_step_that_can_use_it(
    small, whole_run, research_file: Path
) -> None:
    book = json.loads(research_file.read_text(encoding="utf-8"))
    # long, because the trace names an input only above 200 characters
    said = [{"text": "Five slots a day. " * 20, "mark": "advice", "finds": []}]
    for sheet in book["screens"]:
        sheet.update(data=said, rules=said)
    for sheet in book["features"]:
        sheet.update(limits=said)
    book["journeys"] = [
        {"number": f"P{n}", "name": "A journey", "steps": said, "gives_up": said}
        for n in range(1, 10)
    ]
    book["summary"] = said
    research_file.write_text(json.dumps(book), encoding="utf-8")
    folder = whole_run(small, research_path=research_file)
    told = {
        line.name.rsplit(".", 1)[-1]
        for line in read_trace(folder)
        if line.kind == "call" and "research" in line.went_in
    }
    assert {"settle", "things", "ways", "operations", "character", "paths", "screen_works"} <= told
