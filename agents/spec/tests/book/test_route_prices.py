"""Every book call is priced at its route: the estimate and the reservations, not one price for all."""

from __future__ import annotations

from mde_llm_gateway.providers.anthropic_messages import (
    MAX_OPTIONAL_PARAMS,
    MAX_UNION_PARAMS,
    to_anthropic_schema,
)
from mde_llm_gateway.strict_schema import to_strict_schema
from mde_spec_agent.lanes.book import CALLS
from mde_spec_agent.spend import Prices
from mde_spec_agent.views.book_estimate import KIND_CALLS, price
from mde_spec_core.profiles import load_profiles

CHEAP = Prices("0.10", "0.50")
DEAR = Prices("2.00", "10.00")
SEVEN = {"look", "look_ideas", "settle", "things", "ways", "operations", "patterns"}


def test_seven_calls_decide_for_the_whole_app_and_nothing_is_below_medium() -> None:
    routes = {c.id.rsplit(".", 1)[-1]: c.spec.route for c in CALLS}
    assert {n for n, r in routes.items() if r == "deep"} == SEVEN
    assert set(routes.values()) <= {"standard", "deep"}
    assert {c.spec.reasoning_effort for c in CALLS} <= {"medium", "high"}


def test_every_kind_of_the_estimate_has_the_price_of_its_route() -> None:
    writer = load_profiles().get("weak-default")
    for kind, call in KIND_CALLS.items():
        mixed = price({kind: 1}, writer, {"standard": CHEAP, "deep": DEAR})
        cheap = price({kind: 1}, writer, {"standard": CHEAP, "deep": CHEAP})
        assert (mixed["high_micros"] > cheap["high_micros"]) is (call.spec.route == "deep"), kind


def test_the_schemas_of_the_seven_calls_fit_the_provider() -> None:
    """Built, not only declared: what goes to the model is within the limits the API states."""

    def count(node: object, want: str) -> int:
        if isinstance(node, list):
            return sum(count(x, want) for x in node)
        if not isinstance(node, dict):
            return 0
        here = 0
        if want == "union":
            here = int("anyOf" in node or isinstance(node.get("type"), list))
        elif isinstance(node.get("properties"), dict):
            here = len(set(node["properties"]) - set(node.get("required") or []))
        return here + sum(count(v, want) for v in node.values())

    seen = set()
    for call in CALLS:
        name = call.id.rsplit(".", 1)[-1]
        if name not in SEVEN:
            continue
        seen.add(name)
        assert call.spec.output_model is not None
        sent = to_anthropic_schema(to_strict_schema(call.spec.output_model))
        assert count(sent, "union") <= MAX_UNION_PARAMS, call.id
        assert count(sent, "optional") <= MAX_OPTIONAL_PARAMS, call.id
    assert seen == SEVEN
