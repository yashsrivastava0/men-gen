"""spec.book.screen_works: the fixed half of one main screen or up to three ordinary ones; also their second writing.

The validators hold only what makes an answer unusable. Everything else (an answer that is missing, a wrong source, a word
about the form) goes back as a question of the second writing, which changes single rows: a second miss here would throw a
whole good sheet away for its baseline."""

from __future__ import annotations

import re
from collections import Counter

from mde_spec_agent.lanes.book.maker import make, short_enough
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_agent.lanes.book.screen_works.mock import handle
from mde_spec_agent.lanes.book.screen_works.schema import ScreenWorksIn, ScreenWorksOut

NEW = re.compile(r"\bNEW-\d+\b")
TABLES = tuple(n for n in ScreenWorksOut.model_fields if n not in ("closed", "drop"))


def key_of(text: str) -> str:
    """``SCR-003.send_order`` or ``send_order`` -> ``send_order``."""
    return re.sub(r"^SCR-\d+\.", "", text.strip())


def rows_fit(given: ScreenWorksIn, out: ScreenWorksOut) -> list[str]:
    """Every screen has its sheet, every row belongs to one of them, every row of a button finds its button."""
    asked, errors = given.screens, list[str]()
    for table in TABLES:
        for row in getattr(out, table):
            if row.screen not in asked:
                errors.append(f"{table}: {row.screen!r} is none of the screens asked for ({', '.join(asked)})")  # fmt: skip
    keys = Counter((r.screen, key_of(r.key)) for t in (out.parts, out.inputs, out.actions) for r in t)  # fmt: skip
    for (screen, key), n in keys.items():
        if n > 1:
            errors.append(f"{screen}: the key {key} stands {n} times; each part, input and button needs its own")  # fmt: skip
    moments = Counter((r.screen, key_of(r.key).removeprefix("m.")) for r in out.moments)
    errors += [f"{s}: the moment {k} stands {n} times" for (s, k), n in moments.items() if n > 1]
    known = {(r.screen, key_of(r.key)) for r in out.actions}
    for table in (out.checks, out.sends, out.failures, out.other_ways):
        for row in table:
            key = key_of(row.action)
            if (row.screen, key) not in known and not _stands(given, row.screen, key):
                errors.append(f"{row.screen}: there is a row for the button {key}, but no such button")  # fmt: skip
    if not given.asked:
        for screen in asked:
            rows = [r for r in out.screens if r.screen == screen and r.job]
            if not rows or not any(s == screen for s, _ in keys):
                errors.append(f"{screen} has no sheet: it needs a row in screens and its parts, inputs and buttons")  # fmt: skip
    return list(dict.fromkeys(errors))


def _stands(given: ScreenWorksIn, screen: str, key: str) -> bool:
    return bool(re.search(rf"(?<![\w.-]){re.escape(f'{screen}.{key}')}(?![\w-])", given.sheet))


def names_asked(given: ScreenWorksIn, out: ScreenWorksOut) -> list[str]:
    """A placeholder is explained, and an explained one is used."""
    told = {r.placeholder for r in out.needs_names}
    rest = out.model_copy(update={"needs_names": []}).model_dump_json()
    return [f"{n} is used, but needs_names does not say what it is" for n in sorted(set(NEW.findall(rest)) - told)]  # fmt: skip


def every_question(given: ScreenWorksIn, out: ScreenWorksOut) -> list[str]:
    told = {r.question.strip().rstrip(".:") for r in out.closed if r.where or r.because or r.still_open}  # fmt: skip
    return [f"{q} has no row in closed: name the rows that answer it, or say why none is needed" for q in given.asked if q not in told]  # fmt: skip


CALL = make(
    "screen_works",
    version=1,
    given=ScreenWorksIn,
    answer=ScreenWorksOut,
    route="standard",
    # a cheap model at "high" thought until the cap before it answered; see D-484
    effort="medium",
    untrusted=(
        "order",
        "everywhere",
        "facts",
        "lines",
        "features",
        "decisions",
        "refused",
        "research",
        "names",
        "other_calls",
        "neighbours",
        "sheet",
        "arrives",
        "questions",
        "examples",
    ),
    fallback=handle,
    validators=(rows_fit, names_asked, every_question, sources_hold, short_enough),
    # one main screen on a cheap model filled 32,000 and was asked twice (live run A)
    max_output_tokens=48000,
    timeout_s=900.0,
)
