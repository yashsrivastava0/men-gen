"""The complete package inside a turn (prompt 14, D-282, D-283): the thin layer between ``Service`` and the pure
``package_*`` modules, as ``structure_controller`` is for the older structure.

* ``build``: what the talk gave (sentences, feature card, checklist, look, people) becomes ``PackageInputs``; the package
  is built, checked, read a second time and written into the Brief with its copy in the older sections. It runs once;
  only a document that comes later builds it again (``build_again``), with what was decided on the page.
* ``act`` / ``text`` / ``answer_changed``: one touch, a typed wish, or a changed earlier answer on the approval page. Each
  is ONE change set, so undo gives the old package back whole.
* ``page`` / ``document``: what the approval page shows and the long document behind it. Read-only.

In a package talk the package takes the place of the structure draft, the handoff probes and the ambiguity scan: its own
checks and the second reading do that work, and what is left over stands under "Please check these". It never blocks."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Any

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief, FeatureRecord
from mde_compass.domain.changes import ChangeSource
from mde_compass.domain.events import LookupPreview, PackageAction
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import (
    AppPackage,
    CheckOption,
    LookPart,
    LookPick,
    NotIncluded,
    OpenPoint,
    UserWords,
)
from mde_compass.engine.compile_plan import project_card
from mde_compass.engine.context_pack import UNTRUSTED_FIELD_CHARS, compact_ledger
from mde_compass.engine.interview_package import _SENTENCES
from mde_compass.engine.language import normalize
from mde_compass.engine.look_cards import (
    is_rule,
    look_conflicts,
    names_colours,
    needs_palette,
    palette_for_words,
    read_look,
    read_said,
    settle_conflict,
    with_palette,
)
from mde_compass.engine.look_wire import LookInput
from mde_compass.engine.look_words import find_colours, words_over_palette
from mde_compass.engine.package_build import (
    ChecklistMark,
    FeatureDecision,
    KnownPerson,
    PackageInputs,
    build_package,
)
from mde_compass.engine.package_carry import carry_page
from mde_compass.engine.package_edit import (
    EditResult,
    apply_action,
    apply_text,
    follow_up,
    package_op,
)
from mde_compass.engine.package_fix import OWN_WORDS, say_in_look
from mde_compass.engine.package_links import used_words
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
    kept_free: int = 0  # room that the answers will need

    def add(self, asked: str, answer: str, ref: str) -> str:
        """The WRD id of a sentence; the same sentence is kept once."""
        answer = answer.strip()
        if not answer:
            return ""
        known = next((w.id for w in self.rows if w.answer == answer and w.asked == asked), "")
        if known:
            return known
        if self.size + len(answer) + len(asked) > WORDS_CHARS - self.kept_free:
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
        page = turn.brief.package
        package, ids = await self._built(turn)
        if page is not None:  # "ask me more" on the page: what was changed there stays
            carry_page(page, package, self._page_words(turn, page), ids)
        turn.brief.ids = ids
        self.put(turn, package)
        turn.out.append(LookupPreview(requests=turn.brief.research_requests))

    async def build_again(self, turn: _Turn, *, what: str) -> None:
        """A document that comes while the page is open changes everything, so the package is built anew: from the
        whole talk, the document, and what the person decided on the page (``inputs``). It is one change like any
        other: "undo" brings the old package back, and after the yes it opens the approval again."""
        page = turn.brief.package
        assert page is not None
        package, ids = await self._built(turn)
        carry_page(page, package, self._page_words(turn, page), ids)
        turn.brief.ids = ids
        await self.svc._apply_change(turn, [package_op(package)], source="chat", what=what[:60])

    @staticmethod
    def _page_words(turn: _Turn, page: AppPackage) -> set[str]:
        """The sentences that were written on the approval page: of no message, no card and no document."""
        talk = {"message", *(q.card_id for q in turn.memory.qa), *(f.id for f in turn.memory.facts)}
        return {w.id for w in page.user_words if w.ref and w.ref not in talk}

    async def _built(self, turn: _Turn) -> tuple[AppPackage, IdLedger]:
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
        return done.package, ids

    def put(self, turn: _Turn, package: AppPackage) -> None:
        """The package and its copy in the older sections; the slots follow, so the next rebuild says the same."""
        turn.brief = project(package, turn.brief)
        self.svc._resync_slots(turn)
        self.svc._rebuild(turn)

    async def inputs(self, turn: _Turn) -> PackageInputs:
        talk = self.svc.interview.package
        words, by_card = self._words(turn)
        look, look_words = await self._look(turn, words, by_card)
        look, points = self._settled(turn, look)
        text = {w.id: w.answer for w in words.rows}
        answered = {card: text.get(word, "") for card, word in by_card.items()}
        name = turn.slots.get("brand.name")
        said_name = (
            str(name.value) if name is not None and name.value and name.status in USER_GIVEN else ""
        )
        facts = compact_ledger(turn.memory.active_facts(), budget_chars=UNTRUSTED_FIELD_CHARS)
        page = turn.brief.package
        size = page.size if page is not None else None
        features = self._features(turn, words, by_card)
        refused = self._refused(turn, words, look_words)
        if page is not None:
            features, refused = _as_on_the_page(page, features, refused)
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
            features=features,
            refused=refused,
            open_points=tuple(points),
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
        decided: list[tuple[str, str]] = []
        if m.asked_in in ("features", "look") and words:
            text = f"see the {m.asked_in}"
        elif m.left_to_us:
            for card in m.cards:
                asked = turn.memory.qa_for(card)
                if asked is not None and (taken := self.svc.interview.package.taken(turn, asked)):
                    decided.append((asked.card.question, taken))
        return ChecklistMark(
            line=f"{m.id} {m.what}",
            state=m.mark,
            text=text or m.why,
            words=words,
            decided=tuple(decided),
        )

    def _words(self, turn: _Turn) -> tuple[_Words, dict[str, str]]:
        """Every sentence the person wrote or tapped, and which one belongs to which card. A long document comes in
        with the sentences its facts were read from. Sentences from the approval page stay."""
        before = turn.brief.package.user_words if turn.brief.package is not None else []
        words = _Words(turn.brief, [*before], sum(len(w.asked) + len(w.answer) for w in before))
        answered = [q for q in turn.memory.qa if q.status == "answered"]
        # the answers have their room whatever else was written: a long message never pushes them out
        words.kept_free = sum(len(q.card.question) + len(self._answer(q)) for q in answered)
        for line in [*turn.user_lines, turn.original_text]:
            if len(line) > WORDS_CHARS // 2:
                continue
            for sentence in _SENTENCES.split(line):
                # "You decide everything." is about the talk, not about the app
                if len(sentence.split()) > MANDATE_WORDS or not wants_us_to_decide([sentence]):
                    words.add("", sentence, "message")
        words.kept_free = 0
        by_card: dict[str, str] = {}
        for qa in answered:
            by_card[qa.card_id] = words.add(qa.card.question, self._answer(qa), qa.card_id)
            own = (qa.custom_text or "").strip()
            # wishes under the feature card are sentences of their own
            if qa.card.origin == "features" and own:
                for sentence in _SENTENCES.split(own):
                    words.add("", sentence, qa.card_id)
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
        return await self._coloured(turn, look, said), ids | {i for i, _ in rows}

    async def _coloured(self, turn: _Turn, look: LookPart, said: list[str]) -> LookPart:
        """Colours that were decided in words get their palette."""
        if self.svc.ports is None or not needs_palette(look):
            return look
        request = LookInput(
            language=turn.lang,
            project_card=project_card(turn.slots, self.svc.catalog),
            said_about_look=said,
        )
        palette = await palette_for_words(
            self.svc.ports.look_proposer,
            self.svc._ctx(turn),
            request,
            words=[look.colours.name],
        )
        return look if palette is None else with_palette(look, palette, turn.lang)

    async def _typed_colours(
        self, turn: _Turn, package: AppPackage, text: str, ids: IdLedger
    ) -> None:
        """Colours typed on the page take the place of the ones chosen before: the palette follows, not only a line. A
        colour for the buttons alone changes that one and leaves the choice as it is."""
        word = next((w.id for w in reversed(package.user_words) if w.answer == text.strip()), "")
        if not word:
            return
        chosen, earlier = package.look.palette, set(package.look.colours.words)
        if chosen is not None and find_colours([text]).button:
            look = package.look.model_copy(deep=True)
            look.palette = words_over_palette(text, chosen) or chosen
            pick = look.colours
            pick.mark, pick.words = "said", list(dict.fromkeys([*pick.words, word]))
            pick.description = "; ".join(x for x in (pick.description, text.strip()) if x)
        else:
            plain = package.look.model_copy(
                update={"colours": LookPick(), "palette": None}, deep=True
            )
            look = read_said([(word, text.strip())], plain, language=turn.lang)
            if not look.colours.name:
                look.colours = LookPick(mark="said", words=[word], name=text.strip())
                if is_rule(text):
                    look.colours.strength = "rule"
            look = await self._coloured(turn, look, [text])
        if look.palette is None:
            return
        package.look = look
        # an answer about the colours that nothing rests on any more is replaced, not a rule of the app
        gone = earlier - used_words(package)
        package.user_words = [w for w in package.user_words if w.id not in gone]
        have = {o.question for o in package.open_points}
        package.open_points += [
            o.model_copy(update={"id": ids.allocate("CHK")})
            for o in self._settled(turn, look, [text])[1]
            if o.question not in have
        ]

    def _said_look(self, turn: _Turn) -> list[str]:
        """Their sentences about the look and what they typed on its cards."""
        typed = [a.custom_text for a in self.svc.interview.look_answers(turn) if a.custom_text]
        return [*self.svc.interview.package.said_about_look(turn), *typed]

    def _settled(
        self, turn: _Turn, look: LookPart, only: list[str] | None = None
    ) -> tuple[LookPart, list[OpenPoint]]:
        """What they asked for and the colours cannot give is said, with what was taken instead, never done in silence.
        What they decided about it on the page holds; the rest are points to check."""
        said = self._said_look(turn) if only is None else only
        page = turn.brief.package
        for o in page.open_points if page is not None else ():
            if not o.answer:
                continue
            word = o.words[-1] if o.words else ""
            new = settle_conflict(look, said, o.question, o.answer, word=word, language=turn.lang)
            if new is not None:
                look, said = new, [*said, o.answer]
        points = [
            OpenPoint(
                id="",
                question=c.question,
                options=[CheckOption(text=o) for o in c.options],
                safe=c.proposal,
                expensive=True,
                mark="open",
            )
            for c in look_conflicts(look, said, language=turn.lang)
        ]
        return look, points

    def _settle_look(
        self, turn: _Turn, package: AppPackage, ev: PackageAction, ids: IdLedger
    ) -> EditResult | None:
        """The answer to such a point changes the colours themselves, not only a sentence about them."""
        point = next((o for o in package.open_points if o.id == ev.target), None)
        if ev.action != "answer" or point is None:
            return None
        ready = ev.option is not None and ev.option < len(point.options)
        answer = ev.text.strip() or (point.options[ev.option].text if ready else "")  # type: ignore[index]
        said = [*self._said_look(turn), *(o.answer for o in package.open_points if o.answer)]
        word = ids.model_copy(deep=True).allocate("WRD")
        look = settle_conflict(
            package.look, said, point.question, answer, word=word, language=turn.lang
        )
        if not answer or look is None:
            return None
        ids.note_existing(word)
        changed = package.model_copy(deep=True)
        changed.look = look
        changed.user_words.append(
            UserWords(id=word, asked=point.question, answer=answer, ref=turn.turn_id)
        )
        mine = next(o for o in changed.open_points if o.id == point.id)
        mine.answer, mine.mark, mine.words = answer, "said", [*mine.words, word]
        return EditResult(changed, changed=True)

    # ------------------------------------------------------------------------------ the approval page
    async def act(self, turn: _Turn, ev: PackageAction) -> None:
        package = turn.brief.package
        if package is None:
            self._nothing(turn)
            return
        ids = turn.brief.ids.model_copy(deep=True)
        edit = self._settle_look(turn, package, ev, ids) or apply_action(
            package, ev, ids=ids, strings=self._strings(package), ref=turn.turn_id
        )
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
        if edit.changed and not asked and names_colours(text):
            await self._typed_colours(turn, edit.package, text, ids)
        source: ChangeSource = "feedback" if reason else "chat"
        return await self._store(turn, edit, ids, source=source, what=text[:60], reason=reason)

    async def answer_changed(self, turn: _Turn, old: QaRecord | None, card_id: str) -> None:
        """An earlier answer was changed while the package stands: the page's own changes stay, the answer follows."""
        package, new = turn.brief.package, turn.memory.qa_for(card_id)
        if package is None or new is None or old is None:
            return
        if new.card.origin == "look":
            await self._look_changed(turn, package, new)
        elif new.card.origin == "features" and isinstance(new.answer, dict):
            await self._features_changed(turn, package, old, new)
        elif new.version != old.version:
            await self.text(turn, self._answer(new), asked=new.card.question)

    async def _look_changed(self, turn: _Turn, package: AppPackage, answered: QaRecord) -> None:
        """Only what this answer decides changes; the other choices stay as the page says them, undone or not."""
        words, by_card = self._words(turn)
        ids = turn.brief.ids.model_copy(deep=True)
        look, _ = await self._look(turn, words, by_card)
        changed = package.model_copy(deep=True)
        before = {o.question for o in self._settled(turn, package.look)[1]}
        look = _only(package.look, look, answered.card.look_part or "")
        look, asks = self._settled(turn, look)
        points = [o for o in changed.open_points if o.answer or o.question not in before]
        asked = {o.question for o in points}
        for o in asks:
            if o.question not in asked:
                points.append(o.model_copy(update={"id": ids.allocate("CHK")}))
        changed.open_points = points
        changed.look, changed.user_words = look, words.rows
        if answered.card.look_part == "colours":
            _without_older_colours(changed)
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
        same = after == before
        for option in new.card.options:
            now = after.get(option.id)
            target = _find(edit.package, option.label)
            if now not in ("first", "later", "no"):
                continue
            # the same card sent once more is meant for what an "undo" brought back
            if now == before.get(option.id) and not (
                same and now != "first" and target.startswith("FTR-")
            ):
                continue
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
        own = (new.custom_text or "").strip()
        if own and own != (old.custom_text or "").strip():  # what they now wrote under the card
            step = apply_text(edit.package, own, ids=ids, strings=strings, ref=turn.turn_id)
            if step.changed:
                edit = step
                touched += step.touched
                requests += [step.request] if step.request else []
        edit.changed, edit.note = edit.package is not package, ""  # the card shows what was chosen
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
            self._nothing(turn, edit)
            return False
        note = edit.note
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
        stored = await self.svc._apply_change(
            turn, [package_op(edit.package)], source=source, reason=reason, what=what
        )
        if stored and note:  # what became of a typed sentence
            turn.notice("package_note", note)
        return stored

    def _nothing(self, turn: _Turn, edit: EditResult | None = None) -> None:
        error, why = (edit.error, edit.note) if edit is not None else ("", "")
        # another change was faster: what they saw on that line is not there any more
        code = "package_line_changed" if error == "line_changed" else "package_nothing_changed"
        turn.notice(code, why or self.svc._t(turn, "change.nothing_changed"), warn=True)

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


def _as_on_the_page(
    page: AppPackage, features: tuple[FeatureDecision, ...], refused: tuple[NotIncluded, ...]
) -> tuple[tuple[FeatureDecision, ...], tuple[NotIncluded, ...]]:
    """The decisions of the talk as the page says them now: what was left out, brought in, added or renamed there
    holds, and what was refused stays refused."""
    standing = {
        key: FeatureDecision(
            name=f.name,
            group=f.group,
            id=f.id,
            from_user=True,
            words=tuple(f.words),
            sentence=next((x.text for x in f.lines if x.kind == "sentence"), ""),
        )
        for f in page.features
        for key in (f.id, f.name.casefold())
    }
    out_of_it = {
        key: FeatureDecision(
            name=n.what,
            decision="no" if n.kind == "refused" else "later",
            group=n.group,
            id=n.feature,
            from_user=True,
            words=tuple(n.words),
        )
        for n in page.not_included
        if n.feature and n.kind in ("refused", "later")
        for key in (n.feature, n.what.casefold())
    }
    now = {**standing, **out_of_it}
    said = {f.id for f in page.features if f.mark == "said"}
    out: dict[str, FeatureDecision] = {}
    for f in features:
        held = now.get(f.id) or now.get(f.name.casefold())
        if held is None:
            out[f.id or f.name] = f
        elif held.words or f.decision != held.decision or f.name != held.name:
            out[held.id] = (
                held if held.words else replace(held, from_user=f.from_user, words=f.words)
            )
        else:
            out[held.id] = replace(f, id=held.id)
    for f in now.values():
        if f.id not in out and (f.id in said or f.decision != "first"):
            out[f.id] = f
    known = {f.name.casefold() for f in out.values()} | {n.what.casefold() for n in refused}
    more = [
        n.model_copy(deep=True)
        for n in page.not_included
        if n.kind == "refused" and not n.feature and n.what.casefold() not in known
    ]
    return tuple(out.values()), (*refused, *more)


def _without_older_colours(package: AppPackage) -> None:
    """A colour chosen now takes the place of the colours they wrote before: these no longer stand beside it."""
    text = {w.id: w.answer for w in package.user_words}
    for line in [x for x in package.look.lines if x.kind == OWN_WORDS]:
        stay = [w for w in line.words if w in text and not names_colours(text[w])]
        if len(stay) == len(line.words):
            continue
        package.look.lines = [x for x in package.look.lines if x is not line]
        for w in stay:
            say_in_look(package, text[w], w)


_OF_PART = {
    "style": ("style", "round", "density"),
    "colours": ("colours", "palette", "dark"),
    "main_screen": ("main_screen", "layout"),
    "liked_app": ("liked_app",),
}


def _only(now: LookPart, answers: LookPart, part: str) -> LookPart:
    """The look of the page with one part taken from the answers."""
    out = now.model_copy(deep=True)
    for name in _OF_PART.get(part, ()):
        setattr(out, name, getattr(answers, name))
    if part == "style" and out.palette is None:
        out.palette, out.dark = answers.palette, answers.dark
    return out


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
