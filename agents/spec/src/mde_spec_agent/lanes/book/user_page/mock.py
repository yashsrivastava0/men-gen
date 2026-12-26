"""The answer without a model: the package's own sentences, the decisions as written, offers only from research."""

from __future__ import annotations

import json
from typing import Any

from mde_spec_agent.lanes.book.user_page.schema import (
    DiffRow,
    LookRow,
    OfferRow,
    UserPageIn,
    UserPageOut,
)

NO_RESEARCH = "No market research was used for this plan."
SOME_UNANSWERED = (
    "The market research did not answer every question. Those parts of the plan rest on your Brief."
)


def _rows(text: str) -> list[dict[str, Any]]:
    return [json.loads(x) for x in text.splitlines() if x.startswith("{")]


def _note(given: UserPageIn) -> str:
    if given.research == "none":
        return NO_RESEARCH
    # one sentence however long the list of gaps is: the stand-in cannot sum it up, and the page is read by a person
    return SOME_UNANSWERED if given.research_gaps.strip() else ""


def handle(given: UserPageIn) -> UserPageOut:
    sentences = [x for x in given.features.splitlines() if x]
    return UserPageOut(
        in_short=next((x for x in given.app.splitlines() if x), ""),
        will_be_built=sentences,
        differs=[DiffRow(decision=d["id"], text=d["decision"]) for d in _rows(given.decisions)],
        looks=[
            LookRow(look=x["number"], sentence=f"{x['name']}: {x['idea']}")
            for x in _rows(given.looks)
        ],  # fmt: skip
        offers=[
            OfferRow(
                title=o["title"],
                what=o["title"],
                why=o["why"],
                changes="",
                about=o["about"],
                from_lines=[o["id"]],
                origin="found",
            )  # fmt: skip
            for o in _rows(given.offers)
            if o["about"]
        ][: given.offers_max],
        research_note=_note(given),
    )
