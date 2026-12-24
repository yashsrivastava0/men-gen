"""A small calculator that proves the numbers of the book (check 6). It reads text and never runs it as code.

It knows whole and decimal numbers, ``+ - * /``, brackets, ``%`` and ``min max round floor ceil sum count``. Everything is
exact (fractions), so 9.60 + 22.00 is 31.60 and nothing is lost on the way. Two readings to know:

* ``%`` before a number, a name or a bracket is the rest of a division (``17 % 5``); otherwise it means "of a hundred"
  (``total * 10%``).
* ``round`` rounds a half away from zero, as on a bill; ``round(x, 2)`` keeps two decimals.

Names are fields (``lines.price``). A name may stand for a list of numbers: lists are combined row by row, and ``sum``,
``count``, ``min`` and ``max`` bring them back to one number: ``sum(lines.quantity * lines.price)``.
"""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Mapping, Sequence
from decimal import Decimal
from fractions import Fraction
from itertools import pairwise

from .works import RuleExample

Number = Fraction
Value = Fraction | list[Fraction]
Given = int | str | Decimal | Fraction | Sequence[int | str | Decimal | Fraction]

FUNCTIONS = ("min", "max", "round", "floor", "ceil", "sum", "count")
LONGEST = 2000
DEEPEST = 40
_TOKEN = re.compile(
    r"\s*(?:(?P<number>\d+(?:\.\d+)?)|(?P<name>[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)|(?P<sign>[-+*/%(),]))"
)
_ALIKE = {"×": "*", "·": "*", "÷": "/", ":": "/", "−": "-", "–": "-"}
_NUMBER = re.compile(r"^-?\d+(?:\.\d+)?$")


class CannotCalculate(ValueError):
    """The formula cannot be read or worked out; the text says why, for the writer."""


def _tokens(formula: str) -> list[tuple[str, str]]:
    if len(formula) > LONGEST:
        raise CannotCalculate("the formula is too long")
    text = formula
    for a, b in _ALIKE.items():
        text = text.replace(a, b)
    out: list[tuple[str, str]] = []
    at = 0
    text = text.rstrip()
    while at < len(text):
        m = _TOKEN.match(text, at)
        if m is None or m.end() == at:
            raise CannotCalculate(f"“{text[at : at + 12].strip()}” cannot be read as arithmetic")
        kind = str(m.lastgroup)
        out.append((kind, m[kind]))
        at = m.end()
    return out


def names_in(formula: str) -> list[str]:
    """The names a formula uses, functions left out. A formula that cannot be read raises :class:`CannotCalculate`; so does
    a sentence: two names never stand beside each other in arithmetic."""
    tokens = _tokens(formula)
    if any(a[0] != "sign" and b[0] != "sign" for a, b in pairwise(tokens)):
        raise CannotCalculate("this is a sentence, not arithmetic")
    return list(
        dict.fromkeys(
            text
            for n, (kind, text) in enumerate(tokens)
            if kind == "name"
            and not (text in FUNCTIONS and tokens[n + 1 : n + 2] == [("sign", "(")])
        )
    )


def number(value: int | str | Decimal | Fraction) -> Fraction:
    if isinstance(value, bool):
        raise CannotCalculate("yes or no is no number")
    if isinstance(value, str):
        text = value.strip().replace("−", "-")
        if not _NUMBER.match(text):
            raise CannotCalculate(f"“{value}” is no number")
        return Fraction(text)
    return Fraction(value)


def _rows(a: Value, b: Value) -> tuple[list[Fraction], list[Fraction]] | None:
    if not isinstance(a, list) and not isinstance(b, list):
        return None
    left = a if isinstance(a, list) else [a] * len(b if isinstance(b, list) else [])
    right = b if isinstance(b, list) else [b] * len(left)
    if len(left) != len(right):
        raise CannotCalculate(f"two lists of {len(left)} and {len(right)} numbers do not fit")
    return left, right


def _both(a: Value, b: Value, one: Callable[[Fraction, Fraction], Fraction]) -> Value:
    pair = _rows(a, b)
    if pair is None:
        assert isinstance(a, Fraction)
        assert isinstance(b, Fraction)
        return one(a, b)
    return [one(x, y) for x, y in zip(*pair, strict=True)]


def _divide(a: Fraction, b: Fraction) -> Fraction:
    if b == 0:
        raise CannotCalculate("it divides by zero")
    return a / b


def _rest(a: Fraction, b: Fraction) -> Fraction:
    if b == 0:
        raise CannotCalculate("it divides by zero")
    return a - b * math.floor(a / b)


def _round(x: Fraction, digits: int = 0) -> Fraction:
    step = Fraction(10) ** digits
    up = math.floor(abs(x) * step + Fraction(1, 2))
    return Fraction(up if x >= 0 else -up) / step


class _Reader:
    def __init__(self, tokens: list[tuple[str, str]], values: Mapping[str, Value]) -> None:
        self.tokens, self.values, self.at, self.deep = tokens, values, 0, 0

    def _next(self, n: int = 0) -> tuple[str, str]:
        return self.tokens[self.at + n] if self.at + n < len(self.tokens) else ("end", "")

    def _sign(self, *signs: str) -> str:
        kind, text = self._next()
        if kind == "sign" and text in signs:
            self.at += 1
            return text
        return ""

    def _need(self, sign: str) -> None:
        if not self._sign(sign):
            raise CannotCalculate(f"“{sign}” is missing")

    def all(self) -> Value:
        out = self.sum()
        if self._next()[0] != "end":
            raise CannotCalculate(f"“{self._next()[1]}” stands where nothing was expected")
        return out

    def sum(self) -> Value:
        self.deep += 1
        if self.deep > DEEPEST:
            raise CannotCalculate("too many brackets")
        out = self.product()
        while sign := self._sign("+", "-"):
            plus = sign == "+"
            out = _both(out, self.product(), lambda a, b, plus=plus: a + b if plus else a - b)
        self.deep -= 1
        return out

    def product(self) -> Value:
        out = self.signed()
        while sign := self._sign("*", "/", "%"):
            if sign == "*":
                out = _both(out, self.signed(), lambda a, b: a * b)
            elif sign == "/":
                out = _both(out, self.signed(), _divide)
            else:
                out = _both(out, self.signed(), _rest)
        return out

    def signed(self) -> Value:
        minus = False
        while sign := self._sign("-", "+"):
            minus ^= sign == "-"
        out = self.one()
        while self._next() == ("sign", "%") and not self._starts(self._next(1)):
            self.at += 1
            out = _both(out, Fraction(100), _divide)
        return _both(out, Fraction(-1), lambda a, b: a * b) if minus else out

    @staticmethod
    def _starts(token: tuple[str, str]) -> bool:
        return token[0] in ("number", "name") or token == ("sign", "(")

    def one(self) -> Value:
        kind, text = self._next()
        self.at += 1
        if kind == "number":
            return Fraction(text)
        if kind == "name" and text in FUNCTIONS and self._next() == ("sign", "("):
            return self._function(text)
        if kind == "name":
            if text not in self.values:
                raise CannotCalculate(f"“{text}” has no value")
            return self.values[text]
        if (kind, text) == ("sign", "("):
            out = self.sum()
            self._need(")")
            return out
        raise CannotCalculate(
            "it ends too early" if kind == "end" else f"“{text}” stands where a number is needed"
        )

    def _function(self, name: str) -> Value:
        self._need("(")
        args = [self.sum()]
        while self._sign(","):
            args.append(self.sum())
        self._need(")")
        if name in ("sum", "count", "min", "max"):
            flat = [x for a in args for x in (a if isinstance(a, list) else [a])]
            if name == "sum":
                return sum(flat, Fraction(0))
            if name == "count":
                return Fraction(len(flat))
            if not flat:
                raise CannotCalculate(f"{name} of nothing")
            return min(flat) if name == "min" else max(flat)
        digits = 0
        if name == "round" and len(args) == 2:
            second = args.pop()
            if isinstance(second, list) or second.denominator != 1 or not 0 <= second <= 6:
                raise CannotCalculate("round takes 0 to 6 decimals")
            digits = int(second)
        if len(args) != 1:
            raise CannotCalculate(f"{name} takes one number")
        work: dict[str, Callable[[Fraction], Fraction]] = {
            "round": lambda x: _round(x, digits),
            "floor": lambda x: Fraction(math.floor(x)),
            "ceil": lambda x: Fraction(math.ceil(x)),
        }
        x = args[0]
        return [work[name](y) for y in x] if isinstance(x, list) else work[name](x)


def calculate(formula: str, values: Mapping[str, Given] | None = None) -> Fraction:
    """The one number a formula gives. ``values`` maps a name to a number or to a list of numbers."""
    known: dict[str, Value] = {
        name: [number(x) for x in v]
        if isinstance(v, Sequence) and not isinstance(v, str)
        else number(v)
        for name, v in (values or {}).items()
    }
    out = _Reader(_tokens(formula), known).all()
    if isinstance(out, list):
        raise CannotCalculate("it gives a list; put sum, count, min or max around it")
    return out


def shown(x: Fraction) -> str:
    """``3160``, ``31.6``, or a fraction when no decimal is exact."""
    if x.denominator == 1:
        return str(x.numerator)
    rest = x.denominator
    for p in (2, 5):
        while rest % p == 0:
            rest //= p
    if rest != 1:
        return f"{x.numerator}/{x.denominator}"
    return format((Decimal(x.numerator) / Decimal(x.denominator)).normalize(), "f")


def inputs_of(rows: Sequence[str]) -> dict[str, list[Fraction] | Fraction]:
    """``["lines.quantity=2, 40", "fee=300"]`` as values. A row that is no ``name=number`` only explains and is left out."""
    out: dict[str, list[Fraction] | Fraction] = {}
    for row in rows:
        name, sign, right = row.partition("=")
        name = name.strip()
        if not sign or not re.fullmatch(r"[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*", name):
            continue
        parts = [p.strip() for p in right.split(",")]
        if all(_NUMBER.match(p) for p in parts):
            out[name] = [Fraction(p) for p in parts] if len(parts) > 1 else Fraction(parts[0])
    return out


def wrong_example(example: RuleExample) -> str:
    """ "" when the example is right or holds nothing to work out; else what is wrong, in words a writer can act on."""
    if not example.formula.strip():
        return ""
    try:
        got = calculate(example.formula, inputs_of(example.inputs))
    except CannotCalculate as exc:
        return f"The formula “{example.formula}” cannot be worked out: {exc}."
    wanted = example.expected.strip()
    try:
        right = got == number(wanted)
    except CannotCalculate:
        return f"expected must be one plain number, not “{wanted}”; the formula gives {shown(got)}."
    if right:
        return ""
    return f"“{example.formula}” gives {shown(got)}, not {wanted}."
