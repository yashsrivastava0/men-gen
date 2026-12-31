"""What is changed at approval reaches the export (D-476): the phones, a price and the role that runs the app."""

from __future__ import annotations

from typing import Any

from mde_compass.domain.events import PackageAction
from mde_compass.views.package_models import PackageView

from .test_package_talk import ONE_LINE, Talk, talk, tap


async def _written() -> Talk:
    """A talk answered to the end, the look included, so that the package stands for review."""
    conv = await talk(ONE_LINE)
    for _ in range(8):
        if await conv.state() != "INTERVIEWING":
            break
        await conv.submit(*(tap(c) for c in conv.on_screen()))
    assert await conv.state() == "BRIEF_REVIEW"
    return conv


async def _view(conv: Talk) -> PackageView:
    raw = await conv.service.package_view(conv.caller, conv.session_id)
    return PackageView.model_validate(raw)


async def _act(conv: Talk, action: str, target: str, text: str) -> None:
    event = PackageAction(event_id=conv._id(), action=action, target=target, text=text)  # type: ignore[arg-type]
    await conv.send(event)


async def test_phones_a_price_and_the_admin_role_change_and_reach_the_export() -> None:
    conv = await _written()
    view = await _view(conv)
    lines = {x.target: x for x in view.summary if x.target}
    assert lines["app.platform"].text == "iPhone and Android"
    person = next(x for x in view.summary if x.target.startswith("W"))
    feature = view.groups[0].features[0].target

    await _act(conv, "change_line", "app.platform", "iPhone only")
    await _act(conv, "change_line", person.target, "House manager")
    await _act(conv, "change_line", f"{feature}.sentence", "A neighbour books a visit")
    await _act(conv, "change_line", "app.money", "A visit costs 70 rupees, paid at the door")

    after = {x.target: x for x in (await _view(conv)).summary if x.target}
    assert after["app.platform"].mark == "said"

    export: Any = await conv.service.export_full(conv.caller, conv.session_id)
    package = export["brief"]["package"]
    assert package["app"]["platform"] == "iphone"
    assert package["app"]["devices"]["text"] == "iPhone only"
    assert any(w["name"] == "House manager" for w in package["people"])
    card = next(f for f in package["features"] if f["id"] == feature)
    assert card["sentence"]["text"] == "A neighbour books a visit"
    assert package["app"]["money"]["text"] == "A visit costs 70 rupees, paid at the door"
    assert package["app"]["money"]["mark"] == "said"
    assert card["sentence"]["mark"] == "said"


async def test_a_choice_nobody_offers_is_refused() -> None:
    conv = await _written()
    before = await _view(conv)
    await _act(conv, "change_line", "app.platform", "smart watch")
    view = await _view(conv)
    assert view.version == before.version
    assert any(x.text == "iPhone and Android" for x in view.summary)
