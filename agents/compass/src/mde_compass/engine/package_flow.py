"""The complete package inside a turn (prompt 14, D-282, D-283): the thin layer between ``Service`` and the pure
``package_*`` modules, as ``structure_controller`` is for the older structure.

* ``build``: what the talk gave (sentences, feature card, checklist, look, people) becomes ``PackageInputs``; the package
  is built, checked, read a second time and written into the Brief with its copy in the older sections.
* ``act`` / ``text`` / ``answer_changed``: one touch, a typed wish, or a changed earlier answer on the approval page. Each
  is ONE change set, so undo gives the old package back whole.
* ``page`` / ``document``: what the approval page shows and the long document behind it. Read-only.

In a package talk the package takes the place of the structure draft, the handoff probes and the ambiguity scan: its own
checks and the second reading do that work, and what is left over stands under "Please check these". It never blocks."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief, FeatureRecord
from mde_compass.domain.changes import ChangeSource
from mde_compass.domain.events import LookupPreview, PackageAction
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import AppPackage, LookPart, NotIncluded, UserWords
from mde_compass.engine.compile_plan import project_card
from mde_compass.engine.context_pack import UNTRUSTED_FIELD_CHARS, compact_ledger
from mde_compass.engine.interview_package import _SENTENCES
from mde_compass.engine.language import normalize
from mde_compass.engine.look_cards import (
    needs_palette,
    palette_for_words,
    read_look,
    read_said,
    with_palette,
)
from mde_compass.engine.look_wire import LookInput
from mde_compass.engine.package_build import (
    ChecklistMark,
    FeatureDecision,
    KnownPerson,
    PackageInputs,
    build_package,
)
from mde_compass.engine.package_edit import (
    EditResult,
    apply_action,
    apply_text,
    follow_up,
    package_op,
)
from mde_compass.engine.package_project import project
from mde_compass.engine.package_words import shared
from mde_compass.engine.question_lines import LineMark, is_refused, wants_us_to_decide
from mde_compass.engine.slots import USER_GIVEN
from mde_compass.views.package_document import render_package
from mde_compass.views.package_page import package_page
from mde_core.logging import get_logger

if TYPE_CHECKING:  # pragma: no cover
    from mde_compass.engine.service import Service, _Turn

log = get_logger(__name__)
PARALLEL = 6  # writers of the package at the same time
WORDS_CHARS = (
    16_000  # the person's sentences travel as one untrusted field, with room for their questions
)


@dataclass
class _Words:
    """The person's sentences with their numbers, in the order they were said."""

    brief: Brief
    rows: list[UserWords]
    size: int = 0

    def add(self, asked: str, answer: str, ref: str) -> str:
        """The WRD id of a sentence; the same sentence is kept once."""
        answer = answer.strip()
        if not answer:
            return ""
        known = next((w.id for w in self.rows if w.answer == answer and w.asked == asked), "")
        if known:
            return known
        if self.size + len(answer) + len(asked) > WORDS_CHARS:
            return ""
        self.size += len(answer) + len(asked)
        word = UserWords(id=self.brief.ids.allocate("WRD"), asked=asked, answer=answer, ref=ref)
        self.rows.append(word)
        return word.id

    def about(self, text: str, most: int = 3) -> tuple[str, ...]:
        """The sentences that share real words with ``text``, the closest first."""
        found = sorted(
            ((shared(text, w.answer), -n, w.id) for n, w in enumerate(self.rows)), reverse=True
        )
        best = found[0][0] if found else 0
        return tuple(i for score, _, i in found if score and score == best)[:most]


MANDATE_WORDS = 6


class PackageController:
    def __init__(self, svc: Service) -> None:
        self.svc = svc

    # ------------------------------------------------------------------------------------------- guards
    def active(self, turn: _Turn) -> bool:
        """This talk ends in a package (or already has one)."""
        return turn.brief.package is not None or (
            self.svc.ports is not None and self.svc.interview.packaged(turn)
        )

    def said_so_far(self, turn: _Turn) -> list[tuple[str, str]]:
        """What the first message says beside the idea itself: people and features they named, and what they refuse."""
        out: list[tuple[str, str]] = []
        for slot in ("roles.list", "scope.features"):
            rec = turn.slots.get(slot)
            if rec is not None and rec.status in USER_GIVEN and isinstance(rec.value, list):
                names = [
                    str(x.get("name_in_user_words") or x.get("name") or "")
                    if isinstance(x, dict)
                    else str(x)
                    for x in rec.value
                ]
                if any(names):
                    out.append((slot, ", ".join(n for n in names if n)))
        refused = self.svc.interview.package.refused(turn)
        return [*out, ("scope.must_not", ", ".join(refused))] if refused else out

    # ------------------------------------------------------------------------------------------ building
    async def build(self, turn: _Turn) -> None:
        ports = self.svc.ports
        assert ports is not None
        inputs = await self.inputs(turn)
        ids = turn.brief.ids.model_copy(deep=True)
        done = await build_package(
            ports,
            self.svc._ctx(turn),
            inputs,
            ids=ids,
            max_parallel=PARALLEL,
        )
        log.info(
            "package_built",
            calls=done.calls,
            fallbacks=len(done.fallbacks),
            slices=done.slices,
            repaired=done.repaired,
            left=len(done.package.findings),
        )
        turn.brief.ids = ids
        self.put(turn, done.package)
        turn.out.append(LookupPreview(requests=turn.brief.research_requests))

    def put(self, turn: _Turn, package: AppPackage) -> None:
        """The package and its copy in the older sections; the slots follow, so the next rebuild says the same."""
        turn.brief = project(package, turn.brief)
        self.svc._resync_slots(turn)
        self.svc._rebuild(turn)

    async def inputs(self, turn: _Turn) -> PackageInputs:
        talk = self.svc.interview.package
        words, by_card = self._words(turn)
        look, look_words = await self._look(turn, words, by_card)
        text = {w.id: w.answer for w in words.rows}
        answered = {card: text.get(word, "") for card, word in by_card.items()}
        name = turn.slots.get("brand.name")
        said_name = (
            str(name.value) if name is not None and name.value and name.status in USER_GIVEN else ""
        )
        facts = compact_ledger(turn.memory.active_facts(), budget_chars=UNTRUSTED_FIELD_CHARS)
        size = turn.brief.package.size if turn.brief.package is not None else None
        return PackageInputs(
            project_card=project_card(turn.slots, self.svc.catalog),
            language=turn.lang,
            app_name=said_name,
            app_name_words=words.about(said_name, 1) if said_name else (),
            user_words=tuple(words.rows),
            look_words=frozenset(look_words),
            facts=facts.text,
            checklist=tuple(self._mark(turn, m, answered, by_card) for m in talk.marks(turn)),
            people=tuple(
                KnownPerson(
                    name=r.name_in_user_words,
                    goal=r.goal,
                    id=r.id,
                    words=words.about(r.name_in_user_words, 1),
                )
                for r in turn.brief.roles
                if r.tier == "Locked"
            ),
            features=self._features(turn, words, by_card),
            refused=self._refused(turn, words, look_words),
            ticks=frozenset(w for c in self._feature_cards(turn) if (w := by_card.get(c))),
            look=look,
            size_by_user=size.band if size is not None and size.set_by == "user" else None,
        )

    @staticmethod
    def _feature_cards(turn: _Turn) -> list[str]:
        return [q.card_id for q in turn.memory.qa if q.card.origin == "features"]

    def _mark(
        self, turn: _Turn, m: LineMark, answered: dict[str, str], by_card: dict[str, str]
    ) -> ChecklistMark:
        """One line of the checklist with what the talk brought: the answer, what we decided when they left it to us,
        or why the line needs no question. Features and the look have their own place and are only pointed at."""
        words = tuple(dict.fromkeys(by_card[c] for c in m.cards if by_card.get(c)))
        text = " / ".join(answered[c] for c in m.cards if answered.get(c))
        if m.asked_in in ("features", "look") and words:
            text = f"see the {m.asked_in}"
        elif m.left_to_us:
            taken = [
                f.statement.rsplit(": ", 1)[-1]
                for f in turn.memory.active_facts()
                if f.origin == "assumption" and f.qa_card_id in m.cards
            ]
            asked = [q.card.question for c in m.cards if (q := turn.memory.qa_for(c)) is not None]
            if taken:
                text = f"{m.why}. {' '.join(asked)} We took: {' / '.join(taken)}"
        return ChecklistMark(line=f"{m.id} {m.what}", state=m.mark, text=text or m.why, words=words)

    def _words(self, turn: _Turn) -> tuple[_Words, dict[str, str]]:
        """Every sentence the person wrote or tapped, and which one belongs to which card. A long document comes in
        with the sentences its facts were read from. Sentences from the approval page stay."""
        before = turn.brief.package.user_words if turn.brief.package is not None else []
        words = _Words(turn.brief, [*before], sum(len(w.asked) + len(w.answer) for w in before))
        for line in [*turn.user_lines, turn.original_text]:
            if len(line) > WORDS_CHARS // 2:
                continue
            for sentence in _SENTENCES.split(line):
                # "You decide everything." is about the talk, not about the app
                if len(sentence.split()) > MANDATE_WORDS or not wants_us_to_decide([sentence]):
                    words.add("", sentence, "message")
        by_card: dict[str, str] = {}
        for qa in turn.memory.qa:
            if qa.status == "answered":
                by_card[qa.card_id] = words.add(qa.card.question, self._answer(qa), qa.card_id)
        for fact in turn.memory.active_facts():
            if fact.origin != "document" or not fact.quote.strip() or fact.unverified_quote:
                continue
            if not any(fact.quote.strip() in w.answer for w in words.rows):
                words.add("", fact.quote, fact.id)
        return words, by_card

    def _answer(self, qa: QaRecord) -> str:
        own = (qa.custom_text or "").strip()
        if isinstance(qa.answer, dict):  # the feature card: what became of each row
            name = {o.id: o.label for o in qa.card.options}
            t = load_catalog().t
            parts = []
            for decision in ("first", "later", "no"):
                chosen = [name[k] for k, v in qa.answer.items() if v == decision and k in name]
                if chosen:
                    line = t(f"features.fact.{decision}", qa.card.language, names=", ".join(chosen))
                    parts.append(f"{line}.")
            return " ".join([*parts, own]).strip()
        said = self.svc.interview.package._said(qa)
        return own if own and not self.svc.interview.package._labels(qa) else said

    def _features(
        self, turn: _Turn, words: _Words, by_card: dict[str, str]
    ) -> tuple[FeatureDecision, ...]:
        decided = self.svc.interview.feature_decisions(turn)
        known = {f.name.casefold(): f for f in turn.brief.scope}
        out: list[FeatureDecision] = []
        if decided is not None:
            record = self.svc.interview.package.feature_record(turn)
            card = by_card.get(record.card_id, "") if record is not None else ""
            for f in decided.features:
                own = f.from_user or (f.changed and not decided.left_to_us)
                named = words.about(f.name) if f.from_user else ()
                before = known.pop(f.name.casefold(), None)
                out.append(
                    FeatureDecision(
                        name=f.name,
                        decision=f.decision,
                        group=f.group,
                        id=before.id if before is not None else "",
                        from_user=own,
                        words=named or ((card,) if own and card else ()),
                        sentence=f.sentence,
                    )
                )
            return tuple(out)
        return tuple(self._from_scope(f, words) for f in known.values() if _wanted(f))

    @staticmethod
    def _from_scope(f: FeatureRecord, words: _Words) -> FeatureDecision:
        own = f.tier == "Locked"
        return FeatureDecision(
            name=f.name,
            decision="first" if f.scope_status == "in" else "later",
            id=f.id,
            from_user=own,
            words=words.about(f.name) if own else (),
            sentence=f.intent,
        )

    def _refused(self, turn: _Turn, words: _Words, look_words: set[str]) -> tuple[NotIncluded, ...]:
        """What their sentences refuse. The rows set to "no" on the card come with the features, and "no neon" said
        about the colours stays with the look."""
        decided = self.svc.interview.feature_decisions(turn)
        rows = [f.name for f in decided.no] if decided is not None else []
        out: list[NotIncluded] = []
        for thing in self.svc.interview.package.refused(turn):
            if is_refused(thing, rows) or is_refused(thing, [n.what for n in out]):
                continue
            whole = f" {normalize(thing)} "  # whole words: "shop" does not stand in "workshop"
            said = next((w for w in words.rows if whole in f" {normalize(w.answer)} "), None)
            ids = [said.id] if said is not None else list(words.about(thing, 1))
            if ids and ids[0] in look_words:
                continue
            quote = next((w.answer for w in words.rows if w.id in ids), "")
            out.append(
                NotIncluded(
                    id="",
                    what=thing,
                    kind="refused",
                    quote=quote,
                    mark="said" if ids else "guess",
                    words=ids,
                )
            )
        return tuple(out)

    async def _look(
        self, turn: _Turn, words: _Words, by_card: dict[str, str]
    ) -> tuple[LookPart, set[str]]:
        ports = self.svc.ports
        assert ports is not None
        answers = self.svc.interview.look_answers(turn)
        ids: set[str] = set()
        for a in answers:
            word = by_card.get(a.card.id, "")
            if word:
                a.words.append(word)
                ids.add(word)
        look = read_look(answers)
        said = self.svc.interview.package.said_about_look(turn)
        rows = [(w.id, s) for s in said for w in words.rows if s in w.answer and w.id not in ids]
        look = read_said(rows, look, language=turn.lang)
        if needs_palette(look):
            request = LookInput(
                language=turn.lang,
                project_card=project_card(turn.slots, self.svc.catalog),
                said_about_look=said,
            )
            palette = await palette_for_words(
                ports.look_proposer, self.svc._ctx(turn), request, words=[look.colours.name]
            )
            if palette is not None:
                look = with_palette(look, palette, turn.lang)
        return look, ids | {i for i, _ in rows}

    # ------------------------------------------------------------------------------ the approval page
    async def act(self, turn: _Turn, ev: PackageAction) -> None:
        package = turn.brief.package
        if package is None:
            self._nothing(turn)
            return
        ids = turn.brief.ids.model_copy(deep=True)
        edit = apply_action(package, ev, ids=ids, strings=self._strings(package), ref=turn.turn_id)
        what = " ".join((ev.text or self._name(package, ev.target) or ev.band or "").split())[:60]
        await self._store(turn, edit, ids, source="ui_edit", what=what)

    async def text(self, turn: _Turn, text: str, *, asked: str = "", reason: str = "") -> bool:
        """What somebody types on the approval page: False when nothing in the package fits it."""
        package = turn.brief.package
        if package is None:
            return False
        ids = turn.brief.ids.model_copy(deep=True)
        edit = apply_text(
            package, text, ids=ids, strings=self._strings(package), ref=turn.turn_id, asked=asked
        )
        source: ChangeSource = "feedback" if reason else "chat"
        return await self._store(turn, edit, ids, source=source, what=text[:60], reason=reason)

    async def answer_changed(self, turn: _Turn, old: QaRecord | None, card_id: str) -> None:
        """An earlier answer was changed while the package stands: the page's own changes stay, the answer follows."""
        package, new = turn.brief.package, turn.memory.qa_for(card_id)
        if package is None or new is None or old is None or new.version == old.version:
            return
        if new.card.origin == "look":
            await self._look_changed(turn, package)
        elif new.card.origin == "features" and isinstance(new.answer, dict):
            await self._features_changed(turn, package, old, new)
        else:
            await self.text(turn, self._answer(new), asked=new.card.question)

    async def _look_changed(self, turn: _Turn, package: AppPackage) -> None:
        words, by_card = self._words(turn)
        ids = turn.brief.ids.model_copy(deep=True)
        look, _ = await self._look(turn, words, by_card)
        changed = package.model_copy(deep=True)
        changed.look, changed.user_words = look, words.rows
        what = self.svc._section_label(turn, "experience")
        await self._store(turn, EditResult(changed, changed=True), ids, source="ui_edit", what=what)

    async def _features_changed(
        self, turn: _Turn, package: AppPackage, old: QaRecord, new: QaRecord
    ) -> None:
        before = old.answer if isinstance(old.answer, dict) else {}
        after = new.answer if isinstance(new.answer, dict) else {}
        ids = turn.brief.ids.model_copy(deep=True)
        strings = self._strings(package)
        edit = EditResult(package)
        touched: list[str] = []
        requests: list[str] = []
        for option in new.card.options:
            now = after.get(option.id)
            if now == before.get(option.id) or now not in ("first", "later", "no"):
                continue
            target = _find(edit.package, option.label)
            action = PackageAction(
                event_id=turn.turn_id,
                action="bring_in" if now == "first" else "leave_out",
                target=target,
                decision=None if now == "first" else now,  # type: ignore[arg-type]
            )
            if not target:
                continue
            step = apply_action(edit.package, action, ids=ids, strings=strings, ref=turn.turn_id)
            if step.changed:
                edit = step
                touched += step.touched
                requests += [step.request] if step.request else []
        edit.changed = edit.package is not package
        edit.touched, edit.request = list(dict.fromkeys(touched)), "\n".join(requests)
        await self._store(turn, edit, ids, source="ui_edit", what=new.card.question[:60])

    async def _store(
        self,
        turn: _Turn,
        edit: EditResult,
        ids: Any,
        *,
        source: ChangeSource,
        what: str,
        reason: str = "",
    ) -> bool:
        ports = self.svc.ports
        if edit.error or not edit.changed:
            self._nothing(turn)
            return False
        if edit.needs_follow_up and ports is not None:
            facts = compact_ledger(turn.memory.active_facts(), budget_chars=UNTRUSTED_FIELD_CHARS)
            edit = await follow_up(
                ports,
                self.svc._ctx(turn),
                edit,
                ids=ids,
                project_card=project_card(turn.slots, self.svc.catalog),
                facts=facts.text,
                max_parallel=PARALLEL,
            )
        turn.brief.ids = ids
        return await self.svc._apply_change(
            turn, [package_op(edit.package)], source=source, reason=reason, what=what
        )

    def _nothing(self, turn: _Turn) -> None:
        turn.notice(
            "package_nothing_changed", self.svc._t(turn, "change.nothing_changed"), warn=True
        )

    @staticmethod
    def _strings(package: AppPackage) -> dict[str, str]:
        strings = load_catalog().strings
        return dict(strings.get(package.language) or strings["en"])

    @staticmethod
    def _name(package: AppPackage, target: str) -> str:
        for f in package.features:
            if f.id == target:
                return f.name
        return next((n.what for n in package.not_included if n.id == target), "")

    # ------------------------------------------------------------------------------------------- reading
    def page(
        self, brief: Brief, *, session_id: str, version: int, digest: str, blockers: Sequence[str]
    ) -> dict[str, Any]:
        assert brief.package is not None
        return package_page(
            brief.package,
            session_id=session_id,
            version=version,
            brief_hash=digest,
            approvable=not blockers,
            blockers=blockers,
            strings=self._strings(brief.package),
        ).model_dump(mode="json")

    @staticmethod
    def document(brief: Brief) -> str:
        assert brief.package is not None
        return render_package(brief.package)


def _wanted(f: FeatureRecord) -> bool:
    return f.scope_status in ("in", "later")


def _find(package: AppPackage, name: str) -> str:
    """The id a row of the feature card has in the package now."""
    fold = name.casefold()
    for f in package.features:
        if f.name.casefold() == fold:
            return f.id
    return next((n.id for n in package.not_included if n.what.casefold() == fold), "")


__all__ = ["PackageController"]
