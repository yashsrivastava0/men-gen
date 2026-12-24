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
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from typing import Any

from pydantic import BaseModel

from mde_compass.calls.write_package.fallback import wire_fallback as write_floor
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.events import PackageAction
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    FeatureCard,
    Line,
    NotIncluded,
    OpenPoint,
    PackageFinding,
    Rule,
    ScreenSheet,
    UserWords,
)
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_fix import (
    add_point,
    add_ways,
    best_features,
    close_holes,
    fill_missing,
    take_out_refused,
)
from mde_compass.engine.package_frame import (
    cover_features,
    look_text,
    set_places,
    words_table,
)
from mde_compass.engine.package_links import (
    APP,
    GROUPS,
    LOOK,
    NICHE,
    OFFLINE,
    Place,
    home_screen,
    links_of,
    name_of,
    place_at,
    places,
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
from mde_compass.engine.package_words import fold, names_it, shared
from mde_compass.engine.ports import Ports, TurnContext
from mde_core.logging import get_logger

log = get_logger(__name__)
_FRAME = (APP, NICHE, LOOK, OFFLINE)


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

    ``error`` is a code: unknown_line, unknown_target, empty_text, no_such_option, last_feature. ``touched`` are the
    records that should be written again and ``request`` says why; both empty means that code has done everything."""

    package: AppPackage
    changed: bool = False
    error: str = ""
    touched: list[str] = field(default_factory=list)
    request: str = ""
    kept: Kept | None = None
    used_fallback: bool = False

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
        for record_id in records(self.p):
            ids.note_existing(record_id)

    def t(self, key: str, **values: str) -> str:
        text = self.strings[f"package.{key}"]
        for name, value in values.items():
            text = text.replace("{" + name + "}", value)
        return text

    def fail(self, error: str) -> EditResult:
        return EditResult(package=self.old, error=error)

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
            package=self.p, changed=True, touched=ids, request=request if ids else "", kept=kept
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
        touched = self._after_change(place, text)
        word = self.said(self.t("page.from_page", line=old), verbatim)
        place.write(text, [word])
        if isinstance(place.item, Rule):
            place.item.figures = figures_of(text)
        if place.kind == "name" and place.target != APP:
            self._rename(old, text)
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

    def _rename(self, old: str, new: str) -> None:
        """The new name in every text that uses the old one; what the person said stays as it was."""
        if len(old) < 3:
            return
        pattern = re.compile(rf"(?<!\w){re.escape(old)}(?!\w)")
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
        changes = next((o.changes for o in point.options if o.text == text), "")
        word = self.said(point.question, verbatim)
        point.answer, point.mark = text, "said"
        point.words = [*point.words, word]
        special = self._own_question(point, text, word)
        if special is not None:
            return special
        features = [t for t in point.targets if t.startswith("FTR-")]
        screens = [t for t in point.targets if t.startswith("SCR-")]
        if not features and not screens:
            home = home_screen(self.p)
            features = best_features(self.p, point.question) or (home.features[:1] if home else [])
        rule = Rule(
            id=self.ids.allocate("RUL"),
            text=f"{point.question} {text}" if is_short(text) else text,
            figures=figures_of(text),
            features=features,
            screens=screens,
            mark="said",
            words=[word],
        )
        self.p.rules.append(rule)
        self._settle_open_lines(point, text, word)
        touched = [*point.targets, *features, *screens]
        touched += [x for t in features for x in links_of(self.p).screens_of_feature.get(t, [])]
        what = f" ({changes})" if changes else ""
        request = f"{point.question} “{text}”{what} ({word})"
        return self.done(touched, request, Kept(rule.id, "text", rule.text, word))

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
        """An open line about the app itself whose heading the question names (money, languages, a group) is decided
        by the same answer."""
        for line in (*self.p.app.lines, *self.p.niche.lines):
            if line.mark == "open" and shared(self.t(f"line.{line.kind}"), point.question):
                line.text, line.mark, line.words, line.reason = text, "said", [word], ""
        for group in self.p.groups:
            title = f"group.{group.group}"
            if group.mark == "open" and shared(self.t(title), point.question):
                group.mark, group.words, group.reason = "said", [word], text

    def _open_places(self, point: OpenPoint) -> list[Place]:
        return [x for x in places(self.p) if x.target in point.targets and x.mark == "open"]

    # ------------------------------------------------------------------------------------- leave a feature out
    def leave_out(self, target: str, decision: str, text: str = "", word: str = "") -> EditResult:
        card = next((f for f in self.p.features if f.id == target), None)
        if card is None:
            return self.fail("unknown_target")
        if len(self.p.features) == 1:
            return self.fail("last_feature")
        at = links_of(self.p)
        needed = [f for f in self.p.features if target in f.needs]
        touched = [*at.screens_of_feature.get(target, []), *at.paths_of_feature.get(target, [])]
        before = used_words(self.p)
        self._take_away(target)
        lost = [w for w in before - used_words(self.p) if w != word]
        answer = text or self.t("page.no" if decision == "no" else "page.later")
        own = word or self.said(self.t("page.from_page", line=card.name), answer)
        entry = NotIncluded(
            id=self.ids.allocate("NIN"),
            what=card.name,
            kind="refused" if decision == "no" else "later",
            quote=text if not word else "",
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
        return self.done(touched, f"{card.name}: “{answer}” ({own})")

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
        home = home_screen(self.p)
        for person in self.p.people:
            if not person.first_screen and home is not None:
                mine = [s.id for s in self.p.screens if person.id in s.people and s.main_place]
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
        words = [*entry.words, word]
        fid = entry.feature or self.ids.allocate("FTR")
        people = [person.id for person in self.p.people]
        self.p.not_included = [n for n in self.p.not_included if n.id != target]
        card = FeatureCard(
            id=fid,
            name=entry.what,
            group=entry.group or "main_thing",
            people=people,
            mark="said",
            words=words,
            lines=[Line(kind="sentence", text=entry.what, mark="said", words=words)],
        )
        self.p.features.append(card)
        names = {fold(s.name) for s in self.p.screens}
        name = entry.what if fold(entry.what) not in names else f"{entry.what} 2"
        screen = ScreenSheet(
            id=self.ids.allocate("SCR"),
            name=name,
            group=card.group,
            people=people,
            features=[fid],
            mark="said",
            words=[word],
        )
        self.p.screens.append(screen)
        for group in self.p.groups:
            if group.group == card.group and group.answer != "in":
                group.answer, group.mark = "in", "said"
                group.words, group.reason = [word], ""
        cover_features(self.p, self.ids)
        close_holes(self.p, self.ids, things=_things(self.p))
        paths = links_of(self.p).paths_of_feature.get(fid, [])
        return self.done([fid, screen.id, *paths], f"{entry.what}: “{answer}” ({word})")

    # -------------------------------------------------------------------------------------------- the size
    def set_size(self, band: str | None) -> EditResult:
        if band is None:
            self.p.size.set_by = "counted"
        else:
            self.p.size = self.p.size.model_copy(update={"band": band, "set_by": "user"})
        return self.done()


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
    have = set(records(package))
    thin = {f.code for f in before.findings}
    kept = [f for f in package.findings if f.source == "reading" and set(f.targets) & have]
    now = [f for f in run_checks(package) if f.code != "niche_thin" or f.code in thin]
    return [*now, *kept]


def _things(package: AppPackage) -> dict[str, tuple[str, bool]]:
    groups = {f.id: f.group for f in package.features}
    return {
        t.id: (next((groups[f] for f in t.features if f in groups), ""), bool(t.states))
        for t in package.things
    }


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
    if edit.kept is not None:
        _keep(package, edit.package, edit.kept)
    settle(package)
    close_holes(package, ids, things=things)
    count_size(package)
    package.findings = _findings(package, edit.package)
    return replace(edit, package=package, touched=[], request="", used_fallback=failed)


__all__ = ["EditResult", "Kept", "apply_action", "follow_up", "package_op"]
