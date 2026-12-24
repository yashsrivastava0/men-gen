"""The planner and the auditor in the package talk (prompt 14, 3.1): the wire, the mock, the floor, the cards."""

from __future__ import annotations

from typing import Any

import pytest

from mde_compass.calls.audit_questions.adapter import AuditAdapter
from mde_compass.calls.audit_questions.spec import SPEC as AUDIT
from mde_compass.calls.base import CallRunner
from mde_compass.calls.plan_questions.adapter import PlanAdapter, build_input
from mde_compass.calls.plan_questions.spec import SPEC
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.loader import load_catalog
from mde_compass.engine.ports import (
    AuditRequest,
    LineBrief,
    PackageAsk,
    PlanContext,
    PlanRequest,
    TurnContext,
)
from mde_compass.engine.question_package import is_plain
from mde_core.errors import ProviderError

CATALOG = load_catalog()
CTX = TurnContext(session_id="ses_1", tenant_id="t1")
IDEA = "An app where neighbours lend tools to each other"


def _request(part: Any = "first", **kw: Any) -> PlanRequest:
    lines = [
        LineBrief(id=x.id, what=x.what, mark="only_user", cost=x.cost, look_for=x.look_for)
        for x in checklist().lines
        if x.asked_in == "questions" and (x.id == "N01") == (part == "idea")
    ]
    ask = {"part": part, "user_words": [IDEA], "lines": lines, "refused": ["chat"], **kw}
    mode = {"second": "replan", "last": "followup", "more": "deepen"}.get(part, "initial")
    return PlanRequest.model_validate(
        {
            "mode": mode,
            "language": "en",
            "context": PlanContext(asked_list="Q-003 | answered | learn the rule"),
            "needs": [],
            "project_terms": ["neighbours", "tools"],
            "want_min": 1,
            "want_max": 1 if part in ("idea", "last") else 3,
            "next_card_n": 4,
            "package": PackageAsk.model_validate(ask),
        }
    )


def _adapter(gateway: Any = None) -> PlanAdapter:
    return PlanAdapter(CallRunner(gateway or make_client([SPEC])), CATALOG)


def test_the_words_of_the_person_are_untrusted_fields() -> None:
    names = {"user_words", "settled", "chosen_features", "refused", "unclear"}
    assert names <= set(SPEC.spec.untrusted_inputs)
    inp = build_input(CATALOG, _request())
    assert inp.part == "first" and IDEA in inp.user_words
    assert not inp.needs, "the lines of the checklist, not the needs of the tiers"


@pytest.mark.parametrize("part", ["idea", "first", "second", "more"])
async def test_questions_serve_checklist_lines(part: str) -> None:
    result = await _adapter().plan(CTX, _request(part))
    cards = result.batch.cards()
    assert cards and not result.used_fallback
    assert [c.id for c in cards] == [f"Q-{4 + i:03d}" for i in range(len(cards))]
    for card in cards:
        assert any(n.startswith("domain:N") for n in card.need_ids) and not card.slots
        assert card.unlocks and 3 <= len(card.options) <= 5
        assert "chat" not in " ".join(o.label for o in card.options).casefold()


async def test_the_last_question_belongs_to_the_unclear_answer() -> None:
    request = _request(
        "last",
        unclear=["Q-003 | Who gets it? | it depends"],
        unclear_needs={"Q-003": ["domain:N10"]},
    )
    (card,) = (await _adapter().plan(CTX, request)).batch.cards()
    assert card.parent_card_id == "Q-003" and card.origin == "followup"
    assert "domain:N10" in card.need_ids and "it depends" in card.question


async def test_without_a_model_the_plain_questions_stand_in_flagged() -> None:
    down = ScriptedGateway(*[ProviderError("down")] * 6)
    result = await _adapter(down).plan(CTX, _request())
    assert result.used_fallback and result.batch.cards()
    assert all(is_plain(c.question) for c in result.batch.cards())


async def test_the_auditor_reads_the_persons_words_too() -> None:
    request = _request()
    cards = (await _adapter().plan(CTX, request)).batch.cards()
    auditor = AuditAdapter(CallRunner(make_client([AUDIT])), CATALOG)
    result = await auditor.audit(
        CTX,
        AuditRequest(cards=cards, project_terms=["neighbours", "tools"], package=request.package),
    )
    assert [v.card_id for v in result.verdicts] == [c.id for c in cards]
    assert all(v.specific >= 3 and v.maps_to_need for v in result.verdicts)
