"""Ten invented ideas, one line to a full document, played from the first line to the approved package in mock mode
(prompt 14, proofs 1, 3 and 5). Mock mode shows the flow, the counts and the bookkeeping, not how good the text is."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from evals.compass.ideas import IDEAS, LIMITS, Idea
from evals.compass.play import Talk, play
from evals.compass.stand_in import call_names
from mde_compass.engine.look_cards import parts_needed, under_a_look_heading
from mde_compass.engine.look_colours import problems
from mde_compass.engine.question_lines import is_refused

SRC = Path(__file__).parents[2] / "agents" / "compass" / "src" / "mde_compass"


async def _talk(idea: Idea, monkeypatch: pytest.MonkeyPatch) -> Talk:
    monkeypatch.setenv("COMPASS_TALK", "package")
    from mde_compass.compose import build_service

    return await play(build_service(memory=True), idea)


@pytest.mark.parametrize("idea", IDEAS, ids=lambda i: i.id)
async def test_a_whole_talk(idea: Idea, monkeypatch: pytest.MonkeyPatch) -> None:
    talk = await _talk(idea, monkeypatch)
    assert talk.state == "APPROVED" and not talk.errors and not talk.fallbacks
    low, high = LIMITS[idea.kind]
    assert low <= len(talk.counted) <= high
    # nothing is asked twice
    asked = [
        re.sub(r"\W+", " ", c.question.casefold()).strip() for c in [*talk.counted, *talk.look]
    ]
    assert len(asked) == len(set(asked))
    # the look is one batch of its own, three or four cards; what their text decided about the look is not asked again
    if idea.kind != "decide_all":
        batches = [b for b in talk.batches if any(c.origin == "look" for c in b)]
        assert len(batches) == 1 and all(c.origin == "look" for c in batches[0])
        open_parts = len(parts_needed(list(under_a_look_heading(idea.text))))
        assert min(3, open_parts) <= len(batches[0]) <= 4
    package = talk.package
    assert package is not None and talk.page is not None
    assert len(talk.page["please_check"]) <= 5
    assert [f for f in package["findings"] if f["severity"] == "error"] == []
    assert talk.export["brief"]["_hash"] == talk.export["session"]["approved_hash"]
    palette = package["look"]["palette"]
    assert palette is not None and problems({k: v for k, v in palette.items() if k != "name"}) == []


@pytest.mark.parametrize("idea", [i for i in IDEAS if i.refused], ids=lambda i: i.id)
async def test_what_was_refused_is_nowhere_but_in_the_list_of_refusals(
    idea: Idea, monkeypatch: pytest.MonkeyPatch
) -> None:
    package = (await _talk(idea, monkeypatch)).package
    assert package is not None
    refused = [n for n in package["not_included"] if n["kind"] == "refused"]
    for thing in idea.refused:
        assert is_refused(thing, [n["what"] for n in refused]) or any(
            thing in n["what"] for n in refused
        ), thing
        for part in ("features", "screens", "messages", "paths"):
            names = [x.get("name") or x.get("title") or x.get("text") or "" for x in package[part]]
            assert [n for n in names if thing in n.casefold()] == [], (part, thing)
    assert all(n["quote"] for n in refused)


async def test_the_colours_said_in_the_document_are_kept_to_the_digit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    talk = await _talk(next(i for i in IDEAS if i.id == "repair"), monkeypatch)
    package = talk.package
    assert package is not None
    assert package["look"]["palette"]["main"] == "#12355B"
    assert package["look"]["colours"]["strength"] == "rule"
    assert "colours" not in [c.look_part for c in talk.look]


def test_no_kind_of_app_is_known_to_the_new_talk() -> None:
    """The feature card, the questions, the look and the package know no kind of app (rule 8, trap 4)."""
    new = [
        *SRC.glob("engine/*package*.py"),
        *SRC.glob("engine/look_*.py"),
        *SRC.glob("engine/feature_*.py"),
        SRC / "engine" / "question_lines.py",
        *SRC.glob("catalog/checklist*"),
        *SRC.glob("catalog/look*"),
        *SRC.glob("catalog/package_*"),
        *(p for c in ("propose_features", "propose_look", "plan_package", "write_package", "review_package")
          for p in (SRC / "calls" / c).rglob("*") if p.is_file() and "__pycache__" not in p.parts),
    ]  # fmt: skip
    assert len(new) > 30
    word = re.compile(
        r"\b(dating|date night|trek\w*|hik(?:e|er|ing)|tinder|bumble)\b", re.IGNORECASE
    )
    assert [
        f"{p.name}: {m.group(0)}" for p in new if (m := word.search(p.read_text("utf-8")))
    ] == []


def test_the_stand_in_knows_a_call_by_its_short_name_and_says_when_it_knows_none() -> None:
    assert call_names("plan_package, cmp.situate") == (["cmp.plan_package", "cmp.situate"], [])
    assert call_names("plan_packge,") == ([], ["plan_packge"])
