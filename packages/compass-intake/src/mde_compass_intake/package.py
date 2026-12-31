"""The complete package Compass may hand over (``brief.package``), read tolerantly into the few things later agents use.

Compass's own models are never imported: this is a second, smaller reading of the same JSON. A field we do not know is
ignored, a broken record is a drift flag, never an exception. Every line keeps its mark (said, usual, guess, open), so a
guess cannot turn into a fact on the way; a mark we cannot read becomes ``guess``, the careful one.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, ValidationError

Mark = Literal["said", "usual", "guess", "open"]
SOFT_MARKS: frozenset[str] = frozenset({"guess", "open"})  # never to be treated as fact
SIZES: tuple[str, ...] = ("small", "medium", "large")
# kinds of "not included" that are not built; "later" is not built either, but room may be left for it
NEVER_KINDS: frozenset[str] = frozenset({"refused", "not_picked", "not_possible"})
# of these, the ones whose name is looked for in what is written. An option nobody picked was never refused: it is just
# not a feature, and its words may stand anywhere
HUNTED_KINDS: frozenset[str] = NEVER_KINDS - {"not_picked"}


class _P(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore", coerce_numbers_to_str=True)


class PLine(_P):
    text: str = ""
    mark: Mark = "guess"
    words: tuple[str, ...] = ()
    reason: str = ""


class _Record(_P):
    id: str
    ref: str = (
        ""  # the id of the older Brief record written from this one (``SCR-005``, ``FTR-003``)
    )
    mark: Mark = "guess"
    words: tuple[str, ...] = ()
    reason: str = ""


class PFeature(_Record):
    name: str = ""
    must: bool = True
    people: tuple[str, ...] = ()
    sentence: PLine = PLine()
    why: PLine = PLine()
    starts: PLine = PLine()
    does: PLine = PLine()
    follows: PLine = PLine()
    other_side: PLine = PLine()
    what_if: tuple[PLine, ...] = ()
    not_part: tuple[PLine, ...] = ()
    done_when: PLine = PLine()
    rules: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()
    remembers: tuple[str, ...] = ()
    needs: tuple[str, ...] = ()
    leads_to: tuple[str, ...] = ()
    added: bool = False  # nobody asked for it: Compass added it


class PFigure(_P):
    value: str = ""
    unit: str = ""
    of: str = ""


class PRule(_Record):
    text: str
    applies_to: tuple[str, ...] = ()
    figures: tuple[PFigure, ...] = ()
    features: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()


class PAction(_P):
    text: str = ""
    follows: str = ""
    to: str = ""


class PScreen(_Record):
    name: str = ""
    main_place: int = 0
    people: tuple[str, ...] = ()
    purpose: PLine = PLine()
    comes_from: tuple[str, ...] = ()
    features: tuple[str, ...] = ()
    rules: tuple[str, ...] = ()
    shows: tuple[PLine, ...] = ()
    does: tuple[PAction, ...] = ()
    special: tuple[PLine, ...] = ()
    loading: str = ""
    empty: str = ""
    error: str = ""
    retry: str = ""
    picture: dict[str, Any] | None = None  # subject, mood, shape, source


class PMessage(_Record):
    when: str = ""
    to: str = ""
    text: str = ""
    opens: str = ""
    switch: str = ""
    channel: str = ""  # push, text message, sms, email, in the app, inbox
    if_refused: str = ""


class PState(_P):
    name: str = ""
    how: str = ""
    others: str = ""
    message: str = ""
    mark: Mark = "guess"


class PThing(_Record):
    name: str = ""
    details: tuple[str, ...] = ()
    how_many: PLine = PLine()
    states: tuple[PState, ...] = ()


class PStep(_P):
    text: str = ""
    screen: str = ""


class PPath(_Record):
    name: str = ""
    people: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()
    steps: tuple[PStep, ...] = ()
    what_if: tuple[PLine, ...] = ()
    done_when: PLine = PLine()


class PNotIncluded(_Record):
    what: str
    kind: str = "refused"  # refused | later | not_picked | not_possible
    why: str = ""
    instead: str = ""
    falls_away: tuple[str, ...] = ()
    also_called: tuple[str, ...] = ()


class PPerson(_Record):
    name: str = ""


class PChoice(_P):
    label: str = ""
    own_words: str = ""
    strength: str = "wish"  # rule | wish
    mark: Mark = "guess"
    words: tuple[str, ...] = ()
    reason: str = ""


class PLook(_P):
    style: PChoice = PChoice()
    style_look: dict[str, Any] | None = None
    colours: PChoice = PChoice()
    palette: dict[str, Any] | None = None
    main_screen: PChoice = PChoice()
    main_layout: str | None = None
    liked_app: PChoice = PChoice()
    first_sight: PLine = PLine()
    letters: PLine = PLine()
    tone: PLine = PLine()
    pictures: PLine = PLine()
    avoid: tuple[PLine, ...] = ()
    effects: tuple[str, ...] = ()
    motion: tuple[str, ...] = ()


class PAssumed(_Record):
    text: str
    about: tuple[str, ...] = ()
    figure: bool = False
    state: str = "shown"


class PAnswer(_P):
    id: str = ""
    text: str = ""


class PCheck(_Record):
    question: str
    why: str = ""
    about: tuple[str, ...] = ()
    answers: tuple[PAnswer, ...] = ()
    proposal: str = ""
    answer: str = ""
    own_words: str = ""

    @property
    def answered(self) -> bool:
        return bool(self.own_words.strip() or self.answer)

    @property
    def decided(self) -> str:
        """What counts: the person's own words, else the answer taken, else the proposal until they answer."""
        if self.own_words.strip():
            return self.own_words.strip()
        wanted = self.answer or self.proposal
        return next((a.text for a in self.answers if a.id == wanted), "")


class POpen(_Record):
    """Only the person can know it. ``stand_in`` is a stand-in, never a fact."""

    question: str
    stand_in: str = ""
    about: tuple[str, ...] = ()


class PLookUp(_Record):
    question: str
    helps: tuple[str, ...] = ()
    here: str = ""


class PWords(_P):
    id: str
    asked: str = ""
    text: str = ""
    origin: str = "message"


class PackageView(_P):
    size: str = ""  # small | medium | large, "" when the package does not say
    written: bool = False
    language: str = ""
    features: tuple[PFeature, ...] = ()
    rules: tuple[PRule, ...] = ()
    screens: tuple[PScreen, ...] = ()
    messages: tuple[PMessage, ...] = ()
    things: tuple[PThing, ...] = ()
    paths: tuple[PPath, ...] = ()
    people: tuple[PPerson, ...] = ()
    not_included: tuple[PNotIncluded, ...] = ()
    look: PLook = PLook()
    assumed: tuple[PAssumed, ...] = ()
    please_check: tuple[PCheck, ...] = ()
    open_points: tuple[POpen, ...] = ()
    look_ups: tuple[PLookUp, ...] = ()
    words: tuple[PWords, ...] = ()

    def _by_ref(self, records: tuple[Any, ...], key: str) -> Any | None:
        return next((r for r in records if key and key in (r.ref, r.id)), None)

    def sheet_of(self, screen_id: str) -> PScreen | None:
        """The sheet of a screen, by the older Brief's id (``SCR-005``) or the package's own (``S05``)."""
        return self._by_ref(self.screens, screen_id)

    def feature_of(self, feature_id: str) -> PFeature | None:
        return self._by_ref(self.features, feature_id)

    def rules_of_screen(self, screen_id: str) -> tuple[PRule, ...]:
        """The rules that count on a screen: named by its sheet, or naming it."""
        sheet = self.sheet_of(screen_id)
        if sheet is None:
            return ()
        named = set(sheet.rules)
        return tuple(r for r in self.rules if r.id in named or sheet.id in r.screens)

    def guessed_refs(self) -> frozenset[str]:
        """Ids of older Brief records whose package record is only a guess or still open."""
        lists = (self.features, self.screens, self.rules, self.things, self.paths, self.people)
        return frozenset(r.ref for rs in lists for r in rs if r.ref and r.mark in SOFT_MARKS)


_LISTS: dict[str, type[_P]] = {
    "features": PFeature,
    "rules": PRule,
    "screens": PScreen,
    "messages": PMessage,
    "things": PThing,
    "paths": PPath,
    "people": PPerson,
    "not_included": PNotIncluded,
    "assumed": PAssumed,
    "please_check": PCheck,
    "open_points": POpen,
    "look_ups": PLookUp,
    "words": PWords,
}


def _record(model: type[_P], raw: Any) -> _P | None:
    """One record; a field of the wrong shape is left out (its default stands), and only a record that still cannot be
    read is given up."""
    if not isinstance(raw, Mapping):
        return None
    data = {k: v for k, v in raw.items() if v is not None}
    for _ in range(2):
        try:
            return model.model_validate(data)
        except ValidationError as err:
            bad = {str(e["loc"][0]) for e in err.errors() if e["loc"]}
            data = {k: v for k, v in data.items() if k not in bad}
    return None


def read_package(raw: Any) -> tuple[PackageView | None, list[str]]:
    """``(view, drift flags)``. No package (every older export) is ``(None, [])``."""
    if raw is None:
        return None, []
    if not isinstance(raw, Mapping):
        return None, ["package_broken:not_a_mapping"]
    flags: list[str] = []
    values: dict[str, Any] = {}
    for name, model in _LISTS.items():
        rows = raw.get(name)
        if rows is None:
            continue
        if not isinstance(rows, list):
            flags.append(f"package_broken:{name}")
            continue
        read = [_record(model, r) for r in rows]
        lost = sum(1 for r in read if r is None)
        if lost:
            flags.append(f"package_broken:{name}:{lost}")
        values[name] = tuple(r for r in read if r is not None)
    look = _record(PLook, raw.get("look") or {})
    if look is None:
        flags.append("package_broken:look")
    else:
        values["look"] = look
    size = str(raw.get("size") or "").strip().lower()
    values["size"] = size if size in SIZES else ""
    values["written"] = raw.get("written") is True
    values["language"] = str(raw.get("language") or "")
    return PackageView(**values), flags
