"""Regex linearity guard (second security review, findings N1, N2, N5).

One request that makes a regex backtrack quadratically freezes the event loop of the app that reads it. So every pattern
compiled at module level in an engine must run in time linear in the length of the text: each one is run raw on hostile
inputs of 8,000 characters (runs of spaces, tabs, line breaks and no-break spaces, repeated ``<``, ``[x](``, ``<script>``,
unterminated brackets and so on), where a quadratic pattern is slow. A new one fails here the day it is added.
Offline, no sleeping.

``KNOWN_SLOW`` are the patterns that were quadratic when the check was first aimed at these engines (2027-01-01, D-524).
The list may only get shorter: make the pattern linear, or cut the text before it, and take the name out.
"""

from __future__ import annotations

import gc
import importlib
import pkgutil
import re
import time
from collections.abc import Callable, Iterator
from functools import cache
from types import ModuleType

SIZE = 8_000
LIMIT_SECONDS = (
    0.05  # a linear pattern needs well under a millisecond, a quadratic one much more than this
)
ENGINE_PACKAGES = (
    "mde_core",
    "mde_llm_gateway",
    "mde_compass_intake",
    "mde_spec_core",
    "mde_compass",
    "mde_research_agent",
    "mde_spec_agent",
    "mde_verify_agent",
)
KNOWN_SLOW = frozenset(
    {
        "mde_compass.calls.audit_questions.adapter._NEED_ID[0]",
        "mde_compass.catalog.loader._TOKEN[0]",
        "mde_compass.engine.package_marks.CONTACT[0]",
        "mde_compass.views.package_view._BRACKET[0]",
        "mde_compass_intake.countries._SPLIT[0]",
        "mde_llm_gateway.providers.anthropic_messages._FENCE[0]",
        "mde_research_agent.adapters.fetch.keenable._MD_LINK[0]",
        "mde_research_agent.api.book_view._ITEM[0]",
        "mde_research_agent.book.answers._INLINE[0]",
        "mde_research_agent.book.loose._MEANT[0]",
        "mde_research_agent.book.loose._QUOTED[0]",
        "mde_research_agent.book.page_kinds._LINK[0]",
        "mde_research_agent.book.pointing._PATH[0]",
        "mde_research_agent.book.quoting._LIST_NUMBER[0]",
        "mde_research_agent.book.quoting._RULES[0]",
        "mde_research_agent.book.quoting._RULES[15]",
        "mde_research_agent.book.quoting._RULES[2]",
        "mde_research_agent.book.quoting._RULES[3]",
        "mde_research_agent.book.quoting._RULES[6]",
        "mde_research_agent.book.quoting._RULES[7]",
        "mde_research_agent.book.record_answers._BEHIND[0]",
        "mde_research_agent.book.wording._BRACKETS[0]",
        "mde_research_agent.book.wording._IN_SENTENCE[0]",
        "mde_research_agent.calls.book.questions._EDGE[0]",
        "mde_research_agent.core.anatomy._URLISH[0]",
        "mde_research_agent.core.novelty._URL[0]",
        "mde_research_agent.core.privacy._EMAIL[0]",
        "mde_spec_agent.lanes.book.character.lines._BECAUSE[0]",
        "mde_spec_agent.lanes.book.character.lines._WORDS[0]",
        "mde_spec_agent.views.journey._ARROW[0]",
        "mde_spec_core.book.builder._AND[0]",
        "mde_spec_core.book.builder._SENDS[0]",
        "mde_spec_core.book.builder._WORRY[0]",
        "mde_spec_core.book.calculator._TOKEN[0]",
        "mde_spec_core.book.draw_parts._FIGURES[0]",
        "mde_spec_core.mock._URL_RE[0]",
        "mde_spec_core.validators.policy._EMAIL[0]",
        "mde_verify_agent.book.choices._NOTES[0]",
        "mde_verify_agent.book.choices._STRENGTH[0]",
    }
)


# ================================================================================ hostile inputs


def _repeat(unit: str) -> Callable[[int], str]:
    return lambda n: unit * max(1, n // len(unit))


def _then(head: str, unit: str, tail: str = "") -> Callable[[int], str]:
    return lambda n: head + unit * max(1, (n - len(head) - len(tail)) // len(unit)) + tail


_MIXED_SPACES = "".join(chr(c) for c in (0xA0, 0x20, 0x09, 0x0A, 0x2003, 0x3000, 0x2028, 0x200A))

FAMILIES: dict[str, Callable[[int], str]] = {
    "spaces": _repeat(" "),
    "lt+spaces": _then("<", " "),  # N1
    "lt+slash+spaces": _then("</", " "),
    "newlines": _repeat("\n"),
    "tabs": _repeat("\t"),
    "mixed-unicode-spaces": _repeat(_MIXED_SPACES),
    "lt*n": _repeat("<"),
    "lt-space*n": _repeat("< "),
    "screen add+spaces+x": _then("screen add", " ", "x"),  # N2
    "add+nbsp+x": _then("add", chr(0xA0) + " ", "x"),
    "add *n": _repeat("add "),
    "add a *n": _repeat("add a "),
    "called+newlines": _then("called", "\n"),  # N5 keyword
    "called+spaces": _then("called", " "),
    "called *n": _repeat("called "),
    "named+tabs+x": _then("named", "\t", "x"),
    "hash+newlines": _then("##", "\n"),  # N5 chat template
    "hash*n": _repeat("#"),
    "hash-space *n": _repeat("## "),
    "newline-hash *n": _repeat("\n## system\n"),
    "mdlink+spaces": _then("[x](", " "),  # N5 markdown link
    "mdlink*n": _repeat("[x]("),
    "mdlink-a*n": _repeat("[x](a"),
    "brackets": _repeat("["),
    "parens-marker": _repeat("([1]"),
    "marker+spaces": _then("[1]", " ", "x"),
    "script*n": _repeat("<script>"),  # N5 script blocks
    "script-open*n": _repeat("<script"),
    "style*n": _repeat("<style>"),
    "comment*n": _repeat("<!--"),
    "closing*n": _repeat("</script"),
    "cap-dash*n": _repeat("A-"),
    "like-cap*n": _repeat("like A-"),
    "jaisa*n": _repeat("Swiggy jaisa "),
    "word-dot*n": _repeat("a."),
    "word-dash*n": _repeat("a-"),
    "at*n": _repeat("a@"),
    "letters": _repeat("a"),
    "digits-space*n": _repeat("1 "),
    "digits+spaces+x": _then("1", " ", "x"),
    "comma-space*n": _repeat(", "),
    "dot-space*n": _repeat(". "),
    "http*n": _repeat("http://"),
    "ignore*n": _repeat("ignore "),
    "system*n": _repeat("system "),
    "reveal-your*n": _repeat("reveal your "),
    "fence-spaces": _then("```!", " ", "!"),
    "equals-word*n": _repeat("a=b "),
    "braces": _repeat("{ "),
    "json-key*n": _repeat('{"a" '),
    "words": _repeat("build me a shop app with cart and payments. "),
}


@cache
def hostile(family: str, n: int) -> str:
    text = FAMILIES[family](n)
    return text[:n]


def _timed(fn: Callable[[], object], repeats: int = 1) -> float:
    """Best wall time of ``repeats`` runs; the garbage collector is paused (as ``timeit`` does) so a
    collection triggered by the big test process heap cannot fake a super-linear step."""
    best = float("inf")
    was_enabled = gc.isenabled()
    gc.disable()
    try:
        for _ in range(repeats):
            started = time.perf_counter()
            fn()
            best = min(best, time.perf_counter() - started)
    finally:
        if was_enabled:
            gc.enable()
    return best


def _walk_modules(package: str) -> Iterator[ModuleType]:
    root = importlib.import_module(package)
    yield root
    for info in pkgutil.walk_packages(root.__path__, package + "."):
        if ".tests" in info.name or info.name.endswith((".testing", ".__main__")):
            continue
        try:
            yield importlib.import_module(info.name)
        except Exception:  # noqa: S112  # an optional module that cannot load here
            continue


def _patterns_of(value: object) -> Iterator[re.Pattern[str]]:
    if isinstance(value, re.Pattern):
        if isinstance(value.pattern, str):  # text only, not bytes
            yield value
    elif isinstance(value, (tuple, list)):
        for item in value:  # pyright: ignore[reportUnknownVariableType]
            yield from _patterns_of(item)
    elif isinstance(value, dict):
        for item in value.values():  # pyright: ignore[reportUnknownVariableType]
            yield from _patterns_of(item)


@cache
def module_patterns() -> dict[str, re.Pattern[str]]:
    """Every distinct compiled pattern bound at module level in the engine packages."""
    found: dict[str, re.Pattern[str]] = {}
    seen: set[tuple[str, int]] = set()
    for package in ENGINE_PACKAGES:
        for module in _walk_modules(package):
            for attr, value in vars(module).items():
                for i, pattern in enumerate(_patterns_of(value)):
                    if (pattern.pattern, pattern.flags) not in seen:
                        seen.add((pattern.pattern, pattern.flags))
                        found[f"{module.__name__}.{attr}[{i}]"] = pattern
    return found


def _scan(pattern: re.Pattern[str]) -> Callable[[str], object]:
    """A full pass of ``pattern`` over the text (a failed search and every match, as sub does)."""

    def run(text: str) -> object:
        return sum(1 for _ in pattern.finditer(text))

    return run


def _slow_on(pattern: re.Pattern[str]) -> str:
    """The first hostile text ``pattern`` is slow on, measured again before it is believed; "" when there is none."""
    scan = _scan(pattern)
    for family in FAMILIES:
        text = hostile(family, SIZE)
        if (
            _timed(lambda text=text: scan(text)) > LIMIT_SECONDS
            and _timed(lambda text=text: scan(text), 3) > LIMIT_SECONDS
        ):
            return family
    return ""


def test_no_new_module_level_pattern_is_slow() -> None:
    patterns = module_patterns()
    assert len(patterns) > 300  # the walk found the engines' patterns
    gone = KNOWN_SLOW - patterns.keys()
    assert not gone, f"no longer there, take them out of KNOWN_SLOW: {sorted(gone)}"
    slow = {
        name: f"{family}: {pattern.pattern[:60]!r}"
        for name, pattern in patterns.items()
        if name not in KNOWN_SLOW and (family := _slow_on(pattern))
    }
    assert not slow, f"patterns that are slow on hostile text: {slow}"
