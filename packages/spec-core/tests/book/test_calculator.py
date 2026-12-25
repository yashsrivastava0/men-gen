"""The calculator behind check 6: exact, no code is ever run, and its messages name what is wrong."""

from __future__ import annotations

from decimal import Decimal
from fractions import Fraction
from pathlib import Path

import pytest

from mde_spec_core.book.calculator import (
    CannotCalculate,
    calculate,
    inputs_of,
    names_in,
    shown,
    wrong_example,
)
from mde_spec_core.book.works import RuleExample

SOURCE = Path(__file__).parents[2] / "src/mde_spec_core/book/calculator.py"


@pytest.mark.parametrize(
    ("formula", "want"),
    [
        ("2 * 480 + 40 * 55", "3160"),
        ("2 × 4.80 + 40 × 0.55", "31.6"),
        ("0.1 + 0.2", "0.3"),
        ("(3 + 4) * -2", "-14"),
        ("- (2 - 5)", "3"),
        ("10 / 4", "2.5"),
        ("17 % 5", "2"),
        ("2000 * 10%", "200"),
        ("2000 * 10% + 5", "205"),
        ("round(2.5)", "3"),
        ("round(-2.5)", "-3"),
        ("round(10 / 3, 2)", "3.33"),
        ("floor(7 / 2) + ceil(7 / 2)", "7"),
        ("min(3, 1, 2) + max(4, 9)", "10"),
        ("sum(1, 2, 3)", "6"),
        ("1 / 3", "1/3"),
    ],
)
def test_it_works_out_plain_arithmetic_exactly(formula: str, want: str):
    assert shown(calculate(formula)) == want


def test_names_stand_for_numbers_and_for_lists():
    values = {"lines.quantity": [2, 40], "lines.price": ["480", Decimal(55)], "fee": 300}
    assert calculate("sum(lines.quantity * lines.price) + fee", values) == 3460
    assert calculate("count(lines.price)", values) == 2
    assert calculate("sum(lines.price - 5)", values) == 525
    assert names_in("sum(lines.quantity * lines.price) + fee") == ["lines.quantity", "lines.price", "fee"]  # fmt: skip
    assert names_in("sum + 1") == ["sum"]  # a name without a bracket is a name
    with pytest.raises(CannotCalculate):
        names_in("what was paid, minus the rest")


@pytest.mark.parametrize(
    ("formula", "why"),
    [
        ("2 *", "ends too early"),
        ("(2 + 3", "missing"),
        ("2 3", "nothing was expected"),
        ("4 / 0", "zero"),
        ("4 % 0", "zero"),
        ("price * 2", "has no value"),
        ("2 ** 3", "a number is needed"),
        ("__import__('os')", "cannot be read"),
        ("round(1, 2, 3)", "one number"),
        ("round(1, 99)", "decimals"),
        ("(" * 60 + "1" + ")" * 60, "brackets"),
        ("1+" * 2000 + "1", "too long"),
    ],
)
def test_what_it_cannot_read_gets_a_reason(formula: str, why: str):
    with pytest.raises(CannotCalculate, match=why):
        calculate(formula)


def test_lists_that_do_not_fit_and_a_list_as_result_are_errors():
    with pytest.raises(CannotCalculate, match="do not fit"):
        calculate("sum(a * b)", {"a": [1, 2], "b": [1, 2, 3]})
    with pytest.raises(CannotCalculate, match="gives a list"):
        calculate("a * 2", {"a": [1, 2]})


def test_inputs_that_only_explain_are_left_out():
    got = inputs_of(["lines.quantity=2, 40", "fee = 300", "two things at 480", "x=many"])
    assert got == {"lines.quantity": [2, 40], "fee": 300}


def test_an_example_is_right_wrong_or_only_words():
    good = RuleExample(formula="sum(n * price)", inputs=["n=2, 40", "price=480, 55"], expected="3160")  # fmt: skip
    assert wrong_example(good) == ""
    assert wrong_example(RuleExample(text="At 19:59 yes, at 20:00 no.")) == ""
    bad = good.model_copy(update={"expected": "3150"})
    assert "gives 3160, not 3150" in wrong_example(bad)
    assert "one plain number" in wrong_example(good.model_copy(update={"expected": "31.60 in all"}))
    assert "cannot be worked out" in wrong_example(RuleExample(formula="n * 2", expected="4"))


def test_nothing_is_run_as_code():
    text = SOURCE.read_text(encoding="utf-8")
    assert "eval(" not in text and "exec(" not in text
    assert calculate("7", {"unused": Fraction(1, 3)}) == 7
