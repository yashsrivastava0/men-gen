"""The two questions code asks in its own words: how paying works, and which phones (D-473).

Which features touch money is decided on the feature card; how money moves is a second thing, and a wrong guess there
builds the wrong screens. So it is asked once, only when money is talked about. The phones are asked unless the person
named them. Both cards count among the 8, and both are read by code: the choice stands in the package (``app.payment``,
``app.platform``), and the list of features is made to agree with it.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_compass.domain.cards import Card, CardOption, CustomInput, SkipSpec, YouDecide
from mde_compass.domain.package import PAYMENTS, PLATFORMS, Line, Package
from mde_compass.engine import feature_card as fc
from mde_compass.engine.package_text import has_phrase

PATH = Path(__file__).resolve().parent.parent / "catalog" / "fixed_cards.yaml"
MONEY = "money"
PLATFORM = "platform"
KINDS = (MONEY, PLATFORM)
# the need a card serves, so that the line it belongs to counts as asked
NEEDS = {MONEY: "idea.business_model", PLATFORM: "devices.profile"}
IN_APP = ("in_app", "app_features")


@lru_cache(maxsize=1)
def data() -> dict[str, Any]:
    return yaml.safe_load(PATH.read_text(encoding="utf-8"))


def _in(row: dict[str, str], language: str) -> str:
    return row.get(language) or row["en"]


def group_title(language: str) -> str:
    return _in(data()["group"], language)


def is_fixed(card: Card) -> bool:
    return card.origin == "package"


def build(kind: str, *, language: str, card_id: str) -> Card:
    row = data()[kind]
    options = [
        CardOption(
            id=o["value"],
            label=_in(o["label"], language),
            recommended=bool(o.get("recommended")),
            description=_in(o["note"], language) if "note" in o else "",
        )
        for o in row["options"]
    ]
    return Card(
        id=card_id,
        frame=kind,
        origin="package",
        type="choose_one",
        slots=[],
        need_ids=[NEEDS[kind]],
        question=_in(row["question"], language),
        why_we_ask=_in(row["why"], language),
        options=options,
        custom_input=CustomInput(enabled=True, placeholder=_in(row["placeholder"], language)),
        you_decide=YouDecide(enabled=True, assumes=next(o.id for o in options if o.recommended)),
        skip=SkipSpec(enabled=True),
        language=language,
        intent="learn how paying works" if kind == MONEY else "learn which phones",
        priority=2,
    )


def _cues(name: str) -> tuple[str, ...]:
    row = data()["cues"][name]
    return tuple(row["en"]) + tuple(row["hi"])


def money_talked_of(texts: Iterable[str]) -> bool:
    return any(has_phrase(text, _cues(MONEY)) for text in texts)


def named_platform(texts: Sequence[str]) -> str:
    """The phones the person named in their own words ("" when they named none)."""
    iphone = any(has_phrase(t, _cues("iphone")) for t in texts)
    android = any(has_phrase(t, _cues("android")) for t in texts)
    if iphone and android:
        return "both"
    return "iphone" if iphone else ("android" if android else "")


def money_on_the_card(card: Card, value: object) -> bool:
    """Whether a line about money is on the feature card and was not refused."""
    choices = fc.choices_of(card, value)  # type: ignore[arg-type]
    return any(o.area == MONEY and choices[o.id] != "no" for o in card.options)


def apply(package: Package, card: Card, *, action: str, value: object) -> None:
    """Put the choice into the package. Own words alone decide nothing here: the writer reads them."""
    chosen = str(value) if isinstance(value, str) else ""
    if action == "you_decide":
        chosen = card.you_decide.assumes or ""
    if card.frame == MONEY and chosen in PAYMENTS:
        package.app.payment = chosen
    if card.frame == PLATFORM and chosen in PLATFORMS:
        package.app.platform = chosen


def label(kind: str, value: str, language: str) -> str:
    option = next((o for o in data()[kind]["options"] if o["value"] == value), None)
    return _in(option["label"], language) if option else ""


def labels(kind: str, language: str) -> list[str]:
    return [_in(o["label"], language) for o in data()[kind]["options"]]


def read_choice(kind: str, text: str) -> str:
    """Which choice somebody means who types it on the approval page ("" when code cannot tell)."""
    wanted = fc.key(text)
    for o in data()[kind]["options"]:
        if wanted in (fc.key(o["value"]), *(fc.key(x) for x in o["label"].values())):
            return o["value"]
    if kind == PLATFORM:
        if has_phrase(text, ("both", "dono", "दोनों")):
            return "both"
        return named_platform([text])
    for value in PAYMENTS:  # the order matters: "extra features in the app" before "in the app"
        cues = data()["typed"].get(value, ())
        if has_phrase(text, tuple(cues)):
            return value
    return ""


def decided_rows(package: Package) -> list[str]:
    """What code settled about the app, as lines the writers read."""
    out: list[str] = []
    for kind, value in ((PLATFORM, package.app.platform), (MONEY, package.app.payment)):
        option = next((o for o in data()[kind]["options"] if o["value"] == value), None)
        if option is not None:
            question = _in(data()[kind]["question"], package.language)
            out.append(f"{question} {_in(option['label'], package.language)} ({value})")
    return out


def _pay_lines(names: Iterable[str]) -> list[str]:
    """Which of these features or left-out things is "pay inside the app", however it is worded."""
    own = {fc.key(x) for x in _pay_labels()}
    said = (
        "pay in the app",
        "pay inside the app",
        "pay online",
        "online payment",
        "in app payment",
    )
    return [n for n in names if fc.key(n) in own or has_phrase(n, said)]


def _pay_labels() -> list[str]:
    name = data()["pay_line"]["name"]
    return [name["en"], name["hi"]]


def agree(package: Package) -> None:
    """The line about devices and the list of features say the same as the two answers."""
    lang = package.language
    if package.app.platform and package.app.devices.mark != "said":
        phones = label(PLATFORM, package.app.platform, lang)
        package.app.devices = Line(text=phones, mark="usual")
    payment = package.app.payment
    if not payment:
        return
    if payment in IN_APP:
        if not _pay_lines([f.name for f in package.features]):
            line = data()["pay_line"]
            fc.put_feature(
                package,
                _in(line["name"], lang),
                mark="said",
                sentence=_in(line["sentence"], lang),
            )
        return
    for name in _pay_lines([f.name for f in package.features]):
        fc.put_not_included(
            package, name, "refused", mark="said", why=_in(data()["pay_line"]["why"], lang)
        )


__all__ = [
    "IN_APP",
    "KINDS",
    "MONEY",
    "NEEDS",
    "PLATFORM",
    "agree",
    "apply",
    "build",
    "data",
    "decided_rows",
    "group_title",
    "is_fixed",
    "label",
    "labels",
    "money_on_the_card",
    "money_talked_of",
    "named_platform",
    "read_choice",
]
