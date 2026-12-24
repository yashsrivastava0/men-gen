"""What the planning calls read (prompt 13, fix 5): the compact ledger of the outline call, the facts of a module call.

``compact_ledger`` lists every active fact once as id, kind and statement, without the quote, grouped by topic. Over its
budget whole lines leave, least important kinds first, and it never passes the gateway's cap on one untrusted field.
``module_fact_lines`` gives every module call the cross-cutting constraint, compliance and nfr facts first, and they are
never the lines the 120-line limit cuts.
"""

from __future__ import annotations

import dataclasses
import re

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from structlog.testing import capture_logs

from mde_compass.catalog.fact_kinds import KIND_NAMES, kind_for
from mde_compass.compose import build_service
from mde_compass.config import DEFAULT_CONFIG, ContextBudgets
from mde_compass.domain.brief import Brief, DomainFact
from mde_compass.domain.interview import Fact
from mde_compass.engine import structure_draft as sd
from mde_compass.engine.context_pack import (
    DROP_ORDER,
    UNTRUSTED_FIELD_CHARS,
    compact_ledger,
    compact_line,
)
from mde_compass.engine.service import Service
from mde_compass.engine.structure_derive import FactRouting
from mde_core.clock import FakeClock
from mde_llm_gateway import GatewayConfig
from mde_llm_gateway.untrusted import DEFAULT_MAX_UNTRUSTED_CHARS

LINE = re.compile(r"^FCT-\d+ \[[a-z_]+\] \S")


def fact(
    n: int,
    kind_type: str = "rule",
    topic: str = "orders",
    *,
    conf: float = 0.8,
    text: str | None = None,
    **kw: object,
) -> Fact:
    base: dict[str, object] = {
        "id": f"FCT-{n:03d}",
        "type": kind_type,
        "statement": text or f"statement number {n} about {topic}",
        "topics": [topic],
        "confidence": conf,
        "quote": f"the person's own words number {n}",
        "qa_card_id": f"Q-{n:02d}",
    }
    base.update(kw)
    return Fact.model_validate(base)


def ids(text: str) -> list[str]:
    return [line.split(" ", 1)[0] for line in text.splitlines() if line.startswith("FCT-")]


# -------------------------------------------------------------------------------------------- the line format
def test_every_active_fact_once_as_id_kind_and_statement_without_the_quote() -> None:
    facts = [
        fact(1, topic="orders"),
        fact(2, "constraint", topic="network", text="Many drivers   have weak\nnetwork."),
        fact(3, status="superseded"),
        fact(4, "goal", topic="orders"),
        fact(2, "constraint", topic="network", text="Many drivers   have weak\nnetwork."),
    ]
    out = compact_ledger(facts, budget_chars=10_000)
    assert out.text.splitlines() == [
        "# network",
        f"FCT-002 [{kind_for('constraint', ['network'])}] Many drivers have weak network.",
        "# orders",
        f"FCT-001 [{kind_for('rule', ['orders'])}] statement number 1 about orders",
        f"FCT-004 [{kind_for('goal', ['orders'])}] statement number 4 about orders",
    ]
    assert out.kept == ("FCT-002", "FCT-001", "FCT-004") and out.dropped == ()
    assert "quote" not in out.text and "words" not in out.text and "Q-0" not in out.text


def test_the_briefs_own_kind_of_a_detail_wins_over_the_derived_one() -> None:
    facts = [fact(1, "rule", topic="drivers"), fact(2, "rule", topic="drivers")]
    out = compact_ledger(facts, budget_chars=10_000, kinds={"FCT-001": "nfr", "FCT-009": "x"})
    assert out.text.splitlines()[1] == "FCT-001 [nfr] statement number 1 about drivers"
    assert out.text.splitlines()[2].startswith(f"FCT-002 [{kind_for('rule', ['drivers'])}] ")
    assert compact_line(facts[0], "nfr") == "FCT-001 [nfr] statement number 1 about drivers"


def test_the_order_of_the_facts_does_not_matter_and_nothing_is_empty() -> None:
    facts = [
        fact(i, ["rule", "constraint", "example"][i % 3], ["a", "b"][i % 2]) for i in range(30)
    ]
    assert compact_ledger(facts, budget_chars=900) == compact_ledger(
        list(reversed(facts)), budget_chars=900
    )
    empty = compact_ledger([], budget_chars=900)
    assert (empty.text, empty.kept, empty.dropped) == ("", (), ())


# ---------------------------------------------------------------------------------------------- over budget
def test_over_budget_whole_lines_leave_least_important_kind_first_and_a_note_says_how_many() -> (
    None
):
    facts = [
        fact(1, "example", "a"),
        fact(2, "constraint", "b"),
        fact(3, "rule", "c"),
        fact(4, "example", "a"),
        fact(5, "context", "c"),
    ]
    kinds = {
        f.id: str(f.type) for f in facts
    }  # the kind named by the type, so the test reads plainly
    full = compact_ledger(facts, budget_chars=10_000, kinds=kinds)
    budget = len(full.text) - 1
    out = compact_ledger(facts, budget_chars=budget, kinds=kinds)
    assert len(out.text) <= budget
    # both examples leave first (they make room for the note too), then the context; the rule and the constraint stay
    assert set(out.dropped) <= {"FCT-001", "FCT-004", "FCT-005"} and "FCT-001" in out.dropped
    assert set(ids(out.text)) == set(out.kept) and {"FCT-002", "FCT-003"} <= set(out.kept)
    assert out.text.splitlines()[-1] == (
        f"(+{len(out.dropped)} more facts left out to fit, the least important kinds first)"
    )
    for line in out.text.splitlines()[:-1]:  # every line is whole: a header or a full fact line
        assert line.startswith("# ") or line in full.text.splitlines()
    assert (
        "# a" not in out.text.splitlines()
    )  # a topic whose facts all left takes its header with it


def _note_room(count: int) -> int:
    return len(f"(+{count} more facts left out to fit, the least important kinds first)") + 1


LONG = "a statement long enough that one line is longer than the note about what left " * 2


def test_within_a_kind_the_lowest_confidence_leaves_first_then_the_oldest() -> None:
    facts = [
        fact(1, "rule", conf=0.9, text=LONG),
        fact(2, "rule", conf=0.4, text=LONG),
        fact(3, "rule", conf=0.9, text=LONG),
        fact(4, "rule", conf=0.9, text=LONG),
    ]
    kinds = dict.fromkeys((f.id for f in facts), "rule")
    full = len(compact_ledger(facts, budget_chars=10_000, kinds=kinds).text)
    line = len(compact_line(facts[0], "rule")) + 1
    out = compact_ledger(facts, budget_chars=full - line + _note_room(4), kinds=kinds)
    assert out.dropped == ("FCT-002",)
    out = compact_ledger(facts, budget_chars=full - 2 * line + _note_room(4), kinds=kinds)
    assert out.dropped == ("FCT-001", "FCT-002")


def test_the_drop_order_names_every_kind_once_and_the_cross_cutting_kinds_leave_last() -> None:
    assert sorted(DROP_ORDER) == sorted(KIND_NAMES) and len(set(DROP_ORDER)) == len(DROP_ORDER)
    assert DROP_ORDER[-3:] == ("nfr", "compliance", "constraint")
    unknown = [fact(1, "rule", text=LONG), fact(2, "rule", text=LONG)]
    kinds = {"FCT-001": "not_a_kind", "FCT-002": "other"}
    full = len(compact_ledger(unknown, budget_chars=10_000, kinds=kinds).text)
    line = len(compact_line(unknown[0], "not_a_kind")) + 1
    out = compact_ledger(unknown, budget_chars=full - line + _note_room(2), kinds=kinds)
    assert out.dropped == ("FCT-001",)  # an unknown kind leaves before every known one


def test_the_text_never_passes_the_gateways_cap_on_one_field_whatever_the_budget() -> None:
    facts = [
        fact(i, text=f"{i} " + "a long statement about the orders " * 25) for i in range(1, 400)
    ]
    out = compact_ledger(facts, budget_chars=1_000_000)
    assert len(out.text) <= UNTRUSTED_FIELD_CHARS and out.dropped
    assert len(out.kept) + len(out.dropped) == 399 and not set(out.kept) & set(out.dropped)


def test_the_cap_is_the_gateways_own() -> None:
    assert (
        UNTRUSTED_FIELD_CHARS == DEFAULT_MAX_UNTRUSTED_CHARS == GatewayConfig().max_untrusted_chars
    )
    budgets = ContextBudgets()
    assert budgets.fact_digest * budgets.chars_per_token <= UNTRUSTED_FIELD_CHARS


@settings(max_examples=60, deadline=None)
@given(
    rows=st.lists(
        st.tuples(
            st.sampled_from(["rule", "constraint", "example", "context", "number", "goal"]),
            st.sampled_from(["orders", "drivers", "money", ""]),
            st.floats(min_value=0.0, max_value=1.0),
            st.integers(min_value=1, max_value=200),
        ),
        max_size=40,
    ),
    budget=st.integers(min_value=0, max_value=4000),
)
def test_any_ledger_fits_its_budget_with_whole_lines_and_accounts_for_every_fact(
    rows: list[tuple[str, str, float, int]], budget: int
) -> None:
    facts = [
        fact(i + 1, t, topic, conf=c, text="word " * n) for i, (t, topic, c, n) in enumerate(rows)
    ]
    out = compact_ledger(facts, budget_chars=budget)
    assert len(out.text) <= budget
    assert sorted([*out.kept, *out.dropped]) == sorted(f.id for f in facts)
    assert ids(out.text) == list(out.kept)
    for line in out.text.splitlines():
        assert line.startswith(("# ", "(+")) or LINE.match(line), line


# ------------------------------------------------------------------------------- the controller's digest
def _svc(fact_digest: int) -> Service:
    config = dataclasses.replace(
        DEFAULT_CONFIG, context=dataclasses.replace(DEFAULT_CONFIG.context, fact_digest=fact_digest)
    )
    return build_service(memory=True, clock=FakeClock(), compass_config=config)


def test_the_controller_uses_the_briefs_kinds_and_logs_how_many_lines_left() -> None:
    facts = [fact(i, "rule", "orders") for i in range(1, 41)]
    brief = Brief(
        domain_facts=[DomainFact(id="FCT-001", type="rule", statement="s", kind="constraint")]
    )
    roomy = _svc(4500)
    with capture_logs() as logs:
        text = roomy.structure.fact_digest(facts, brief)
    assert ids(text) == [f.id for f in facts] and "FCT-001 [constraint] " in text
    assert not [e for e in logs if e["event"] == "structure_fact_digest_cut"]

    tight = _svc(100)  # 400 characters
    with capture_logs() as logs:
        text = tight.structure.fact_digest(facts, brief)
    cut = [e for e in logs if e["event"] == "structure_fact_digest_cut"]
    assert len(text) <= 400 and "FCT-001 [constraint] " in text  # the constraint stays
    assert len(cut) == 1 and cut[0]["dropped"] == 40 - len(ids(text))
    assert cut[0]["kept"] == len(ids(text)) and cut[0]["budget_chars"] == 400
    assert "statement" not in str(cut[0])  # counts only, never the person's words


@pytest.mark.parametrize("tokens", [4500, 6000])
def test_the_controllers_budget_never_passes_the_cap(tokens: int) -> None:
    facts = [
        fact(i, text=f"{i} " + "a long statement about the orders " * 25) for i in range(1, 400)
    ]
    text = _svc(tokens).structure.fact_digest(facts, Brief())
    assert len(text) <= min(tokens * 4, UNTRUSTED_FIELD_CHARS)


# ------------------------------------------------------------------------------------- the module calls
def detail(n: int, kind: str) -> DomainFact:
    return DomainFact(
        id=f"FCT-{n:03d}", type="rule", statement=f"detail {n} of kind {kind}", kind=kind
    )


def routing(wide: int, own: int, *, others: int = 0) -> FactRouting:
    """``wide`` cross-cutting facts (constraint, compliance, nfr in turn), ``others`` general facts of other kinds and
    ``own`` facts routed to MOD-001."""
    kinds = ("constraint", "compliance", "nfr")
    general = [detail(i, kinds[i % 3]) for i in range(1, wide + 1)]
    general += [detail(500 + i, ("context", "preference")[i % 2]) for i in range(others)]
    return FactRouting(
        by_module={"MOD-001": [detail(1000 + i, "rule") for i in range(own)]}, general=general
    )


def test_a_module_call_reads_the_cross_cutting_facts_first_and_no_other_general_fact() -> None:
    r = routing(3, 4, others=5)
    lines = sd.module_fact_lines(r, ["MOD-001"])
    assert ids("\n".join(lines)) == [
        "FCT-001",
        "FCT-002",
        "FCT-003",
        "FCT-1000",
        "FCT-1001",
        "FCT-1002",
        "FCT-1003",
    ]
    assert lines[0] == "FCT-001 [compliance] detail 1 of kind compliance"
    # a module with no facts of its own still reads them
    assert sd.module_fact_lines(r, ["MOD-404"]) == lines[:3]
    assert frozenset({"constraint", "compliance", "nfr"}) == sd.MODULE_WIDE_KINDS


def test_a_line_is_listed_once_even_when_two_modules_or_two_routes_name_it() -> None:
    shared = detail(7, "rule")
    r = FactRouting(
        by_module={"MOD-001": [shared, detail(8, "rule")], "MOD-002": [shared]},
        general=[detail(1, "nfr"), detail(1, "nfr")],
    )
    assert ids("\n".join(sd.module_fact_lines(r, ["MOD-001", "MOD-002"]))) == [
        "FCT-001",
        "FCT-007",
        "FCT-008",
    ]


@pytest.mark.parametrize(
    ("wide", "own", "kept_wide", "kept_own"),
    [
        (0, 200, 0, 120),  # no cross-cutting fact: exactly as before
        (25, 50, 25, 50),  # the freight case: everything fits
        (25, 100, 25, 95),  # too many: the module's own facts are cut, never the cross-cutting ones
        (150, 30, 90, 30),  # many cross-cutting facts take the room the module does not use
        (150, 100, 60, 60),  # both too many: neither crowds out the other
    ],
)
def test_the_120_line_limit_cuts_the_modules_own_facts_before_the_cross_cutting_ones(
    wide: int, own: int, kept_wide: int, kept_own: int
) -> None:
    lines = sd.module_fact_lines(routing(wide, own), ["MOD-001"])
    listed = ids("\n".join(lines))
    assert len(lines) <= sd.MAX_FACT_LINES and len(set(listed)) == len(listed)
    got_wide = [i for i in listed if int(i.split("-")[1]) < 1000]
    got_own = [i for i in listed if int(i.split("-")[1]) >= 1000]
    assert (len(got_wide), len(got_own)) == (kept_wide, kept_own)
    assert listed == [*got_wide, *got_own]  # the cross-cutting ones go first
    assert got_wide == [f"FCT-{i:03d}" for i in range(1, kept_wide + 1)]  # in their order
