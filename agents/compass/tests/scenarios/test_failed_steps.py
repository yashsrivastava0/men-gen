"""A failed step is never silent: the approval page says which parts are basic and writes them again on request."""

from __future__ import annotations

from typing import Any

from mde_compass.calls.registry import all_specs
from mde_compass.calls.testing import make_client
from mde_compass.domain.events import PackageAction
from mde_compass.domain.hashing import brief_hash
from mde_compass.views.package_view import approval_view
from mde_core.errors import BudgetExceeded

from .test_package_talk import ONE_LINE, Talk, talk, tap, to_the_end


class Failing:
    """The mock gateway, except for the calls that are made to fail."""

    def __init__(self, failing: set[str], error: Exception | None = None) -> None:
        self.inner = make_client(all_specs())
        self.failing = failing
        self.error = error or TimeoutError()

    async def run(self, spec: Any, input: Any, ctx: Any) -> Any:
        if spec.id in self.failing:
            raise self.error
        return await self.inner.run(spec, input, ctx)

    async def budget_status(self) -> Any:  # pragma: no cover - unused
        return None


async def at_review(gateway: Failing) -> Talk:
    conv = await talk(ONE_LINE, gateway=gateway)
    await to_the_end(conv)
    if await conv.state() == "INTERVIEWING":  # the look
        await conv.submit(*(tap(c) for c in conv.on_screen()))
    assert await conv.state() == "BRIEF_REVIEW"
    return conv


async def test_a_failed_call_is_shown_and_written_again() -> None:
    gateway = Failing({"cmp.package_shared"})
    conv = await at_review(gateway)

    brief = await conv.package_brief()
    assert brief.meta.basic_parts == {"shared": "failed"}
    view = approval_view(brief)
    assert "rules, messages" in view.basic_note
    assert view.redo_label

    gateway.failing = set()
    await conv.send(PackageAction(event_id=conv._id(), action="redo_basic"))
    assert await conv.state() == "BRIEF_REVIEW"
    again = await conv.package_brief()
    assert again.meta.basic_parts == {}
    assert approval_view(again).basic_note == ""


async def test_a_money_cap_is_a_failed_step_and_is_not_written_again() -> None:
    conv = await at_review(Failing({"cmp.package_slice"}, BudgetExceeded("the cap is reached")))

    brief = await conv.package_brief()
    assert brief.meta.basic_parts["screens"] == "money"
    view = approval_view(brief)
    assert "spending limit" in view.basic_note
    assert view.redo_label == ""


async def test_the_note_about_failures_is_not_part_of_the_hash() -> None:
    conv = await at_review(Failing({"cmp.package_shared"}))
    brief = await conv.package_brief()
    clean = brief.model_copy(deep=True)
    clean.meta.basic_parts = {}
    assert brief_hash(brief) == brief_hash(clean)
    assert "basic_parts" not in clean.model_dump(mode="json")["meta"]
