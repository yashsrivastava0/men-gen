"""The feature card: what code guarantees whatever the model wrote, and how the answer is read."""

from __future__ import annotations

from mde_compass.calls.propose_features.fallback import floor
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.interview import QaRecord
from mde_compass.engine.feature_card import (
    MAX_FEATURES,
    Named,
    build_feature_card,
    read_feature_card,
    same_or_part,
    says_something,
    sure_rows,
)
from mde_compass.engine.feature_wire import FeatureRow, FeaturesInput, FeaturesOutput
from mde_compass.engine.ports import CallResult, TurnContext

CTX = TurnContext(session_id="ses_1", tenant_id="t1")
IDEA = "An app where neighbours lend tools to each other. Everybody can see who has the ladder. No chat."


class _Proposer:
    """Answers with what the test wrote, in order; the last one again after that."""

    def __init__(self, *outputs: FeaturesOutput, fallback: bool = False) -> None:
        self.outputs, self.fallback = list(outputs), fallback
        self.asked: list[FeaturesInput] = []

    async def propose(self, ctx: TurnContext, request: FeaturesInput) -> CallResult[FeaturesOutput]:
        self.asked.append(request)
        out = self.outputs[min(len(self.asked), len(self.outputs)) - 1]
        return CallResult(output=out, used_fallback=self.fallback, reason="")


def _row(name: str, group: str = "main_thing", **kw: object) -> FeatureRow:
    base: dict[str, object] = {"group": group, "name": name, "sentence": name, "decision": "first"}
    return FeatureRow.model_validate({**base, **kw})


GOOD = [
    _row("Lend a tool", from_user=True, quote="neighbours lend tools to each other"),
    _row("See who has it", from_user=True, quote="Everybody can see who has the ladder"),
    _row("Ask for a tool", "between_people"),
    _row("Give it back"),
    _row("Search tools", "niche"),
    _row("Report a broken tool", "safety", decision="later"),
    _row("Delete my account", "settings_account"),
]


def _out(rows: list[FeatureRow]) -> FeaturesOutput:
    return FeaturesOutput(
        question="What belongs in the first version?", why="It sets the size.", features=rows
    )


def _request(**kw: object) -> FeaturesInput:
    return FeaturesInput.model_validate({"idea": IDEA, "refused": ["chat"], **kw})


async def test_a_good_answer_becomes_one_card_in_the_ten_groups() -> None:
    groups = package_groups().ids
    proposer = _Proposer(_out(GOOD))
    built = await build_feature_card(proposer, CTX, _request(), card_id="Q-002")
    card = built.card
    assert card.type == "features" and card.origin == "features" and card.id == "Q-002"
    assert not built.used_fallback
    assert [groups.index(o.group or "") for o in card.options] == sorted(
        groups.index(o.group or "") for o in card.options
    )
    own = [o for o in card.options if o.from_user]
    assert {o.label for o in own} == {"Lend a tool", "See who has it"}
    assert all(o.ticked == (o.decision == "first") for o in card.options)
    assert card.unlocks and card.custom_input.enabled and card.you_decide.enabled


async def test_faults_go_back_once_and_code_puts_right_the_rest() -> None:
    bad = [*GOOD, _row("Chat with neighbours"), _row("lend tool"), _row("Fly", "no_such_group")]
    proposer = _Proposer(_out(bad))
    built = await build_feature_card(
        proposer, CTX, _request(), card_id="Q-002", named=["Photo of each tool"]
    )
    assert len(proposer.asked) == 2 and proposer.asked[1].issues, "one repair, never more"
    labels = [o.label.casefold() for o in built.card.options]
    assert not any("chat" in x for x in labels)
    assert len(labels) == len(set(labels)) and "lend tool" not in labels and "fly" not in labels
    assert "photo of each tool" in labels, "what the person named is always there"


async def test_a_row_in_their_own_words_is_what_they_named_whatever_we_call_it() -> None:
    """Our label for a thing is not theirs: no repair and no second row when the row stands on the same words."""
    proposer = _Proposer(_out(GOOD))
    named = [
        Named("Item custody overview", "Everybody can see who has the ladder"),
        Named("Lend a tool"),
    ]
    built = await build_feature_card(proposer, CTX, _request(), card_id="Q-002", named=named)
    assert len(proposer.asked) == 1 and len(built.card.options) == len(GOOD)


async def test_two_things_with_a_word_of_their_own_are_two_rows() -> None:
    rows = [*GOOD, _row("See earlier loans")]
    named = ["See earlier loans", "See all loans"]
    built = await build_feature_card(
        _Proposer(_out(rows)), CTX, _request(), card_id="Q-002", named=named
    )
    labels = [o.label for o in built.card.options]
    assert "See earlier loans" in labels and "See all loans" in labels
    assert same_or_part("Class packs", "Class packs and credits")
    assert not same_or_part("See all loans", "See earlier loans")


def test_the_planner_is_told_only_what_stands_on_the_card_for_sure() -> None:
    """It used to be told rows of the floor ("Block a person") that the card then did not show."""
    *named, groups = sure_rows([Named("Item custody overview", "who has the ladder"), "Lend"], "en")
    assert named == ["Item custody overview", "Lend"]
    assert groups.count(";") == 9 and "Between people" in groups and "Money" in groups
    assert "लोगों" in sure_rows([], "hi")[-1]


def test_the_request_holds_no_list_of_a_kind_of_app() -> None:
    assert "hints" not in FeaturesInput.model_fields


async def test_a_row_that_says_nothing_and_a_double_never_reach_the_card() -> None:
    odd = [_row("-"), _row("|"), _row("no"), _row(" ... "), _row("Ok")]
    doubles = [_row(GOOD[0].name.upper()), _row(f"{GOOD[1].name}  ")]
    built = await build_feature_card(
        _Proposer(_out([*odd, *GOOD, *doubles])), CTX, _request(), card_id="Q-002", named=["|", "-"]
    )
    labels = [o.label for o in built.card.options]
    assert len(labels) == len(GOOD) == len({x.casefold() for x in labels})
    assert all(sum(c.isalnum() for c in x) >= 3 for x in labels)
    assert not says_something("no") and says_something("SOS") and says_something("चैट")


async def test_an_invented_quote_is_not_the_persons_feature() -> None:
    rows = [
        *GOOD,
        _row("Pay a deposit", "between_people", from_user=True, quote="everyone pays a deposit"),
    ]
    built = await build_feature_card(_Proposer(_out(rows)), CTX, _request(), card_id="Q-002")
    deposit = next(o for o in built.card.options if o.label == "Pay a deposit")
    assert not deposit.from_user


async def test_nothing_usable_is_filled_from_the_floor_and_flagged() -> None:
    built = await build_feature_card(_Proposer(_out([])), CTX, _request(), card_id="Q-002")
    assert built.used_fallback and len(built.card.options) >= 6


async def test_too_many_are_cut_but_never_the_persons_own() -> None:
    rows = [
        *GOOD,
        *(_row(f"Extra {chr(97 + i)}{chr(97 + i)} thing") for i in range(26)),
        *(_row(f"More {chr(97 + i)}{chr(98 + i)} stuff", decision="no") for i in range(20)),
    ]
    built = await build_feature_card(_Proposer(_out(rows)), CTX, _request(), card_id="Q-002")
    assert len(built.card.options) == MAX_FEATURES
    assert sum(o.from_user for o in built.card.options) == 2


def test_the_floor_offers_nothing_refused_and_invents_nothing_special() -> None:
    out = floor(_request())
    names = [f.name.casefold() for f in out.features]
    assert not any("chat" in n or "write to each other" in n for n in names)
    own = [f for f in out.features if f.from_user]
    assert own and all(f.quote and f.quote in IDEA for f in own)


async def _record(**kw: object) -> QaRecord:
    built = await build_feature_card(_Proposer(_out(GOOD)), CTX, _request(), card_id="Q-002")
    return QaRecord.model_validate(
        {"card_id": "Q-002", "card": built.card, "status": "answered", **kw}
    )


async def test_reading_the_answer() -> None:
    record = await _record()
    ids = {o.label: o.id for o in record.card.options}
    answer = {ids["Ask for a tool"]: "no", ids["Give it back"]: "later"}
    read = read_feature_card(
        record.model_copy(update={"answer": answer, "custom_text": "and a photo"})
    )
    assert [f.name for f in read.no] == ["Ask for a tool"] == [f.name for f in read.refused]
    assert {f.name for f in read.later} == {"Give it back", "Report a broken tool"}
    assert "Lend a tool" in {f.name for f in read.first}, (
        "what the answer leaves out stays as proposed"
    )
    assert read.own_words == "and a photo" and not read.left_to_us


async def test_left_to_us_is_a_guess_and_refuses_nothing() -> None:
    read = read_feature_card(await _record(status="you_decide"))
    assert read.left_to_us and not read.refused and read.first
