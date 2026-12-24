"""The one reader of ``checklist.yaml``: the lines that must be known before an app can be built, what each one is while
nobody said anything about it, and the word lists the package talk needs (hard rule 8: data, not logic). A typo raises
``CatalogError`` when the file is first read."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, cast, get_args

import yaml

from mde_compass.catalog.loader import CatalogError

PATH = Path(__file__).with_name("checklist.yaml")
Unsaid = Literal["only_user", "follows", "usual", "look_up", "can_wait"]
AskedIn = Literal["questions", "features", "look", "never"]
Text = dict[str, str]  # language -> text


@dataclass(frozen=True)
class PlainOption:
    label: Text
    means: Text


@dataclass(frozen=True)
class PlainQuestion:
    """The question asked when no model is available. It fits any app, so it quotes nothing and pretends nothing."""

    question: Text
    why: Text
    options: tuple[PlainOption, ...]
    safe: int | None = None  # the option we would take ourselves
    reason: Text | None = None


@dataclass(frozen=True)
class Line:
    id: str
    what: str
    unsaid: Unsaid
    asked_in: AskedIn
    cost: int
    slots: tuple[str, ...]
    cues: tuple[str, ...]
    settles: tuple[str, ...]  # said outright: the line is answered by these words alone
    look_for: str
    changes: Text
    only_with_others: bool
    many_cases: bool  # one answered case leaves the others open
    alone: PlainQuestion | None


@dataclass(frozen=True)
class Refusals:
    start: tuple[str, ...]
    after: tuple[str, ...]
    before: tuple[str, ...]
    not_a_refusal: frozenset[str]
    list_titles: tuple[str, ...]


@dataclass(frozen=True)
class AsksUs:
    """How a person asks us something in an answer box (``engine/question_back.py``)."""

    explain: tuple[str, ...]
    why: tuple[str, ...]
    answer: tuple[str, ...]
    proposes: tuple[str, ...]
    asks_with: tuple[str, ...]
    wants_words: tuple[str, ...]
    which: Text


@dataclass(frozen=True)
class Checklist:
    lines: tuple[Line, ...]
    unclear: PlainQuestion  # "{answer}" is what the person wrote
    decide_all: tuple[str, ...]
    others: tuple[str, ...]
    asks_us: AsksUs
    refusals: Refusals
    also_called: tuple[tuple[str, ...], ...]
    never_ask: dict[str, tuple[str, ...]]
    general_words: tuple[str, ...]  # words that do not say which app it is

    def line(self, line_id: str) -> Line | None:
        return next((x for x in self.lines if x.id == line_id), None)


def _fail(where: str, why: str) -> CatalogError:
    return CatalogError(f"checklist.yaml {where}: {why}")


def _text(raw: Any, where: str) -> Text:
    if not isinstance(raw, dict) or any(
        not isinstance(raw.get(lang), str) or not raw[lang].strip() for lang in ("en", "hi")
    ):
        raise _fail(where, "needs a text in en and hi")
    return {str(k): str(v).strip() for k, v in raw.items()}


def _words(raw: Any, where: str) -> tuple[str, ...]:
    """A flat list, or lists per language joined into one (people mix languages)."""
    lists = list(raw.values()) if isinstance(raw, dict) else [raw or []]
    if any(not isinstance(x, list) for x in lists):
        raise _fail(where, "must be a list of words")
    return tuple(dict.fromkeys(str(w).strip() for x in lists for w in x if str(w).strip()))


def _plain(raw: Any, where: str) -> PlainQuestion | None:
    if raw is None:
        return None
    options = tuple(
        PlainOption(
            _text(o.get("label"), f"{where}.label"), _text(o.get("means"), f"{where}.means")
        )
        for o in raw.get("options") or []
    )
    safe = raw.get("safe")
    if not 3 <= len(options) <= 5:
        raise _fail(where, "a plain question has three to five options")
    if safe is not None and not (isinstance(safe, int) and 0 <= safe < len(options)):
        raise _fail(where, "safe must be the index of an option")
    return PlainQuestion(
        question=_text(raw.get("question"), f"{where}.question"),
        why=_text(raw.get("why"), f"{where}.why"),
        options=options,
        safe=safe,
        reason=_text(raw["reason"], f"{where}.reason") if safe is not None else None,
    )


def _line(raw: dict[str, Any]) -> Line:
    where = str(raw.get("id") or "line")
    unsaid, asked_in, cost = raw.get("unsaid"), raw.get("asked_in"), raw.get("cost")
    if unsaid not in get_args(Unsaid) or asked_in not in get_args(AskedIn):
        raise _fail(where, f"unknown unsaid {unsaid!r} or asked_in {asked_in!r}")
    if not isinstance(cost, int) or not 1 <= cost <= 5:
        raise _fail(where, "cost must be 1 to 5")
    if not str(raw.get("what") or "").strip():
        raise _fail(where, "says not what must be known")
    line = Line(
        id=where,
        what=str(raw["what"]).strip(),
        unsaid=cast("Unsaid", unsaid),
        asked_in=cast("AskedIn", asked_in),
        cost=cost,
        slots=tuple(str(s) for s in raw.get("slots") or []),
        cues=_words(raw.get("cues"), where),
        settles=_words(raw.get("settles"), where),
        look_for=str(raw.get("look_for") or "").strip(),
        changes=_text(raw.get("changes"), f"{where}.changes"),
        only_with_others=bool(raw.get("only_with_others")),
        many_cases=bool(raw.get("many_cases")),
        alone=_plain(raw.get("alone"), f"{where}.alone"),
    )
    if line.asked_in == "questions" and (line.alone is None or not line.look_for):
        raise _fail(where, "a line that may be asked needs look_for and a plain question")
    return line


def parse(raw: Any) -> Checklist:
    if not isinstance(raw, dict):
        raise _fail("file", "must be a map")
    lines = tuple(_line(r) for r in raw.get("lines") or [])
    if [x.id for x in lines] != [f"N{i:02d}" for i in range(1, 49)]:
        raise _fail("lines", "must be N01 to N48, in order")
    refusals = raw.get("refusals") or {}
    never = raw.get("never_ask") or {}
    if set(never) != {"look", "files", "size", "topic"}:
        raise _fail("never_ask", "must be look, files, size and topic")
    general = _words(raw.get("general_words"), "general_words")
    if not general:
        raise _fail("general_words", "is missing")
    asks = raw.get("asks_us") or {}
    lists = ("explain", "why", "answer", "proposes", "asks_with", "wants_words")
    if set(asks) != {*lists, "which"}:
        raise _fail("asks_us", f"must be {', '.join(lists)} and which")
    unclear = _plain(raw.get("unclear"), "unclear")
    if unclear is None:
        raise _fail("unclear", "is missing")
    return Checklist(
        lines=lines,
        unclear=unclear,
        decide_all=_words(raw.get("decide_all"), "decide_all"),
        others=_words(raw.get("others"), "others"),
        asks_us=AsksUs(
            **{k: _words(asks[k], f"asks_us.{k}") for k in lists},
            which=_text(asks["which"], "asks_us.which"),
        ),
        refusals=Refusals(
            start=_words(refusals.get("start"), "refusals.start"),
            after=_words(refusals.get("after"), "refusals.after"),
            before=_words(refusals.get("before"), "refusals.before"),
            list_titles=_words(refusals.get("list_titles"), "refusals.list_titles"),
            not_a_refusal=frozenset(_words(refusals.get("not_a_refusal"), "refusals")),
        ),
        also_called=tuple(_words(g, "also_called") for g in raw.get("also_called") or []),
        never_ask={k: _words(v, f"never_ask.{k}") for k, v in never.items()},
        general_words=general,
    )


@lru_cache(maxsize=1)
def checklist() -> Checklist:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))
