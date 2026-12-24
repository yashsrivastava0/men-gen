"""Touches on the approval page (prompt 14, 3.6; D-283): change a line, decide an open point, leave a feature out, bring
one back, set the size. ``apply_action`` does by code everything that follows for certain: what hangs on a feature goes
with it, links stay whole, the person's text is kept word for word as a new sentence. What needs words (a changed rule
that stands in other lines too, a feature that comes back) is named in ``touched`` and ``request``; ``follow_up`` lets
the writer adapt exactly those records and never lets it write over what the person just wrote.

Undo: the caller stores the result as one op on the path ``package`` (``package_op``); ``engine/patch`` keeps the old
package in the inverse."""

from __future__ import annotations

import asyncio
import re
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from itertools import chain, count
from typing import Any

from pydantic import BaseModel

from mde_compass.calls.plan_package.fallback import templates
from mde_compass.calls.write_package.fallback import wire_fallback as write_floor
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import package_words
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.events import PackageAction
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    FeatureCard,
    GroupAnswer,
    Line,
    NotIncluded,
    OpenPoint,
    PackageFinding,
    Rule,
    ScreenSheet,
    UserWords,
)
from mde_compass.engine.look_cards import names_colours
from mde_compass.engine.package_answers import already_answered, as_said, from_page, is_none
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_fix import (
    add_point,
    add_ways,
    best_features,
    close_holes,
    fill_missing,
    say_in_look,
    take_out_refused,
)
from mde_compass.engine.package_frame import (
    cover_features,
    look_text,
    set_places,
    words_table,
)
from mde_compass.engine.package_keep import keep_said
from mde_compass.engine.package_links import (
    APP,
    GROUPS,
    LOOK,
    NICHE,
    OFFLINE,
    WRITTEN_PARTS,
    Place,
    home_screen,
    links_of,
    name_of,
    place_at,
    places,
    plain,
    records,
    touches,
    used_words,
)
from mde_compass.engine.package_merge import (
    Merger,
    count_size,
    drop_lost_ids,
    figures_of,
    is_short,
    settle,
)
from mde_compass.engine.package_slices import MAX_ROWS, Background, Slice, cut, slice_input
from mde_compass.engine.package_text import (
    MAX_NAME,
    app_name_in,
    best_matches,
    is_about_look,
    is_rule,
    no_to,
    refusals_in,
    says_nothing,
    short_name,
    stands_for,
    terms,
    wants_back,
    wish_in,
)
from mde_compass.engine.package_words import fold, has_number_word, names_it, numbers_in, shared
from mde_compass.engine.ports import Ports, TurnContext
from mde_compass.engine.question_lines import is_refused
from mde_core.logging import get_logger

log = get_logger(__name__)
_FRAME = (APP, NICHE, LOOK, OFFLINE)
_COVERS = ("sentence", "does", "sees")  # the lines that say what a feature can do
_NEW_WORDS = re.compile(r"\((WRD-\d+)\)")  # as a request names the sentence that asked for the edit
SHORT_NAME = 3  # a shorter name is not looked for in other texts


@dataclass(frozen=True)
class Kept:
    """What the person wrote and where it stands: a writer that adapts the rest may not change it."""

    target: str
    line: str
    text: str
    word: str


@dataclass
class EditResult:
    """``package`` is a new one (the old one is never changed); with ``error`` it is the old one.

    ``error`` is a code: unknown_line, line_changed, unknown_target, empty_text, no_such_option, last_feature,
    name_taken, name_too_long. ``note`` says in the language of the package what was done with a typed sentence, or
    why nothing was done; it can be empty. ``touched`` are the records that should be written again and ``request``
    says why; both empty means that code has done everything. ``about`` are older sentences the edit is about."""

    package: AppPackage
    changed: bool = False
    error: str = ""
    touched: list[str] = field(default_factory=list)
    request: str = ""
    kept: Kept | None = None
    used_fallback: bool = False
    about: list[str] = field(default_factory=list)
    note: str = ""

    @property
    def needs_follow_up(self) -> bool:
        return self.changed and bool(self.touched)


def package_op(package: AppPackage) -> PatchOp:
    """The one op that stores an edited package; ``patch.apply_ops`` writes the older sections and the inverse."""
    return PatchOp(op="set", path="package", value=package.model_dump(mode="json"))


class _Edit:
    def __init__(
        self, package: AppPackage, ids: IdLedger, strings: Mapping[str, str], ref: str
    ) -> None:
        self.old = package
        self.p = package.model_copy(deep=True)
        self.ids, self.strings, self.ref = ids, strings, ref
        self.about: list[str] = []
        self.notes: list[str] = []
        for record_id in records(self.p):
            ids.note_existing(record_id)

    def t(self, key: str, **values: str) -> str:
        text = self.strings[f"package.{key}"]
        for name, value in values.items():
            text = text.replace("{" + name + "}", value)
        return text

    def fail(self, error: str) -> EditResult:
        return EditResult(
            package=self.old, error=error, note=self.strings.get(f"package.note.{error}", "")
        )

    def note(self, key: str, name: str = "") -> None:
        self.notes.append(self.t(f"note.{key}", name=name))

    def forget(self, words: Collection[str]) -> None:
        """Sentences that something later has replaced leave part 14 when nothing rests on them any more."""
        unused = set(words) - used_words(self.p)
        self.p.user_words = [w for w in self.p.user_words if w.id not in unused]

    def said(self, asked: str, answer: str) -> str:
        """The person's own text as a new sentence of part 14, word for word."""
        word = UserWords(id=self.ids.allocate("WRD"), asked=asked, answer=answer, ref=self.ref)
        self.p.user_words.append(word)
        return word.id

    def done(
        self, touched: Sequence[str] = (), request: str = "", kept: Kept | None = None
    ) -> EditResult:
        drop_lost_ids(self.p)
        cover_features(self.p, self.ids)
        add_ways(self.p)
        filled = fill_missing(
            self.p, self.ids, _things(self.p)
        )  # a sheet that lost its only button
        settle(self.p)
        count_size(self.p)
        self.p.findings = _findings(self.p, self.old)
        have = {*records(self.p), *_FRAME}
        ids = [t for t in dict.fromkeys([*touched, *sorted(filled)]) if t in have]
        return EditResult(
            package=self.p,
            changed=True,
            touched=ids,
            request=request if ids else "",
            kept=kept,
            about=self.about,
            note=" ".join(dict.fromkeys(self.notes)),
        )

    # ------------------------------------------------------------------------------------------- change a line
    def change(self, target: str, line: str, text: str) -> EditResult:
        verbatim, text = text.strip(), " ".join(text.split())
        if not text:
            return self.fail("empty_text")
        place = place_at(self.p, target, line)
        if place is None:
            return self.fail("unknown_line")
        old = place.text
        if text == old:
            return EditResult(package=self.old)
        if place.kind == "name":
            if len(text) > MAX_NAME:
                return self.fail("name_too_long")
            if place.target != APP and self._taken(target, old, text):
                return self.fail("name_taken")
        touched = self._after_change(place, text)
        self.about = place.words
        word = self.said(self.t("page.from_page", line=old), verbatim)
        if place.kind == "name" and (place.target != APP or self._own_name()):
            self._rename(old, text)
        place.write(text, [word])
        self._instead_of([w for w in self._cited(self.about) if self._is_that(w, old)], word)
        if isinstance(place.item, Rule):
            place.item.figures = figures_of(text)
        about = f"{place.about}: " if place.about and place.about != old else ""
        kept = Kept(target, line or place.line, text, word)
        return self.done(touched, f"{about}“{old}” → “{text}” ({word})", kept)

    def _after_change(self, place: Place, text: str) -> list[str]:
        """What may say the same as the old line and has to be read again. A new name is replaced everywhere by code."""
        target = place.target
        if place.kind == "name":
            return []
        at = links_of(self.p)
        if target in _FRAME:
            money = [f.id for f in self.p.features if f.group == "money"]
            return [target, *(money if place.kind == "money" else [])]
        if target == GROUPS:
            return [f.id for f in self.p.features if f.group == place.line]
        if target.startswith("FTR-"):
            return [target, *at.screens_of_feature.get(target, [])]
        if target.startswith(("ROL-", "FLW-")):
            return [target]
        return [target, *touches(self.p, target, at)] if target in records(self.p) else []

    def _cited(self, words: Collection[str]) -> list[UserWords]:
        return [w for w in self.p.user_words if w.id in words]

    @staticmethod
    def _is_that(w: UserWords, text: str) -> bool:
        """What they wrote over this line before: only the newest version counts."""
        return from_page(w) and fold(w.answer) == fold(text)

    def _instead_of(self, old: Sequence[UserWords], word: str) -> None:
        """The new sentence stands wherever the old one stood; the old one goes."""
        for w in old:
            _repoint(self.p, w.id, word)
        self.forget([w.id for w in old])

    def _taken(self, target: str, old: str, new: str) -> bool:
        """Two features, screens, things or people would have the same name afterwards (the name is replaced in the
        other records too)."""
        for part in ("features", "screens", "people", "things", "paths"):
            have = [(r.id, r.name) for r in getattr(self.p, part)]
            now = [new if i == target else _in_words(old, new, name) for i, name in have]
            if len({fold(x) for x in now}) < len({fold(name) for _, name in have}):
                return True
        return False

    def _rename(self, old: str, new: str) -> None:
        """The new name in every text that uses the old one; what the person said stays as it was."""
        if len(old) < SHORT_NAME:
            return
        pattern = _whole(old)
        for part in type(self.p).model_fields:
            if part not in ("user_words", "findings", "not_included"):
                _replace(getattr(self.p, part), pattern, new)

    # ------------------------------------------------------------------------------------ decide an open point
    def answer(self, target: str, option: int | None, text: str) -> EditResult:
        point = next((o for o in self.p.open_points if o.id == target), None)
        if point is None:
            return self.fail("unknown_target")
        verbatim, text = text.strip(), " ".join(text.split())
        if not text:
            if option is None:
                return self.fail("empty_text")
            if option >= len(point.options):
                return self.fail("no_such_option")
            verbatim = text = point.options[option].text
        if point.answer and fold(point.answer) == fold(text):
            return EditResult(package=self.old)
        changes = next((o.changes for o in point.options if o.text == text), "")
        word = self.said(point.question, verbatim)
        undone, at = self._answered_before(point, text, word)
        point.answer, point.mark = text, "said"
        point.words = list(dict.fromkeys([*point.words, word]))
        special = self._other_decision(undone, text, word) or self._own_question(point, text, word)
        if special is not None:
            return special
        features = [t for t in point.targets if t.startswith("FTR-")]
        screens = [t for t in point.targets if t.startswith("SCR-")]
        if not features and not screens:
            home = home_screen(self.p)
            features = best_features(self.p, point.question) or (home.features[:1] if home else [])
        rule = Rule(
            id=undone.rule or self.ids.allocate("RUL"),
            text=f"{point.question} {text}" if is_short(text) else text,
            figures=figures_of(text),
            features=features,
            screens=screens,
            mark="said",
            words=[word],
        )
        self.p.rules.insert(at, rule)
        self._settle_open_lines(point, text, word)
        touched = [*point.targets, *self._decide(point.question, text, word), *features, *screens]
        touched += [x for t in features for x in links_of(self.p).screens_of_feature.get(t, [])]
        what = f" ({changes})" if changes else ""
        request = f"{point.question} “{text}”{what} ({word})"
        return self.done(touched, request, Kept(rule.id, "text", rule.text, word))

    def _answered_before(self, point: OpenPoint, text: str, word: str) -> tuple[_Before, int]:
        """A point that is answered again: its rule makes room for the new one, what else says the first answer says
        the new one, and what that answer took out is named so that it can come back."""
        old = [w for w in self._cited(point.words) if fold(w.asked) == fold(point.question)]
        ids = {w.id for w in old if w.id != word}
        if not point.answer or not ids:
            return _Before(), len(self.p.rules)
        gone = [i for i, r in enumerate(self.p.rules) if r.words and set(r.words) <= ids]
        out = next((n for n in self.p.not_included if n.feature and ids & set(n.words)), None)
        before = _Before(rule=self.p.rules[gone[0]].id if gone else "", out=out)
        self.p.rules = [r for i, r in enumerate(self.p.rules) if i not in gone]
        for place in places(self.p):
            if ids & set(place.words) and fold(place.text) == fold(point.answer):
                place.write(text, [word])
        self._instead_of([w for w in old if w.id in ids], word)
        return before, gone[0] if gone else len(self.p.rules)

    def _other_decision(self, before: _Before, text: str, word: str) -> EditResult | None:
        """The first answer took a feature out. The new one says how, or brings it back."""
        entry = before.out
        if entry is None:
            return None
        if text == self.t("ask.take_out"):
            entry.kind = "refused"
        elif text == self.t("ask.leave_both", feature=entry.what):
            entry.kind = "later"
        else:
            return self.done(self._back(entry, word), f"{entry.what}: “{text}” ({word})")
        return self.done()

    def _own_question(self, point: OpenPoint, text: str, word: str) -> EditResult | None:
        """The questions code asked itself have answers code can follow alone."""
        feature = next((t for t in point.targets if t.startswith("FTR-")), "")
        name = name_of(records(self.p).get(feature))
        gone = (self.t("ask.take_out"), self.t("ask.leave_both", feature=name))
        if feature and text in gone:
            decision = "no" if text == gone[0] else "later"
            return self.leave_out(feature, decision, text, word)
        if feature and text == self.t("ask.keep_there"):
            return self.done()
        keep = {self.t("ask.right"): "said", self.t("ask.leave_open"): "open"}
        for place in [x for x in self._open_places(point) if x.text and x.text in point.question]:
            if text in keep:
                if keep[text] == "said":
                    place.write(place.text, [word])
                return self.done()
            place.write(text, [word])
            return self.done(point.targets, f"{point.question} “{text}” ({word})")
        return None

    def _settle_open_lines(self, point: OpenPoint, text: str, word: str) -> None:
        """An open line about the app itself whose heading the question names (money, languages, a group, the place) is
        decided by the same answer."""
        where = names_it(point.question, package_words().place_words)
        for line in self.p.app.lines:
            if where and line.mark == "open" and line.kind == "place":
                line.text = f"{point.question} {text}" if is_short(text) else text
                line.mark, line.words, line.reason = "said", [word], ""
        for line in (*self.p.app.lines, *self.p.niche.lines):
            if line.mark == "open" and shared(self.t(f"line.{line.kind}"), point.question):
                line.text, line.mark, line.words, line.reason = text, "said", [word], ""
        for group in self.p.groups:
            title = f"group.{group.group}"
            if group.mark == "open" and shared(self.t(title), point.question):
                group.mark, group.words, group.reason = "said", [word], text

    def _decide(self, question: str, text: str, word: str) -> list[str]:
        """The line of the app an answer decides says it from now on. When it decides a whole group (does somebody
        pay?), the group follows: "none" takes its features out, anything else brings one in. Returns what changed."""
        t = templates(self.p.language)
        sentence = UserWords(id=word, asked=question, answer=text)
        touched: list[str] = []
        for line_id, place in package_words().answers.items():
            whether = str(t.get(f"{place.group}_question", ""))  # "Does somebody pay in the app?"
            standing = any(x.kind == place.kind and word in x.words for x in self.p.app.lines)
            if not whether or not (standing or already_answered(whether, [sentence])):
                continue
            for line in self.p.app.lines:
                if line.kind == place.kind and word not in line.words:
                    line.text, line.mark, line.words, line.reason = text, "said", [word], ""
            if not place.group:
                continue
            group = self._group(place.group)
            mine = [f for f in self.p.features if f.group == place.group]
            if is_none(line_id, text):
                if len(mine) < len(self.p.features):
                    for card in mine:
                        touched += self._leave(card, "no", word, quote=text)
                    group.answer, group.mark = "not_needed", "said"
                    group.words, group.reason = [word], text
            elif not mine:
                name = str(t["features"][place.group]["name"])
                touched += self._put_in(self.ids.allocate("FTR"), name, place.group, word, [word])
        return touched

    def _group(self, name: str) -> GroupAnswer:
        """What is said about a group; one that had no feature and no word is said again."""
        group = next((g for g in self.p.groups if g.group == name), None)
        if group is None:
            group = GroupAnswer(group=name, answer="open", mark="open")
            self.p.groups.append(group)
            order = package_groups().ids
            self.p.groups.sort(key=lambda g: order.index(g.group) if g.group in order else 99)
        return group

    def _open_places(self, point: OpenPoint) -> list[Place]:
        return [x for x in places(self.p) if x.target in point.targets and x.mark == "open"]

    # ------------------------------------------------------------------------------------- leave a feature out
    def leave_out(self, target: str, decision: str, text: str = "", word: str = "") -> EditResult:
        card = next((f for f in self.p.features if f.id == target), None)
        if card is None:
            return self.fail("unknown_target")
        if len(self.p.features) == 1:
            return self.fail("last_feature")
        answer = text or self.t("page.no" if decision == "no" else "page.later")
        own = word or self.said(self.t("page.from_page", line=card.name), answer)
        touched = self._leave(card, decision, own, quote="" if word else text)
        return self.done(touched, f"{card.name}: “{answer}” ({own})")

    def _leave(self, card: FeatureCard, decision: str, own: str, quote: str) -> list[str]:
        """Take the feature out and write down why. Returns what stood next to it."""
        target = card.id
        at = links_of(self.p)
        needed = [f for f in self.p.features if target in f.needs]
        touched = [*at.screens_of_feature.get(target, []), *at.paths_of_feature.get(target, [])]
        before = used_words(self.p)
        self._take_away(target)
        if (
            decision == "no"
        ):  # their own rule about it falls with it; the sentence stands at what is left out
            self.p.rules = [r for r in self.p.rules if not names_it(r.text, (card.name,))]
        lost = before - used_words(self.p)
        entry = NotIncluded(
            id=self.ids.allocate("NIN"),
            what=card.name,
            kind="refused" if decision == "no" else "later",
            quote=quote,
            mark="said",
            words=[own, *sorted({*card.words, *lost} - {own})],
            feature=card.id,
            group=card.group,
        )
        self.p.not_included = [n for n in self.p.not_included if n.feature != card.id]
        self.p.not_included.append(entry)
        for f in needed:
            f.needs = [x for x in f.needs if x != target]
            add_point(
                self.p,
                self.ids,
                self.t("ask.needs", feature=f.name, other=card.name),
                [
                    (self.t("ask.leave_both", feature=f.name), ""),
                    (self.t("ask.keep_simple", feature=f.name), ""),
                ],
                targets=[f.id],
                safe=self.t("ask.keep_simple", feature=f.name),
                expensive=True,
            )
            touched.append(f.id)
        drop_lost_ids(self.p)
        self._new_titles(card)
        if decision == "no":
            take_out_refused(self.p, self.ids)
            touched += self._wipe(card.name)
        set_places(self.p)
        self._first_screens()
        return touched

    def _take_away(self, target: str) -> None:
        """The feature and everything that was there only for it."""
        p = self.p
        p.features = [f for f in p.features if f.id != target]
        for name in ("screens", "rules", "messages", "things", "services", "paths"):
            kept: list[Any] = []
            for record in getattr(p, name):
                had = bool(record.features)
                record.features = [f for f in record.features if f != target]
                if record.features or not had:
                    kept.append(record)
            setattr(p, name, kept)
        p.niche.follows = [
            c for c in p.niche.follows if not c.features or set(c.features) != {target}
        ]
        points: list[OpenPoint] = []
        for o in p.open_points:
            if o.targets != [target] or o.answer:
                points.append(o)
        p.open_points = points
        p.look_ups = [q for q in p.look_ups if q.helps != [target]]
        drop_lost_ids(p)
        p.paths = [x for x in p.paths if len(x.steps) >= 2 and x.people]

    def _new_titles(self, gone: FeatureCard) -> None:
        """A screen or a path that stays for other features is not called after the one that left."""
        names = {f.id: f.name for f in self.p.features}
        for records_of_kind in (self.p.screens, self.p.paths, self.p.things):
            taken = {fold(r.name) for r in records_of_kind}
            for record in records_of_kind:
                if gone.name not in record.name:
                    continue
                titles = [record.name.replace(gone.name, names[f]) for f in record.features]
                titles += [f"{x} {n}" for n in range(2, len(taken) + 3) for x in titles[:1]]
                title = next((x for x in titles if fold(x) not in taken), "")
                if title:
                    taken.add(fold(title))
                    self._rename(record.name, title)
                    record.name = title

    def _wipe(self, name: str) -> list[str]:
        """Lines of ours that only speak about what was refused go, also when nothing else of their kind is left: the
        floor fills the hole and the writer gets the record. Returns the records that lost something."""
        lost: list[str] = []
        for record in (*self.p.features, *self.p.screens, *self.p.paths):
            stay = [
                x
                for x in record.lines
                if x.kind == "not_part" or x.mark == "said" or not names_it(x.text, (name,))
            ]
            if len(stay) < len(record.lines):
                record.lines = stay
                lost.append(record.id)
        screens = {s.id: s.name for s in self.p.screens}
        for path in self.p.paths:
            for n, step in enumerate(path.steps):
                if names_it(step.action, (name,)):
                    following = path.steps[min(n + 1, len(path.steps) - 1)].screen
                    step.action = screens.get(following, "")
                    lost.append(path.id)
        return lost

    def _first_screens(self) -> None:
        home, rows = home_screen(self.p), links_of(self.p).row_of
        for person in self.p.people:
            if not person.first_screen and home is not None:
                mine = rows.get(person.id, [])
                person.first_screen = next(iter(mine), home.id)
                screen = next(s for s in self.p.screens if s.id == person.first_screen)
                if person.id not in screen.people:
                    screen.people.append(person.id)

    # -------------------------------------------------------------------------------------- bring one back
    def bring_in(self, target: str, text: str = "") -> EditResult:
        entry = next((n for n in self.p.not_included if n.id == target), None)
        if entry is None:
            return self.fail("unknown_target")
        answer = " ".join(text.split()) or self.t("page.bring_in")
        word = self.said(self.t("page.from_page", line=entry.what), answer)
        return self.done(self._back(entry, word), f"{entry.what}: “{answer}” ({word})")

    def _back(self, entry: NotIncluded, word: str) -> list[str]:
        """The later statement wins: what they said against it is no source of the feature that comes back."""
        self.p.not_included = [n for n in self.p.not_included if n.id != entry.id]
        against = {w.id for w in self._cited(entry.words) if self._refuses(w, entry)}
        self._forget_the_no(entry.what, against)
        self.forget(against)
        fid = entry.feature or self.ids.allocate("FTR")
        self.note("back", entry.what)
        return self._put_in(
            fid,
            entry.what,
            entry.group,
            word,
            [*(w for w in entry.words if w not in against), word],
        )

    @staticmethod
    def _refuses(w: UserWords, entry: NotIncluded) -> bool:
        """The sentence that took it out, not one they said about it before."""
        if from_page(w) or (entry.quote and fold(entry.quote) == fold(w.answer)):
            return True
        return any(stands_for(x, entry.what) or stands_for(entry.what, x) for x in no_to(w.answer))

    def _forget_the_no(self, what: str, against: Collection[str]) -> None:
        """Rules and "not part of it" lines that say nothing but the no they have taken back."""

        def stands(x: Rule | Line) -> bool:
            only = bool(x.words) and set(x.words) <= set(against)
            return not (only and names_it(x.text, (what,)))

        self.p.rules = [r for r in self.p.rules if stands(r)]
        for card in self.p.features:
            card.lines = [x for x in card.lines if x.kind != "not_part" or stands(x)]

    def _put_in(
        self, fid: str, what: str, group_id: str, word: str, words: list[str], sentence: str = ""
    ) -> list[str]:
        """A new feature with a screen, a way to it and a path; the writer makes real texts of it. Returns them."""
        what = _free(what, [f.name for f in self.p.features])
        people = [person.id for person in self.p.people]
        card = FeatureCard(
            id=fid,
            name=what,
            group=group_id or "main_thing",
            people=people,
            mark="said",
            words=words,
            lines=[Line(kind="sentence", text=sentence or what, mark="said", words=words)],
        )
        self.p.features.append(card)
        screen = ScreenSheet(
            id=self.ids.allocate("SCR"),
            name=_free(what, [s.name for s in self.p.screens]),
            group=card.group,
            people=people,
            features=[fid],
            mark="said",
            words=[word],
        )
        self.p.screens.append(screen)
        group = self._group(card.group)
        if group.answer != "in":
            group.answer, group.mark = "in", "said"
            group.words, group.reason = [word], ""
        cover_features(self.p, self.ids)
        close_holes(self.p, self.ids, things=_things(self.p))
        return [fid, screen.id, *links_of(self.p).paths_of_feature.get(fid, [])]

    # ----------------------------------------------------------------------------------- a sentence, typed
    def text(self, text: str, asked: str) -> EditResult:
        verbatim, text = text.strip(), " ".join(text.split())
        asked = " ".join(asked.split())
        if not text:
            return self.fail("empty_text")
        if not asked and says_nothing(text):
            return self.fail("unknown_target")
        same = [o for o in self.p.open_points if asked and fold(o.question) == fold(asked)]
        if same and not same[0].answer:
            return self.answer(same[0].id, None, verbatim)
        earlier = [w for w in self.p.user_words if asked and fold(w.asked) == fold(asked)]
        old = earlier[-1] if earlier else None
        if old is not None and fold(old.answer) == fold(text):
            return EditResult(package=self.old)
        word = self.said(asked, verbatim)
        request = f"{asked} “{text}” ({word})".strip()
        name = app_name_in(text)
        if not name and old is not None and old.id in self.p.app.name_words:
            name = text
        touched = self._answer_instead(old, text, word) if old is not None else []
        if name:
            self._call_it(name, word)
            return self.done(touched, request)
        named = [*(f.name for f in self.p.features), *(n.what for n in self.p.not_included)]
        refused, rest = refusals_in(text, named)
        for thing in refused:
            gone = self._refuse(thing, text, word)
            if gone is None:
                return self.fail("last_feature")
            touched += gone
        if asked or not touched:
            touched += self._decide(asked, text, word)
        self.p.open_points = [
            o
            for o in self.p.open_points
            if o.answer or not already_answered(o.question, [self.p.user_words[-1]])
        ]
        kept: Kept | None = None
        stands = any(word in x.words and text in x.text for x in places(self.p))
        if rest and not stands:  # another answer may already stand where the earlier one stood
            more, kept = self._more(asked, text, rest, word)
            touched += more
        if word not in used_words(self.p):
            if not (asked or touched):
                return self.fail("unknown_target")
            kept = self._place_sentence(asked, text, word, [])
        return self.done(touched, request, kept)

    def _more(self, asked: str, text: str, rest: str, word: str) -> tuple[list[str], Kept | None]:
        """What a sentence asks for besides what it refuses: something that was left out, something new, the look, or
        something that is there. "Add ..." and "also ..." bring in something new, unless one feature says it already or
        the wish is a border for something that is there."""
        wanted = next((n for n in self._left_out() if wants_back(rest, n.what)), None)
        if wanted is not None:
            return self._back(wanted, word), None
        wish = wish_in(rest)
        if is_about_look(rest) or (names_colours(rest) and not wish):
            return self._look_line(text, word), None
        if wish:
            back = self._left_out_named(wish)
            if back is not None:
                return self._back(back, word), None
        found = self._about(f"{asked} {rest}" if is_short(rest) else rest)
        if wish and not self._covered(wish) and not (found and is_rule(wish)):
            return self._wish(wish, word), None
        if found:
            kept = self._place_sentence(asked, text, word, found)
            return [*found, *self._owners([kept.target])], kept
        if not wish and is_about_look(rest, loosely=True):
            return self._look_line(text, word), None
        return (self._wish(wish, word) if wish else []), None

    def _look_line(self, text: str, word: str) -> list[str]:
        say_in_look(self.p, text, word)
        self.note("look")
        return [LOOK]

    def _own_name(self) -> bool:
        """The app is not called like one of its parts, so its name can be replaced wherever it stands."""
        return fold(self.p.app.name) not in {fold(name_of(r)) for r in records(self.p).values()}

    def _call_it(self, name: str, word: str) -> None:
        app = self.p.app
        if self._own_name():
            self._rename(app.name, name)
        earlier = app.name_words
        app.name, app.name_mark, app.name_words = name, "said", [word]
        self.forget(earlier)
        self.note("name", name)

    def _answer_instead(self, old: UserWords, text: str, word: str) -> list[str]:
        """An earlier answer is a different one now. The old sentence goes; a line that repeats it says the new one, a
        line that took a number from it goes (the new answer stands as a rule), the rest is written again."""
        counts = bool(numbers_in(old.answer)) or has_number_word(old.answer)
        answer = " ".join(old.answer.split())
        cited = [x for x in places(self.p) if old.id in x.words]
        owners = self._owners([x.target for x in cited])
        stale: list[Any] = []
        for place in cited:
            new = re.sub(re.escape(answer), lambda _: text, place.text, flags=re.IGNORECASE)
            if new != place.text:
                place.write(new, [word])
                if isinstance(place.item, Rule):
                    place.item.figures = figures_of(new)
            elif counts and place.target in (APP, NICHE):
                place.write(text, [word])  # each of these lines has to stand
            elif (
                counts
                and isinstance(place.item, (Rule, Line))
                and (numbers_in(place.text) or has_number_word(place.text))
            ):
                stale.append(place.item)

        def fresh[T](items: list[T]) -> list[T]:
            return [x for x in items if not any(x is y for y in stale)]

        p = self.p
        p.rules, p.offline = fresh(p.rules), fresh(p.offline)
        for holder in (p.app, p.niche, p.look, *p.people, *p.features, *p.screens, *p.paths):
            holder.lines = fresh(holder.lines)
        p.user_words = [w for w in p.user_words if w.id != old.id]
        _repoint(p, old.id, word)
        return [*(x.target for x in cited), *owners]

    def _owners(self, ids: Sequence[str]) -> list[str]:
        """A rule or a message is written again with the features and screens it belongs to."""
        have = records(self.p)
        out: list[str] = []
        for i in ids:
            if i.startswith(("RUL-", "MSG-")) and i in have:
                out += [*have[i].features, *getattr(have[i], "screens", [])]
        return out

    def _refuse(self, thing: str, text: str, word: str) -> list[str] | None:
        """Something the person does not want: the features of that name go, one that is called differently but may
        bring it in becomes a question, and it is written down as refused. None: it was all there is."""
        cards = [f for f in self.p.features if stands_for(f.name, thing)]
        others = [f for f in self.p.features if f not in cards and is_refused(f.name, [thing])]
        if len(cards) == len(self.p.features):
            return None
        touched: list[str] = []
        for card in cards:
            touched += self._leave(card, "no", word, quote=text)
        self.note("out", ", ".join(f.name for f in cards) or thing[:1].upper() + thing[1:])
        known = [n for n in self.p.not_included if stands_for(n.what, thing)]
        for entry in known:
            entry.kind, entry.quote, entry.mark = "refused", entry.quote or text, "said"
            entry.words = list(dict.fromkeys([*entry.words, word]))
        if not known:
            self.p.not_included.append(
                NotIncluded(
                    id=self.ids.allocate("NIN"),
                    what=thing[:1].upper() + thing[1:],
                    kind="refused",
                    quote=text,
                    mark="said",
                    words=[word],
                )
            )
        take_out_refused(self.p, self.ids)
        touched += self._wipe(thing)
        for f in others:
            add_point(
                self.p,
                self.ids,
                self.t("ask.refused", what=thing, where=f.name),
                [(self.t("ask.take_out"), ""), (self.t("ask.keep_there"), "")],
                targets=[f.id],
                safe=self.t("ask.take_out"),
                expensive=True,
            )
        return touched

    def _left_out_named(self, wish: str) -> NotIncluded | None:
        for n in self._left_out():
            if stands_for(wish, n.what) or stands_for(n.what, wish):
                return n
        return None

    def _left_out(self) -> list[NotIncluded]:
        return [n for n in self.p.not_included if n.kind != "not_possible"]

    def _covered(self, wish: str) -> bool:
        """One feature already says all of it."""
        wanted, figures = terms(wish), set(numbers_in(wish))
        for f in self.p.features:
            says = " ".join([f.name, *(x.text for x in f.lines if x.kind in _COVERS)])
            if wanted <= terms(says) and figures <= set(numbers_in(says)):
                return True
        return False

    def _wish(self, wish: str, word: str) -> list[str]:
        near = best_features(self.p, wish)
        group = next((f.group for f in self.p.features if f.id in near), "")
        name = short_name(wish)
        self.note("feature", name)
        return self._put_in(self.ids.allocate("FTR"), name, group, word, [word], sentence=wish)

    def _about(self, text: str) -> list[str]:
        """The records a sentence speaks about, the best first."""
        names = {i: name_of(r) for i, r in records(self.p).items()}
        texts: dict[str, list[str]] = {}
        said: dict[str, list[str]] = {}
        for place in places(self.p):
            if place.target.startswith(("NIN-", "FLW-")) or place.target in (GROUPS, LOOK):
                continue
            texts.setdefault(place.target, [names.get(place.target, "")]).append(place.text)
            if place.mark == "said":
                said.setdefault(place.target, []).append(place.text)
        called = {
            i: n for i, n in names.items() if not i.startswith("RUL-")
        }  # a rule is a sentence
        found = best_matches(text, texts, called, said)
        return list(dict.fromkeys(x for i in found for x in (i, *self._owners([i]))))

    def _place_sentence(self, asked: str, text: str, word: str, found: Sequence[str]) -> Kept:
        """The sentence as a rule, word for word: in the place of our own rule about the same figure, or a new one."""
        full = as_said(UserWords(id=word, asked=asked, answer=text)) if is_short(text) else text
        counts = bool(numbers_in(full)) or has_number_word(full)
        for rule in self.p.rules if counts else []:
            figure = bool(numbers_in(rule.text)) or has_number_word(rule.text)
            if rule.mark != "said" and figure and len(terms(rule.text) & terms(full)) >= 2:
                rule.text, rule.figures, rule.exceptions = full, figures_of(full), ""
                rule.mark, rule.words, rule.reason = "said", [word], ""
                self._note_rule(rule)
                return Kept(rule.id, "text", full, word)
        features = [i for i in found if i.startswith("FTR-")]
        screens = [i for i in found if i.startswith("SCR-")]
        if not features and not screens:
            home = home_screen(self.p)
            features = best_features(self.p, full) or (home.features[:1] if home else [])
        rule = Rule(
            id=self.ids.allocate("RUL"),
            text=full,
            figures=figures_of(full),
            features=features,
            screens=screens,
            mark="said",
            words=[word],
        )
        self.p.rules.append(rule)
        self._note_rule(rule)
        return Kept(rule.id, "text", full, word)

    def _note_rule(self, rule: Rule) -> None:
        have = records(self.p)
        name = next((name_of(have[i]) for i in (*rule.features, *rule.screens) if i in have), "")
        self.note("rule" if name else "noted", name)

    # -------------------------------------------------------------------------------------------- the size
    def set_size(self, band: str | None) -> EditResult:
        if band is None:
            self.p.size.set_by = "counted"
        else:
            self.p.size = self.p.size.model_copy(update={"band": band, "set_by": "user"})
        return self.done()


@dataclass(frozen=True)
class _Before:
    """What the first answer to a point had done."""

    rule: str = ""
    out: NotIncluded | None = None


def _whole(name: str) -> re.Pattern[str]:
    return re.compile(rf"(?<!\w){re.escape(name)}(?!\w)")


def _in_words(old: str, new: str, text: str) -> str:
    """The text with the new name, as ``_rename`` leaves it."""
    return _whole(old).sub(lambda _: new, text) if len(old) >= SHORT_NAME else text


def _free(name: str, taken: Iterable[str]) -> str:
    """The name, with a number behind it when it is taken."""
    names = {fold(x) for x in taken}
    return next(x for x in chain([name], (f"{name} {n}" for n in count(2))) if fold(x) not in names)


def _repoint(value: Any, old: str, new: str) -> None:
    """Every line that rests on the old sentence rests on the new one."""
    if isinstance(value, BaseModel):
        for name in type(value).model_fields:
            child = getattr(value, name)
            if name in ("words", "name_words") and old in child:
                setattr(value, name, list(dict.fromkeys(new if x == old else x for x in child)))
            else:
                _repoint(child, old, new)
    elif isinstance(value, list):
        for child in value:
            _repoint(child, old, new)


def _replace(value: Any, pattern: re.Pattern[str], new: str) -> None:
    if isinstance(value, BaseModel):
        for name in type(value).model_fields:
            child = getattr(value, name)
            if isinstance(child, str) and name not in ("id", "mark", "kind", "group", "quote"):
                setattr(value, name, pattern.sub(lambda _: new, child))
            elif isinstance(child, list) and all(isinstance(x, str) for x in child):
                setattr(value, name, [pattern.sub(lambda _: new, x) for x in child])
            else:
                _replace(child, pattern, new)
    elif isinstance(value, list):
        for child in value:
            _replace(child, pattern, new)


def _findings(package: AppPackage, before: AppPackage) -> list[PackageFinding]:
    """The checks again, and what the second reader found and nobody has closed, as far as it still stands. That little
    follows from the niche is a finding about our writing; it is none when the person took those features out."""
    have = {*records(package), *WRITTEN_PARTS}
    thin = {f.code for f in before.findings}
    read = [f for f in package.findings if f.source == "reading"]
    kept = [f for f in read if not f.targets or set(f.targets) & have]
    now = [f for f in run_checks(package) if f.code != "niche_thin" or f.code in thin]
    return [*now, *kept]


def _things(package: AppPackage) -> dict[str, tuple[str, bool]]:
    groups = {f.id: f.group for f in package.features}
    return {
        t.id: (next((groups[f] for f in t.features if f in groups), ""), bool(t.states))
        for t in package.things
    }


def _reads(package: AppPackage, place: Place, seen: str) -> bool:
    """The line still says what the person saw: our text, or the text as the page prints it."""
    names = {i: name_of(r) for i, r in records(package).items()}
    now = {"".join(x.split()) for x in (place.text, plain(place.text, names))}
    return "".join(seen.split()) in now


def apply_action(
    package: AppPackage,
    action: PackageAction,
    *,
    ids: IdLedger,
    strings: Mapping[str, str],
    ref: str = "",
) -> EditResult:
    """One touch, by code alone. ``ids`` gets the new numbers: hand in the ledger of the Brief that is being changed.
    ``strings`` are the texts in the language of the package; ``ref`` is the event the person's sentence came with."""
    edit = _Edit(package, ids, strings, ref)
    if action.action == "change":
        place = place_at(package, action.target, action.line)
        if action.was and place is not None and not _reads(package, place, action.was):
            return edit.fail("line_changed")  # another change was quicker than this touch
        return edit.change(action.target, action.line, action.text)
    if action.action == "answer":
        return edit.answer(action.target, action.option, action.text)
    if action.action == "leave_out":
        return edit.leave_out(
            action.target, action.decision or "later", " ".join(action.text.split())
        )
    if action.action == "bring_in":
        return edit.bring_in(action.target, action.text)
    return edit.set_size(action.band)


def apply_text(
    package: AppPackage,
    text: str,
    *,
    ids: IdLedger,
    strings: Mapping[str, str],
    ref: str = "",
    asked: str = "",
) -> EditResult:
    """A sentence typed on the approval page, or another answer to an earlier question (``asked``). By code: the name
    of the app is set, what the person refuses goes out, a wish nothing covers comes in as a new feature, and anything
    else becomes a rule in their words where it belongs, with ``touched`` for the writer. ``unknown_target`` when
    nothing in the package is meant."""
    return _Edit(package, ids, strings, ref).text(text, asked)


# ----------------------------------------------------------------------------------------------- the follow-up


def _narrow(pieces: Sequence[Slice], wanted: set[str]) -> list[Slice]:
    """Only the records that were touched, in as few slices as possible."""
    out: list[Slice] = []
    room = 0
    for piece in pieces:
        small = Slice(
            features=[i for i in piece.features if i in wanted],
            screens=[i for i in piece.screens if i in wanted],
            things=[i for i in piece.things if i in wanted],
            people=[i for i in piece.people if i in wanted],
            paths=[i for i in piece.paths if i in wanted],
            frame=piece.frame and bool(wanted & set(_FRAME)),
        )
        cost = 8 * len(small.ids) + (12 if small.frame else 0)
        if not cost:
            continue
        if not out or cost > room:
            out.append(small)
            room = MAX_ROWS - cost
            continue
        last = out[-1]
        for name in ("features", "screens", "things", "people", "paths"):
            getattr(last, name).extend(getattr(small, name))
        last.frame = last.frame or small.frame
        room -= cost
    return out


def _keep(package: AppPackage, before: AppPackage, kept: Kept) -> None:
    """The person's own text stands where they put it, whatever the writer did there."""
    place = place_at(package, kept.target, kept.line)
    if place is not None:
        if place.text != kept.text or kept.word not in place.words:
            place.write(kept.text, [kept.word])
            if isinstance(place.item, Rule):
                place.item.figures = figures_of(kept.text)
        return
    old = place_at(before, kept.target, kept.line)
    record = records(package).get(kept.target)
    if old is None:
        return
    if isinstance(old.item, Line):
        holder: Any = record or getattr(package, kept.target, None)
        if holder is not None and hasattr(holder, "lines"):
            holder.lines.append(old.item.model_copy(deep=True))
    elif record is None and isinstance(old.item, Rule):
        package.rules.append(old.item.model_copy(deep=True))


async def follow_up(
    ports: Ports,
    ctx: TurnContext,
    edit: EditResult,
    *,
    ids: IdLedger,
    project_card: str = "",
    facts: str = "",
    max_parallel: int = 2,
) -> EditResult:
    """The records in ``edit.touched`` written again so that they fit what the person has just said. Without anything
    to follow it returns ``edit`` as it is. A call that fails changes nothing: the package of ``apply_action`` stands."""
    if not edit.needs_follow_up:
        return edit
    package = edit.package.model_copy(deep=True)
    things = _things(package)
    background = Background(
        project_card=project_card,
        user_words=words_table(package.user_words),
        facts=facts,
        look=look_text(package.look),
        switches=", ".join(dict.fromkeys(m.switch for m in package.messages if m.switch)),
        things=things,
    )
    pieces = _narrow(cut(package, things), set(edit.touched))
    gate = asyncio.Semaphore(max(1, max_parallel))
    failed = False

    async def write(piece: Slice) -> Any:
        nonlocal failed
        request = slice_input(package, piece, background, request=edit.request, current=True)
        async with gate:
            try:
                result = await ports.package_writer.write(ctx, request)
            except Exception as exc:  # the person's change stands also when nobody can follow it
                log.warning("package_follow_up_failed", reason=type(exc).__name__)
                failed = True
                return write_floor(request)
        failed = failed or result.used_fallback
        return result.output

    outs = await asyncio.gather(*(write(piece) for piece in pieces))
    merger = Merger(package, ids)
    for piece, out in zip(pieces, outs, strict=True):
        merger.merge(out, piece.allowed)
    keep_said(package, edit.package, edit.about, _NEW_WORDS.findall(edit.request))
    if edit.kept is not None:
        _keep(package, edit.package, edit.kept)
    settle(package)
    close_holes(package, ids, things=things)
    count_size(package)
    package.findings = _findings(package, edit.package)
    return replace(edit, package=package, touched=[], request="", used_fallback=failed)


__all__ = ["EditResult", "Kept", "apply_action", "apply_text", "follow_up", "package_op"]
