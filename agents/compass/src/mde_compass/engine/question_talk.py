"""The talk of the complete package (D-285): which questions, how many, and what the feature card decides.

``InterviewController`` keeps the flow; where the package asks differently (``InterviewPolicy.package_enabled``) it calls
in here, so the older interview stays as it is.

* **One regime.** The feature card and two or three questions, then a second batch planned from the answers, then at most
  one last question, and only when two answers do not fit or something important is unclear. Never more than 8 in all
  (``interview_policy.Room.for_package``); how many is decided once, from how much the person has already told us
  (``question_checklist.question_target``). The look batch never counts.
* **The feature card** is proposed while the first questions are planned, so nobody waits twice. When the first message
  says nothing about the app ("I want an app"), a list of features would fit any app: the talk then asks what the app is
  about, and the card comes with the second batch, made for the answer. Its answer is read by code
  (``engine/feature_card.py``) into ``Brief.package`` and into the slot ``scope.features``.
* From then on the package leads: a feature or a refusal that comes up later goes into it (:meth:`settle`), and the slot is
  written from it, so nothing is lost when slots are rebuilt.
"""

from __future__ import annotations

import json
from collections.abc import Callable, Sequence
from typing import TYPE_CHECKING, Any, Literal, cast

from pydantic import JsonValue

from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.common import Provenance
from mde_compass.domain.events import Notice
from mde_compass.domain.interview import (
    BatchGroup,
    BatchRecord,
    Fact,
    FactEffect,
    NeedStatus,
    PlannedBatch,
    QaRecord,
)
from mde_compass.domain.package import Package
from mde_compass.engine import feature_card as fc
from mde_compass.engine import fixed_cards, interview_policy, look_cards
from mde_compass.engine import question_checklist as qc
from mde_compass.engine.feature_wire import FeaturesInput
from mde_compass.engine.interview_support import next_card_number
from mde_compass.engine.package_words import said_text
from mde_compass.engine.ports import ExtractedFact, PlanRequest
from mde_compass.engine.terms import own_words
from mde_compass.intake import is_document_text

if TYPE_CHECKING:  # pragma: no cover
    from mde_compass.engine.interview import AnswerItem, InterviewController
    from mde_compass.engine.service import _Turn

FEATURES_GROUP = "G0"
FIXED_GROUP = "FIXED"
FEATURES_SLOT = "scope.features"
IDEA_SLOT = "idea.summary"
REFUSAL_SLOTS = ("scope.must_not", "constraints.must_not")
USER_GIVEN = ("volunteered", "confirmed", "disputed")
GONE = ("dropped", "superseded")
CLOSED = ("answered", "you_decide", "skipped")


def is_features(card: Card) -> bool:
    return card.type == "features"


def is_look(card: Card) -> bool:
    return card.origin == "look"


def is_special(card: Card) -> bool:
    """Read by code of its own, never by the ordinary path (needs, facts, follow-ups)."""
    return is_features(card) or is_look(card) or fixed_cards.is_fixed(card)


def _strings(value: JsonValue) -> list[str]:
    if isinstance(value, str):
        return [value] if value.strip() else []
    return [v for v in value if isinstance(v, str) and v.strip()] if isinstance(value, list) else []


class PackageTalk:
    def __init__(self, ctl: InterviewController) -> None:
        self.ctl = ctl

    # ------------------------------------------------------------------------------------------- the person's own words
    def own_words(self, turn: _Turn) -> frozenset[str]:
        """The words the person typed: messages, own-words answers, sentences of their documents. Never a word of our ready
        answers, whatever slot or fact it reached (``chosen`` holds the features they ticked)."""
        mem = turn.memory
        gone = {f.source_ref for f in mem.facts if f.status == "superseded"}
        kept = {f.source_ref for f in mem.active_facts()}
        # after a change of direction the old idea's words are not this app's words any more
        texts = [words for ref, words in turn.messages if ref not in gone or ref in kept]
        texts.append(turn.original_text)
        # a pasted document speaks through the sentences read from it, like an uploaded one
        texts = [x for x in texts if not is_document_text(x, self.ctl.svc.config.intake)]
        suggested = {f.qa_card_id for f in mem.active_facts() if f.origin == "assumption"}
        texts += [
            q.custom_text
            if q.custom_text
            else q.answer
            if isinstance(q.answer, str) and not q.card.options
            else ""
            for q in mem.qa
            if q.status == "answered" and not is_look(q.card) and q.card_id not in suggested
        ]
        texts += [f.quote for f in mem.active_facts() if f.origin == "document"]
        return own_words(texts)

    def chosen(self, turn: _Turn) -> list[str]:
        """The features on the list by now, by name: they are words of this app as well."""
        package = turn.brief.package
        return [f.name for f in package.features] if package is not None else []

    def knows_nothing(self, turn: _Turn) -> bool:
        """Has nobody said a word about what the app is for?"""
        answered = any(q.status == "answered" for q in turn.memory.qa)
        return not answered and not self.own_words(turn)

    def earlier(self, turn: _Turn) -> list[str]:
        """Every question so far as it was asked, with the answer: what may not be asked again, also not in other words."""
        return [
            f'{q.card_id} "{q.card.question}": {said_text(q, turn.lang) or f"({q.status})"}'
            for q in turn.memory.qa
            if q.status not in GONE and not is_look(q.card)
        ]

    def beside_the_idea(
        self, turn: _Turn, card: Card, facts: Sequence[ExtractedFact]
    ) -> list[ExtractedFact]:
        """An answer never replaces the idea the person wrote: it stands beside it, as a statement with its question. Only
        an idea that says nothing ("I want an app") makes room for the first answer that does."""
        rec = turn.slots.get(IDEA_SLOT)
        if (
            rec is None
            or rec.status not in USER_GIVEN
            or not own_words([rec.value if isinstance(rec.value, str) else ""])
        ):
            return list(facts)
        out: list[ExtractedFact] = []
        for ef in facts:
            effects = [e for e in ef.effects if e.slot_id != IDEA_SLOT]
            if len(effects) < len(ef.effects):
                about = ef.quote.strip() or ef.statement
                statement = ef.statement if effects else f"{card.question.strip()} {about}"
                ef = ef.model_copy(update={"effects": effects, "statement": statement})
            out.append(ef)
        return out

    # --------------------------------------------------------------------------------------------- what is known
    @property
    def on(self) -> bool:
        return bool(self.ctl.active and self.ctl.policy.package_enabled)

    def package(self, turn: _Turn) -> Package:
        if turn.brief.package is None:
            turn.brief.package = Package(language=turn.lang)
        return turn.brief.package

    def features_qa(self, turn: _Turn) -> QaRecord | None:
        return next(
            (q for q in turn.memory.qa if is_features(q.card) and q.status not in GONE), None
        )

    def marks(self, turn: _Turn, statuses: dict[str, NeedStatus]) -> dict[str, qc.LineMark]:
        return qc.merge_marks(self.shown(turn, statuses), self.ctl.block(turn).checklist)

    def shown(self, turn: _Turn, statuses: dict[str, NeedStatus]) -> dict[str, qc.LineMark]:
        mem = turn.memory
        return qc.said_lines(statuses, mem.active_facts(), mem.qa)

    def target(self, turn: _Turn) -> int:
        block = turn.brief.meta.interview
        if block is not None and block.package_target is not None:
            return block.package_target
        return int(self.ctl.policy.package_one_line)

    def room(self, turn: _Turn) -> interview_policy.Room:
        return interview_policy.Room.for_package(
            turn.memory.qa, target=self.target(turn), hard_cap=self.ctl.policy.package_cap
        )

    def you_decide_all(self, turn: _Turn) -> bool:
        profile = turn.brief.meta.situation_profile
        if profile is not None and profile.urgency == "just_build":
            return True
        return fc.leaves_all_to_us(self._first_message(turn))

    def _first_message(self, turn: _Turn) -> str:
        return next((line.text for line in turn.transcript if line.role == "user"), "")

    def own_features(self, turn: _Turn) -> list[str]:
        """The features the person named so far, in their words."""
        rec = turn.slots.get(FEATURES_SLOT)
        if rec is None or rec.status not in USER_GIVEN or not isinstance(rec.value, list):
            return []
        rows = [r if isinstance(r, dict) else {"name": r} for r in rec.value]
        return [
            str(r["name"]).strip()
            for r in rows
            if str(r.get("name") or "").strip() and r.get("status") in (None, "", "in")
        ]

    def refused(self, turn: _Turn) -> list[str]:
        out: list[str] = []
        for slot_id in REFUSAL_SLOTS:
            rec = turn.slots.get(slot_id)
            if rec is not None and rec.status in USER_GIVEN:
                out += _strings(rec.value)
        rec = turn.slots.get(FEATURES_SLOT)
        for row in rec.value if rec is not None and isinstance(rec.value, list) else []:
            if isinstance(row, dict) and row.get("status") == "out":
                out.append(str(row.get("name") or ""))
        out += [d.what for d in turn.brief.declined]
        return list(dict.fromkeys(o.strip() for o in out if o.strip()))

    # -------------------------------------------------------------------------------------------------- planning
    def request(
        self,
        turn: _Turn,
        base: PlanRequest,
        statuses: dict[str, NeedStatus],
        *,
        sized: bool,
        last: bool,
    ) -> qc.PackagePlanRequest:
        """The planner's request in this mode. ``sized``: the caller chose the number of questions itself."""
        room = self.room(turn)
        card = self._wants_card(turn, base, sized=sized, last=last)
        low, high = self.ctl.policy.package_batch
        unknown = self.knows_nothing(turn)
        if unknown and not sized:
            low = high = 1  # what the app is about; every other question waits for the answer
        places = room.last_room if base.pivot_from is not None else room.base_room
        # the next batch also carries the cards code asks itself
        kept = len(self.due(turn, statuses)) if base.mode == "replan" and not (sized or last) else 0
        want = base.want_max if sized else min(high, places) - (1 if card else 0) - kept
        want = max(0, min(want, room.last_room - (1 if card else 0) - kept))
        fewest = base.want_min if sized else low - (1 if card else 0) - kept
        fields = {name: getattr(base, name) for name in PlanRequest.model_fields}
        fields |= {
            "want_max": want,
            "want_min": max(0, min(fewest, want)),
            "remaining_budget": room.last_room,
            "next_card_n": base.next_card_n + (1 if card else 0),
            # the marks say what is worth asking; notes about other needs would only pull it back to old topics
            "style_notes": [],
        }
        return qc.PackagePlanRequest(
            **fields,
            idea_text=qc.idea_field(self.ctl.svc._corpus(turn)),
            checklist=qc.marked(self.marks(turn, statuses), statuses, self.shown(turn, statuses)),
            features_card=card,
            last=last,
            unclear=self.what_is_unclear(turn, base.focus_needs) if last else [],
            earlier=self.earlier(turn),
            chosen=self.chosen(turn),
            unknown=unknown,
        )

    def _wants_card(self, turn: _Turn, base: PlanRequest, *, sized: bool, last: bool) -> bool:
        if self.room(turn).last_room == 0:
            return False
        if base.mode == "initial" or base.pivot_from is not None:
            return (
                self.features_qa(turn) is None
                and not self._listed(turn)
                and not self.knows_nothing(turn)
            )
        return base.mode == "replan" and not sized and not last and self._owed(turn)

    def _owed(self, turn: _Turn) -> bool:
        """The feature card was put off, because nobody knew yet what the app is about."""
        return not any(is_features(q.card) for q in turn.memory.qa) and not self._listed(turn)

    def _listed(self, turn: _Turn) -> bool:
        """A document that already lists the features: asking for them again would be rude."""
        own = [n for n in self.own_features(turn) if self._in_document(turn, n) is not None]
        return len(own) >= self.ctl.policy.package_listed

    def _in_document(self, turn: _Turn, name: str) -> Fact | None:
        """The sentence of a document that names this feature (a document fact does not say which slot it filled)."""
        return next(
            (
                f
                for f in turn.memory.active_facts()
                if f.origin == "document" and f.quote.strip() and fc.is_refused(f.quote, [name])
            ),
            None,
        )

    async def features_card(self, turn: _Turn, card_id: str, digest: str) -> Card:
        """The proposal for this idea as a card. Runs beside the planner."""
        svc = self.ctl.svc
        assert svc.ports is not None
        inp = self._features_input(turn, digest)
        out, used_fallback = await fc.propose_features(svc.ports, svc._ctx(turn), inp)
        if used_fallback:
            self.ctl.count_fallback(turn)
        return fc.build_features_card(out, inp, svc.catalog, card_id=card_id)

    def _features_input(self, turn: _Turn, digest: str = "") -> FeaturesInput:
        svc = self.ctl.svc
        return FeaturesInput(
            language=turn.lang,
            idea=qc.idea_field(svc._corpus(turn)),
            facts=digest,
            own_words=sorted(self.own_words(turn)),
            own_features=self.own_features(turn),
            refused=self.refused(turn),
            areas=fc.areas_in(turn.lang),
            few=self.knows_nothing(turn),
        )

    def with_card(self, batch: PlannedBatch, card: Card) -> PlannedBatch:
        """The feature card stands first in the batch, in a group of its own."""
        group = BatchGroup(id=FEATURES_GROUP, title=fc.text("group", card.language), cards=[card])
        return batch.model_copy(update={"groups": [group, *batch.groups]})

    # --------------------------------------------------------------------------------------------- the first batch
    async def prepare(self, turn: _Turn, statuses: dict[str, NeedStatus]) -> PlannedBatch:
        """Now the message is read: put its features on the card, drop what it already answers, and settle how many
        questions this talk may have."""
        mem = turn.memory
        if not mem.batches:
            await self.ctl.plan(turn, "initial", statuses)
        first = mem.batches[0]
        self._refresh_card(turn)
        marks = self.marks(turn, statuses)
        for qa in [q for q in mem.open_qa() if q.asked_at is None and not is_special(q.card)]:
            lines = [qc.by_id()[x] for x in qc.lines_of(qa.card.need_ids)]
            if lines and not any(qc.can_ask(x, marks[x.id]) for x in lines):
                mem.put_qa(qa.model_copy(update={"status": "dropped"}))
        target = qc.question_target(
            marks,
            self.ctl.policy,
            you_decide=self.you_decide_all(turn),
            features_card=self.features_qa(turn) is not None or self._owed(turn),
        )
        waiting = [q for q in mem.open_qa() if q.asked_at is None]
        late = None
        if not waiting and target > 0 and self._owed(turn):
            # nothing else to ask after all: then the card is the first question
            late = await self._add_card(turn, statuses, first.id)
        for qa in waiting[
            target:
        ]:  # the card is first, then the planner's order: most important first
            mem.put_qa(qa.model_copy(update={"status": "dropped"}))
        block = self.ctl.block(turn)
        turn.brief.meta.interview = block.model_copy(update={"package_target": target})
        batch = PlannedBatch.model_validate(first.output)
        cards = {q.card_id: q.card for q in mem.open_qa()}
        groups = [
            g.model_copy(update={"cards": [cards[c.id] for c in g.cards if c.id in cards]})
            for g in batch.groups
        ]
        batch = batch.model_copy(update={"groups": [g for g in groups if g.cards]})
        return self.with_card(batch, late) if late is not None else batch

    async def _add_card(
        self, turn: _Turn, statuses: dict[str, NeedStatus], batch_id: str | None
    ) -> Card:
        """Propose the feature card now and put it on the list of questions."""
        number = next_card_number(turn.asked_cards(), turn.memory.qa)
        digest = self.ctl._context(turn, statuses).fact_digest
        card = await self.features_card(turn, f"Q-{number:03d}", digest)
        return self._list_card(turn, card, batch_id)

    def _list_card(self, turn: _Turn, card: Card, batch_id: str | None) -> Card:
        card = card.model_copy(update={"batch_id": batch_id, "group_id": FEATURES_GROUP})
        turn.memory.put_qa(
            QaRecord(
                card_id=card.id,
                batch_id=batch_id,
                group_id=FEATURES_GROUP,
                card=card,
                status="open",
            )
        )
        return card

    def _refresh_card(self, turn: _Turn) -> None:
        qa = self.features_qa(turn)
        own, refused = self.own_features(turn), self.refused(turn)
        if self._listed(turn):
            if qa is not None and qa.asked_at is None:
                turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
            self._from_document(turn, own, refused)
        elif qa is not None and qa.asked_at is None:
            card = fc.refresh_card(qa.card, own=own, refused=refused)
            turn.memory.put_qa(qa.model_copy(update={"card": card}))

    def _from_document(self, turn: _Turn, own: Sequence[str], refused: Sequence[str]) -> None:
        """The document lists the features: they are taken as it says, each with its sentence."""
        package = self.package(turn)
        lines = [u for u in package.words if u.origin == "document"]
        for line in lines:
            for name in fc.later_in(line.text):
                fc.take_in(package, [{"name": name, "status": "later"}], word=lambda n=line.id: n)
        for name in own:
            fact = self._in_document(turn, name)
            word = ""
            if fact is not None:
                source, _, pointer = fact.source_ref.partition(":")
                word = fc.word_for(
                    package, fact.quote, source=source, origin="document", asked=pointer
                )
            fc.take_in(package, [{"name": name}], word=lambda w=word: w, listed=fact is not None)
        for sentence in refused:
            for name in fc.names_left_out(sentence) or [sentence]:
                number = next((u.id for u in lines if fc.key(name) in fc.key(u.text)), "")
                fc.take_in(package, [], refused=[name], word=lambda n=number: n)
        self._write_slot(turn)

    # --------------------------------------------------------------------------------------------- after a batch
    async def after_batch(
        self, turn: _Turn, statuses: dict[str, NeedStatus], *, said_enough: bool
    ) -> Literal["asked", "done"]:
        """What comes after a batch. When the questions are over and the feature card was put off, its proposal is taken as
        the usual choice, like "you decide" on the card."""
        done = await self._next(turn, statuses, said_enough=said_enough)
        if done == "done" and self._owed(turn):
            await self._add_card(turn, statuses, None)
            self.decide_open_card(turn)
        return done

    async def _next(
        self, turn: _Turn, statuses: dict[str, NeedStatus], *, said_enough: bool
    ) -> Literal["asked", "done"]:
        """The second batch, then perhaps one last question, then the questions are over."""
        ctl, policy = self.ctl, self.ctl.policy
        block = ctl.block(turn)
        if block.stop_reason:
            return "done"
        await ctl.refresh_summary(turn)
        tired = interview_policy.fatigue(ctl._history(turn), policy)
        if said_enough or tired:
            ctl.finish(turn, "user_enough" if said_enough else "fatigue", [])
            return "done"
        if block.closing != "none":
            ctl.finish(turn, "closing_answered", [])
            return "done"
        room = self.room(turn)
        rounds = {
            q.batch_id for q in turn.memory.qa if q.asked_at is not None and not is_look(q.card)
        }
        due = self.due(turn, statuses)
        if (
            len(rounds) < policy.package_batches
            and (room.base_room > 0 or due)
            and (due or self._owed(turn) or qc.open_lines(self.marks(turn, statuses)))
        ):
            result, _ = await ctl.plan(turn, "replan", statuses)
            if self._put(turn, self._with_fixed(turn, result.batch, due)):
                return "asked"
        unclear = [] if self.you_decide_all(turn) else self._unclear(turn)
        if unclear and room.last_room > 0 and await self.ask_last(turn, statuses, unclear):
            return "asked"
        ctl.finish(turn, "coverage_reached" if room.last_room else "budget_reached", [])
        return "done"

    # ----------------------------------------------------------------------------------- the cards code asks itself
    def due(self, turn: _Turn, statuses: dict[str, NeedStatus]) -> list[str]:
        """Which of the two fixed questions are still to be asked: how paying works (only when money is talked about
        and the person has not said it), and which phones (unless they named them)."""
        if self.you_decide_all(turn):
            return []
        asked = {q.card.frame for q in turn.memory.qa if fixed_cards.is_fixed(q.card)}
        said = [text for _, text in turn.messages]
        package = turn.brief.package
        out: list[str] = []
        if (
            fixed_cards.MONEY not in asked
            and not (package and package.app.payment)
            and self.marks(turn, statuses)["money"] != "said"
            and self._money_matters(turn, said)
        ):
            out.append(fixed_cards.MONEY)
        if (
            fixed_cards.PLATFORM not in asked
            and not (package and package.app.platform)
            and not fixed_cards.named_platform(said)
        ):
            out.append(fixed_cards.PLATFORM)
        return out[: self.room(turn).last_room]

    def _money_matters(self, turn: _Turn, said: Sequence[str]) -> bool:
        answers = [said_text(q, turn.lang) for q in turn.memory.qa if q.status == "answered"]
        card = self.features_qa(turn)
        ticked = (
            card is not None
            and card.status in CLOSED
            and fixed_cards.money_on_the_card(card.card, card.answer)
        )
        return ticked or fixed_cards.money_talked_of([*said, *answers])

    def _with_fixed(self, turn: _Turn, batch: PlannedBatch, due: Sequence[str]) -> PlannedBatch:
        """The batch with the fixed cards first; a batch of their own when the planner has nothing to ask."""
        if not due:
            return batch
        mem = turn.memory
        batch_id = batch.batch_id if batch.cards() else mem.next_batch_id()
        number = next_card_number(turn.asked_cards(), mem.qa)
        cards: list[Card] = []
        for offset, kind in enumerate(due):
            card = fixed_cards.build(kind, language=turn.lang, card_id=f"Q-{number + offset:03d}")
            card = card.model_copy(update={"batch_id": batch_id, "group_id": FIXED_GROUP})
            mem.put_qa(
                QaRecord(
                    card_id=card.id,
                    batch_id=batch_id,
                    group_id=FIXED_GROUP,
                    mode="replan",
                    card=card,
                    status="open",
                )
            )
            cards.append(card)
        group = BatchGroup(id=FIXED_GROUP, title=fixed_cards.group_title(turn.lang), cards=cards)
        # the feature card stays first: what paying means depends on what is ticked there
        first = [g for g in batch.groups if g.id == FEATURES_GROUP]
        rest = [g for g in batch.groups if g.id != FEATURES_GROUP]
        made = batch.model_copy(update={"batch_id": batch_id, "groups": [*first, group, *rest]})
        if not batch.cards():
            record = BatchRecord(
                id=batch_id,
                mode="replan",
                inputs_hash=f"fixed:{turn.turn_id}",
                output=made.model_dump(mode="json"),
                accepted=[c.id for c in cards],
                created_at=self.ctl._now(),
            )
            mem.batches.append(record)
            mem.batch_writes.append(record)
        return made

    def _put(self, turn: _Turn, batch: PlannedBatch) -> bool:
        if not batch.cards():
            return False
        self.ctl._emit_batch(turn, batch)
        shown = self.ctl.show_next(turn)
        self.ctl.touch(turn)
        return shown

    def _unclear(self, turn: _Turn) -> list[str]:
        """What answers left unclear or in contradiction, and every value two people or two answers disagree on."""
        disputed = [
            slot_id
            for slot_id, rec in turn.slots.all().items()
            if rec.status == "disputed" and qc.lines_of([slot_id])
        ]
        found = [*self.ctl.block(turn).followup_candidates, *disputed]
        return [
            n
            for n in dict.fromkeys(found)
            if (lines := qc.lines_of([n])) and qc.by_id()[lines[0]].who in ("user", "usual")
        ]

    def note_unclear(
        self, turn: _Turn, statuses: dict[str, NeedStatus], flags: dict[str, list[str]]
    ) -> None:
        """Keep what the answers of this event left unclear until the batches are done."""
        found = interview_policy.unclear_needs(
            statuses,
            flags,
            turn.memory.qa,
            high_impact_at=self.ctl.svc.config.questions.high_impact_at,
        )
        block = self.ctl.block(turn)
        kept = list(dict.fromkeys([*block.followup_candidates, *found]))
        turn.brief.meta.interview = block.model_copy(update={"followup_candidates": kept})

    async def ask_last(
        self, turn: _Turn, statuses: dict[str, NeedStatus], needs: Sequence[str]
    ) -> bool:
        """At most one question more, about exactly this. False when the planner finds nothing to ask."""
        result, _ = await self.ctl.plan(
            turn, "replan", statuses, focus_needs=list(needs)[:3], want=(1, 1), last=True
        )
        if not result.batch.cards():
            return False
        block = self.ctl.block(turn)
        turn.brief.meta.interview = block.model_copy(
            update={"closing": "asked", "followup_candidates": [], "stop_reason": ""}
        )
        return self._put(turn, result.batch)

    def what_is_unclear(self, turn: _Turn, needs: Sequence[str]) -> list[str]:
        """Plain words for the planner: the line, and the answers given on it."""
        out: list[str] = []
        for need in needs:
            for line_id in qc.lines_of([need]):
                asked = [
                    f'"{q.card.question}": {said_text(q, turn.lang)}'
                    for q in turn.memory.qa
                    if q.status == "answered" and line_id in qc.lines_of(q.card.need_ids)
                ]
                out.append(" / ".join([qc.by_id()[line_id].what, *asked]))
        return list(dict.fromkeys(out))

    async def ask_gap(self, turn: _Turn, slot_id: str) -> bool:
        """A reader of the Brief misses something. It is asked only when the person can know it, was never asked about
        it, and there is a place left; everything else becomes a visible assumption."""
        statuses = self.ctl.statuses(turn)
        lines = [qc.by_id()[x] for x in qc.lines_of([slot_id])]
        if (
            not lines
            or self.you_decide_all(turn)
            # told already in words the slots do not hold, or something we can assume
            or not qc.can_ask(lines[0], self.marks(turn, statuses)[lines[0].id])
            or lines[0].id in qc.asked_lines(turn.memory.qa)
            or self.room(turn).last_room == 0
            or self.ctl.block(turn).closing != "none"
        ):
            return False
        return await self.ask_last(turn, statuses, [slot_id])

    async def ask_more(self, turn: _Turn) -> None:
        """ "Ask me more" goes on, but the cap of 8 stands."""
        ctl = self.ctl
        room = self.room(turn)
        shown = False
        if room.last_room > 0:
            for qa in turn.memory.open_qa():
                if not is_special(qa.card):
                    turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
            want = min(self.ctl.policy.package_batch[1], self.room(turn).last_room)
            result, _ = await ctl.plan(turn, "deepen", ctl.statuses(turn), want=(1, want))
            if result.batch.cards():
                block = ctl.block(turn)
                turn.brief.meta.interview = block.model_copy(update={"stop_reason": ""})
                shown = self._put(turn, result.batch)
        if shown:
            turn.state = "INTERVIEWING"
            return
        turn.out.append(
            Notice(code="nothing_more", text=ctl.svc._t(turn, "notice.nothing_more_to_ask"))
        )

    # --------------------------------------------------------------------------------------- the cards code reads itself
    def answer_special(
        self,
        turn: _Turn,
        card: Card,
        *,
        action: str = "answer",
        value: JsonValue = None,
        custom_text: str = "",
    ) -> None:
        """An answer to the feature card or to a card of the look batch. The Q&A record is already closed."""
        qa = turn.memory.qa_for(card.id)
        package = self.package(turn)
        word = ""
        if action == "answer" and qa is not None:
            word = fc.word_for(
                package,
                said_text(qa, turn.lang),
                source=card.id,
                asked=card.question.strip(),
            )
        if fixed_cards.is_fixed(card):
            fixed_cards.apply(
                package,
                card,
                action="you_decide" if action == "you_decide" else action,
                value=value,
            )
            return
        if is_look(card):
            look_cards.apply_look_answer(
                package,
                card,
                value=value if isinstance(value, str) else None,
                custom_text=custom_text,
                word_id=word,
                you_decide=action == "you_decide",
                skipped=action == "skip",
            )
            return
        # skipping the list, or ticking nothing at all in it, leaves what was chosen beforehand: usual, not said
        ticks = isinstance(value, dict) and bool(value)
        decided = action != "answer" or not (ticks or custom_text.strip())
        own_word = ""
        if any(o.basis == "your_words" for o in card.options):
            own_word = self._message_word(turn, package)
        outcome = fc.apply_features_answer(
            package,
            card,
            value,
            custom_text=custom_text,
            word_id=word,
            own_word_id=own_word,
            you_decide=decided,
        )
        self._write_slot(turn, "assumed" if decided else "confirmed")
        self._features_fact(turn, card, outcome, assumed=decided)
        if decided:
            turn.notice(
                "assumed",
                self.ctl.svc._t(
                    turn,
                    "card.assumed_collapsed",
                    value=fc.text(
                        "taken", turn.lang, first=len(outcome.first), later=len(outcome.later)
                    ),
                ),
            )
        self.ctl.svc._rebuild(turn)

    def _message_word(self, turn: _Turn, package: Package) -> str:
        said = self._first_message(turn)
        return fc.word_for(package, said, source=turn.turn_id, origin="message") if said else ""

    def _features_fact(
        self, turn: _Turn, card: Card, outcome: fc.FeaturesOutcome, *, assumed: bool
    ) -> None:
        """The ledger keeps the decision too: it is what the later calls read, and what a rebuilt slot starts from."""
        parts = [
            f"{title}: {', '.join(names)}"
            for title, names in (
                ("First version", outcome.first),
                ("Later", outcome.later),
                ("Refused", outcome.refused),
            )
            if names
        ]
        now = self.ctl._now()
        turn.memory.add_fact(
            Fact(
                id=turn.memory.next_fact_id(),
                type="requirement",
                statement=(". ".join(parts) or "No feature chosen")[:1000],
                topics=["scope"],
                consumers=["all"],
                confidence=0.5 if assumed else 0.95,
                origin="assumption" if assumed else "tap",
                source_ref=card.id,
                qa_card_id=card.id,
                effects=[
                    FactEffect(
                        slot_id=FEATURES_SLOT,
                        value_json=json.dumps(
                            fc.slot_value(self.package(turn)), ensure_ascii=False
                        ),
                    )
                ],
                aspects=[f"{n}:*" for n in fc.FEATURES_NEEDS],
                created_at=now,
                updated_at=now,
            )
        )

    def _write_slot(self, turn: _Turn, state: str = "confirmed") -> None:
        """The slot is written from the package, exactly: joining names loosely would melt two features into one."""
        value = fc.slot_value(self.package(turn))
        if not value:
            return
        rec = turn.slots.get(FEATURES_SLOT)
        if state == "assumed" and rec is not None and rec.status in USER_GIVEN:
            state = rec.status  # the person named some of them: an assumption may not replace that
        assumed = state == "assumed"
        turn.slots.write(
            FEATURES_SLOT,
            cast(JsonValue, value),
            state=cast(Any, state),
            provenance=Provenance(type="model_knowledge", ref="features_card", date=self.ctl._now())
            if assumed
            else self.ctl.svc._prov(turn, "user_tap", ""),
            confidence=0.5 if assumed else 0.95,
            turn_id=turn.turn_id,
        )

    # ------------------------------------------------------------------------------------- the package leads from here
    def settle(self, turn: _Turn, word: Callable[[], str] = lambda: "") -> None:
        """Take over what came up outside the card, then write the slot from the package. ``word`` gives the U number of
        what was just said, and is only called when there is something new."""
        package = turn.brief.package
        if not self.on or package is None or not package.features:
            return  # the features are not decided yet
        rec = turn.slots.get(FEATURES_SLOT)
        fresh = fc.take_in(
            package,
            rec.value if rec is not None and rec.status in USER_GIVEN else None,
            word=word,
            refused=[n for s in self.refused(turn) for n in fc.names_left_out(s) or [s]],
            later=[n for u in package.words for n in fc.later_in(u.text)],
        )
        if not fresh and rec is not None and rec.value == fc.slot_value(package):
            return
        self._write_slot(
            turn, rec.status if rec is not None and rec.status != "empty" else "assumed"
        )
        self.ctl.svc._rebuild(turn)

    def settle_answer(self, turn: _Turn, item: AnswerItem) -> None:
        def word() -> str:
            qa = turn.memory.qa_for(item.card.id)
            said = said_text(qa, turn.lang) if qa is not None else ""
            return fc.word_for(
                self.package(turn), said, source=item.card.id, asked=item.card.question.strip()
            )

        self.settle(turn, word)

    def settle_message(self, turn: _Turn, text: str) -> None:
        self.settle(
            turn,
            lambda: fc.word_for(self.package(turn), text, source=turn.turn_id, origin="message"),
        )

    def decide_open_card(self, turn: _Turn) -> None:
        """The talk ends while the feature card is still open: what was chosen beforehand stands, marked usual.
        When the card was put off and the person stops before it came, the usual lines of every app stand."""
        if self._owed(turn):
            inp = self._features_input(turn)
            number = next_card_number(turn.asked_cards(), turn.memory.qa)
            card = fc.build_features_card(
                fc.floor(inp), inp, self.ctl.svc.catalog, card_id=f"Q-{number:03d}"
            )
            self._list_card(turn, card, None)
        qa = self.features_qa(turn)
        if qa is None or qa.status != "open":
            return
        turn.memory.put_qa(
            qa.model_copy(update={"status": "you_decide", "answered_at": self.ctl._now()})
        )
        self.answer_special(turn, qa.card, action="you_decide")

    def start_over(self, turn: _Turn) -> list[Fact]:
        """Another idea: the feature decisions of the old one go, their numbers are never given again. Returns the facts
        that no longer hold. With no place left for a new card the old decisions stay."""
        if self.room(turn).last_room == 0:
            return []
        now = self.ctl._now()
        gone: list[Fact] = []
        for qa in [q for q in turn.memory.qa if is_features(q.card) and q.status not in GONE]:
            turn.memory.put_qa(qa.model_copy(update={"status": "superseded"}))
            for fact in [f for f in turn.memory.active_facts() if f.qa_card_id == qa.card_id]:
                turn.memory.update_fact(
                    fact.model_copy(update={"status": "superseded", "updated_at": now})
                )
                gone.append(fact)
        package = turn.brief.package
        if package is not None:
            package.features, package.groups, package.not_included = [], [], []
        block = self.ctl.block(turn)
        turn.brief.meta.interview = block.model_copy(
            update={"checklist": {}, "followup_candidates": []}
        )
        return gone


def options_unchanged(card: Card, options: list[CardOption]) -> list[CardOption]:
    """A question said in other words keeps the lines of a card that code reads."""
    return card.options if is_special(card) or not options else options


__all__ = ["PackageTalk", "is_features", "is_look", "is_special", "options_unchanged"]
