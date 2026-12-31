"""The complete package inside a turn (D-285): the thin layer between ``Service`` and the package engine.

The order of a talk with ``InterviewPolicy.package_enabled``: the questions end (``engine/question_talk``), then

* ``ask_look``: the look, one batch of its own, drawn on the person's own main screen;
* ``schedule``: the person reads "I am writing it down now" while an internal turn writes;
* ``write``: the package is written, read once more by a separate call and repaired; the older sections of the Brief are
  printed from it (``package_project``), so that the agents behind this one read it as they always did;
* ``act`` / ``on_text``: one touch or one sentence on the approval page is one change set, so undo takes all of it back.

From the moment the package is written it is the only source of truth: ``Service._rebuild`` prints the older sections from
it every time, and an edit of such a section is read as a change of the package.
"""

from __future__ import annotations

import asyncio
import copy
from collections.abc import Sequence
from typing import TYPE_CHECKING, Any

from mde_compass.domain.brief import ID_FIELD_BY_SECTION, Brief
from mde_compass.domain.changes import ChangeSet
from mde_compass.domain.common import Provenance
from mde_compass.domain.events import (
    AnswerEdit,
    AssumptionDecision,
    BatchProgress,
    BriefEdit,
    CardOthers,
    Command,
    LookupPreview,
    Notice,
    PackageAction,
    QuestionBatch,
)
from mde_compass.domain.interview import BatchGroup, BatchRecord, PlannedBatch, QaRecord
from mde_compass.domain.package import PACKAGE_ID_RE, Package
from mde_compass.engine import (
    fixed_cards,
    look_cards,
    package_change,
    package_text_change,
    package_write,
)
from mde_compass.engine.basic_parts import PACKAGE_PARTS
from mde_compass.engine.context_pack import answer_text
from mde_compass.engine.package_back import Earlier
from mde_compass.engine.package_base import write_input
from mde_compass.engine.package_project import project
from mde_compass.engine.package_text import t as words
from mde_compass.engine.package_words import Talk, keep_document
from mde_compass.engine.router import route
from mde_compass.intake.pipeline import IngestResult
from mde_core.errors import NotFound
from mde_core.logging import get_logger

if TYPE_CHECKING:  # pragma: no cover
    from mde_compass.engine.service import Service, _Turn

log = get_logger(__name__)

LOOK_GROUP = "LOOK"
WRITE = "write_package"
WRITTEN_AGAIN = (
    "written_again"  # the reason of the change set of a second writing: undo stops there
)
PROBES = ("research", "blueprint", "design")
# the older sections that are printed from the package: an edit there is a change of the package
PRINTED = frozenset(
    {
        "roles", "apps", "scope", "modules", "screens", "flows", "entities", "assumptions", "open_questions",
        "declined", "research_requests",
    }
)  # fmt: skip
ANSWER_EDIT = "answer:"  # the reason of a change that came from an answer changed later
# a field of a record of an older section, and the line of the package it was printed from
FIELD_OF = {"name": "name", "intent": "sentence", "goal": "purpose"}


class PackageController:
    def __init__(self, svc: Service) -> None:
        self.svc = svc

    # ------------------------------------------------------------------------------------------------ guards
    @property
    def enabled(self) -> bool:
        return bool(self.svc.config.interview.package_enabled and self.svc.interview.active)

    def written(self, brief: Brief) -> bool:
        """Whether this Brief is led by its package. An older session has none and goes on as it always did."""
        return brief.package is not None and brief.package.written

    def print_sections(self, brief: Brief) -> Brief:
        return project(brief) if self.written(brief) else brief

    # ---------------------------------------------------------------------------------------------- the look
    async def ask_look(self, turn: _Turn) -> bool:
        """Put the look batch on the screen. False when it was asked already, when the person left everything to us, or
        when they have already said it all."""
        talk = self.svc.interview.talk
        if any(q.card.origin == "look" for q in turn.memory.qa):
            return False
        if self.svc.interview.person_finished(turn) or talk.you_decide_all(turn):
            return False
        assert self.svc.ports is not None
        talk.package(turn)
        said = tuple(text for _, text in turn.messages)
        proposal = await look_cards.propose_look(
            turn.brief, self.svc.ports, self.svc._ctx(turn), extra=said
        )
        # a question that was planned and dropped keeps its number: it was never shown, but its record exists
        numbers = [c.id for c in turn.asked_cards()] + [q.card_id for q in turn.memory.qa]
        taken = max((int(n[2:]) for n in numbers if n[2:].isdigit()), default=0)

        def new_id() -> str:
            nonlocal taken
            taken += 1
            return f"Q-{taken:03d}"

        batch_id = turn.memory.next_batch_id()
        cards = [
            c.model_copy(update={"batch_id": batch_id, "group_id": LOOK_GROUP})
            for c in look_cards.build_look_cards(
                proposal, turn.brief, language=turn.lang, new_id=new_id, extra=said
            )
        ]
        if not cards:
            return False
        for card in cards:
            turn.memory.put_qa(
                QaRecord(
                    card_id=card.id,
                    batch_id=batch_id,
                    group_id=LOOK_GROUP,
                    mode="replan",
                    card=card,
                )
            )
        self._keep_shown(turn, [p for c in cards for p in look_cards.shown_palettes(c)])
        title = self.svc._t(turn, "section.look")
        batch = PlannedBatch(
            batch_id=batch_id,
            mode="replan",
            groups=[BatchGroup(id=LOOK_GROUP, title=title, cards=cards)],
        )
        record = BatchRecord(
            id=batch_id,
            mode="replan",
            inputs_hash=f"look:{turn.turn_id}",
            output=batch.model_dump(mode="json"),
            accepted=[c.id for c in cards],
            used_fallback=proposal.used_fallback,
            created_at=self.svc.clock.now(),
        )
        turn.memory.batches.append(record)
        turn.memory.batch_writes.append(record)
        turn.say(self.svc._t(turn, "package.look_intro"))
        self.svc.interview._emit_batch(turn, batch)
        shown = self.svc.interview.show_next(turn)
        self.svc.interview.touch(turn)
        return shown

    def _keep_shown(self, turn: _Turn, palettes: Sequence[Any]) -> None:
        block = self.svc.interview.block(turn)
        turn.brief.meta.interview = block.model_copy(
            update={"shown_palettes": [*block.shown_palettes, *palettes]}
        )

    async def on_others(self, turn: _Turn, ev: CardOthers) -> None:
        """ "Show me others": the same question with four palettes that were never shown."""
        qa = turn.memory.qa_for(ev.card_id)
        if qa is None or qa.status != "open" or not qa.card.can_show_others:
            raise NotFound(f"question {ev.card_id}")
        assert self.svc.ports is not None
        proposal = await look_cards.propose_look(
            turn.brief,
            self.svc.ports,
            self.svc._ctx(turn),
            shown=self.svc.interview.block(turn).shown_palettes,
            extra=tuple(text for _, text in turn.messages),
        )
        card = look_cards.others(qa.card, proposal)
        self._keep_shown(turn, look_cards.shown_palettes(card))
        turn.memory.put_qa(qa.model_copy(update={"card": card}))
        open_cards = [
            q.card
            for q in turn.memory.open_qa()
            if q.batch_id == qa.batch_id and q.asked_at is not None
        ]
        room = self.svc.interview.room(turn)
        turn.out.append(
            QuestionBatch(
                batch_id=qa.batch_id or "",
                mode="replan",
                ui_mode=self.svc.interview.ui_mode(turn),
                groups=[
                    BatchGroup(
                        id=LOOK_GROUP, title=self.svc._t(turn, "section.look"), cards=open_cards
                    )
                ],
                total=len(open_cards),
                answered=0,
                progress=BatchProgress(
                    tier=self.svc.interview.budget_name(turn),
                    target=room.target,
                    hard_cap=room.hard_cap,
                    committed=room.committed,
                ),
            )
        )

    # ----------------------------------------------------------------------------------------------- a document
    def on_document(self, turn: _Turn, res: IngestResult) -> None:
        """Keep the document word for word, line by line, before anybody reads it."""
        package = self.svc.interview.talk.package(turn)
        if keep_document(package, res.chunks, res.headings):
            turn.notice("document_cut", self.svc._t(turn, "package.document_cut"), warn=True)

    def write_again(self, turn: _Turn) -> None:
        """A document that arrives when the package is written: what it names joins the features, and the package is
        written once more around everything that was decided and changed by hand."""
        talk = self.svc.interview.talk
        named = [n for n in talk.own_features(turn) if talk._in_document(turn, n) is not None]
        talk._from_document(turn, named, talk.refused(turn))
        turn.state = "SEEDING"
        self.schedule(turn)

    def redo_basic(self, turn: _Turn) -> None:
        """Write the package once more around what was decided and changed by hand: a failed step left parts basic."""
        if turn.state != "BRIEF_REVIEW" or not turn.brief.meta.basic_parts:
            raise NotFound("nothing here is basic")
        turn.state = "SEEDING"
        self.schedule(turn)

    # ------------------------------------------------------------------------------------------------ writing
    def schedule(self, turn: _Turn) -> None:
        """Commit what was said, tell the person, and write in a turn of its own."""
        from mde_compass.engine.interview import internal_event_id

        turn.say(self.svc._t(turn, "package.writing"))
        turn.internal = Command(event_id=internal_event_id(turn.turn_id, WRITE), name=WRITE)

    def is_write(self, turn: _Turn) -> bool:
        return isinstance(turn.event, Command) and turn.event.name == WRITE

    async def _talk(self, turn: _Turn) -> Talk:
        async with self.svc.store.begin(turn.tenant) as uow:
            claims = await uow.sources.list_claims(turn.session.id)
        messages = [m for m in turn.messages if not _only_steers(m[1])]
        return Talk(messages=messages, qa=turn.memory.qa, claims=claims, language=turn.lang)

    async def write(self, turn: _Turn) -> None:
        svc = self.svc
        assert svc.ports is not None
        again = self.written(turn.brief)
        await svc.interview.compile(turn)
        package = svc.interview.talk.package(turn)
        package.language = turn.lang
        look_cards.complete_look(package, turn.brief)
        if not package.app.platform:  # not asked: the phones they named, else both
            said = [text for _, text in turn.messages]
            package.app.platform = fixed_cards.named_platform(said) or "both"
        fixed_cards.agree(package)
        # everything of the package is written anew, so what failed in an earlier writing says nothing any more
        turn.brief.meta.basic_parts = {
            part: kind
            for part, kind in turn.brief.meta.basic_parts.items()
            if part not in PACKAGE_PARTS
        }
        talk = await self._talk(turn)
        ctx = svc._ctx(turn)
        result, seed = await asyncio.gather(
            package_write.write_package(write_input(turn.brief, talk), svc.ports, ctx),
            svc.ports.seeder.seed(ctx, turn.brief),  # the words research may search with
        )
        turn.brief.package = result.package
        turn.calls.not_sent(result.fallbacks)
        if again:  # the lines have other numbers now: what was changed before cannot be taken back one by one
            turn.change_set = ChangeSet(
                id=f"CHG-{len(await svc._change_sets(turn)) + 1:03d}",
                base_version=turn.rec.version,
                new_version=turn.rec.version + 1,
                ops=[],
                source="package",
                reason=WRITTEN_AGAIN,
                summary=svc._t(turn, "package.written_again"),
                turn_id=turn.turn_id,
            )
        turn.brief.search_hints = seed.hints
        self._lead(turn)
        turn.brief.meta.probes = dict.fromkeys(PROBES, True)
        turn.brief.meta.degraded = bool(result.fallbacks) and svc.mode_label == "live"
        if turn.brief.meta.degraded:
            turn.notice("package_thin", svc._t(turn, "package.thin"), warn=True)
        log.info(
            "compass_package_written",
            session=turn.session.id,
            calls=result.calls,
            fallbacks=result.fallbacks,
            left=len(result.findings),
        )
        turn.out.append(LookupPreview(requests=turn.brief.research_requests))

    def _lead(self, turn: _Turn) -> None:
        """The older sections and the slots say what the package says; what a gate still needs is assumed, visibly."""
        svc = self.svc
        turn.brief = project(turn.brief)
        svc._resync_slots(turn)
        pack = turn.brief.package
        if pack is not None:  # two fields the research agent of today searches with
            for slot, line in (
                ("idea.subcategory", pack.app.sentence),
                ("context.geo", pack.app.place),
            ):
                if line.text.strip() and line.mark != "open" and not turn.slots.filled(slot):
                    turn.slots.write(
                        slot,
                        line.text.strip()[:200],
                        state="assumed",
                        provenance=Provenance(
                            type="model_knowledge", ref="package", date=svc.clock.now()
                        ),
                        confidence=0.4,
                        turn_id=turn.turn_id,
                    )
        svc._derive_subcategory(turn)
        svc._assume_required(turn)
        self.summarise(turn.brief)

    @staticmethod
    def summarise(brief: Brief) -> None:
        pack = brief.package
        if pack is None:
            return
        app = pack.app
        brief.pitch = app.sentence.text
        brief.summary = " ".join(x.text for x in (app.sentence, app.problem) if x.text)

    # ----------------------------------------------------------------------------------------------- changing
    async def act(self, turn: _Turn, ev: PackageAction) -> None:
        if not self.written(turn.brief):
            raise NotFound("this session has no package")
        assert self.svc.ports is not None
        if ev.action == "redo_basic":
            self.redo_basic(turn)
            return
        plan = await package_change.plan_change(
            turn.brief,
            ev,
            self.svc.ports,
            self.svc._ctx(turn),
            turn_id=turn.turn_id,
            earlier=await self._earlier(turn),
        )
        await self._carry_out(turn, plan, what=ev.text or self._name(turn.brief.package, ev.target))

    async def on_text(self, turn: _Turn, text: str, *, about: str = "") -> None:
        """A sentence typed on the approval page: changes of the package, or a question about it."""
        assert self.svc.ports is not None
        plan = await package_text_change.plan_text(
            turn.brief,
            text,
            self.svc.ports,
            self.svc._ctx(turn),
            turn_id=turn.turn_id,
            about=about,
            earlier=await self._earlier(turn),
        )
        if plan.reply:
            turn.say(plan.reply)
        await self._carry_out(turn, plan, what=text, quiet=bool(plan.reply))

    async def _earlier(self, turn: _Turn) -> Earlier:
        """For everything the person took out since the last writing: the package before and after that change."""
        out: dict[str, tuple[Package, Package]] = {}
        sets = await self.svc._change_sets(turn)
        undone = {c.undoes for c in sets if c.undoes}
        left = {n.id for n in turn.brief.package.not_included} if turn.brief.package else set[str]()
        async with self.svc.store.begin(turn.tenant) as uow:
            for change in reversed(sets):
                if change.reason == WRITTEN_AGAIN:
                    break
                added = {
                    str(op.value.get("id"))
                    for op in change.ops
                    if op.path == "package.not_included" and isinstance(op.value, dict)
                }
                if change.id in undone or not (added & left) - set(out):
                    continue
                was = (await uow.briefs.get(turn.session.id, change.base_version)).brief.package
                then = (await uow.briefs.get(turn.session.id, change.new_version)).brief.package
                if was is not None and then is not None:
                    out |= dict.fromkeys((added & left) - set(out), (was, then))
        return out

    async def _carry_out(
        self, turn: _Turn, plan: package_change.ChangePlan, *, what: str, quiet: bool = False
    ) -> None:
        if plan.error:
            turn.notice("change_failed", plan.error, warn=True)
            return
        if not plan.ops:
            for line in plan.notices:
                turn.notice("package_change", line)
            if not (quiet or plan.notices):
                turn.notice("package_change", self.svc._t(turn, "change.nothing_changed"))
            return
        where = self.svc._t(turn, "package.changed", what=what[:80])
        if await self.svc._apply_change(
            turn, plan.ops, source="package", what=what[:80], summary=where
        ):
            self.summarise(turn.brief)
            turn.out += [Notice(code="package_change", text=line) for line in plan.notices]

    async def restore(self, turn: _Turn, undone: ChangeSet) -> None:
        """Undo of a change of the package: the inverse operations gave the package back; the older sections come from
        the version before the change, so the Brief is again exactly what it was (its hash too)."""
        if undone.source != "package" or not self.written(turn.brief):
            return
        async with self.svc.store.begin(turn.tenant) as uow:
            was = (await uow.briefs.get(turn.session.id, undone.base_version)).brief
            answers = await uow.qa.list(turn.session.id, latest_only=False)
        now = turn.memory.qa_for(undone.reason.removeprefix(ANSWER_EDIT))
        if undone.reason.startswith(ANSWER_EDIT) and now is not None:
            old = max(
                (q for q in answers if q.card_id == now.card_id and q.version < now.version),
                key=lambda q: q.version,
                default=None,
            )
            if old is not None:
                self._new_answer(turn, now, old.answer, old.custom_text)
        for name in (*sorted(PRINTED), "pitch", "summary"):
            setattr(turn.brief, name, copy.deepcopy(getattr(was, name)))
        turn.brief.meta.plan = copy.deepcopy(was.meta.plan)
        live = {r.id for name in ID_FIELD_BY_SECTION for r in getattr(turn.brief, name)}
        ledger = turn.brief.ids
        ledger.tombstones = [i for i in ledger.tombstones if i not in live]

    @staticmethod
    def _name(pack: Package | None, target: str) -> str:
        """What a line is called, for the sentence "I changed ..."."""
        rec = pack.find(target.split(".")[0]) if pack is not None else None
        for name in ("name", "what", "question", "text"):
            value = getattr(rec, name, "")
            if isinstance(value, str) and value:
                return value
        if PACKAGE_ID_RE.match(target.split(".")[0]):
            return ""  # the line is gone: a second click, or a second window
        return words(pack.language if pack else "en", "doc.look") if target else ""

    # ----------------------------------------------------------- the older ways to change a line of the Brief
    def printed(self, brief: Brief, path: str) -> bool:
        return self.written(brief) and path.split(".")[0] in PRINTED

    def number_of(self, brief: Brief, record_id: str) -> str:
        """The number in the package of a record of an older section."""
        pack = brief.package
        return (
            next((r.id for r in pack.records() if getattr(r, "ref", "") == record_id), "")
            if pack
            else ""
        )

    async def on_edit(self, turn: _Turn, ev: BriefEdit) -> None:
        parts = ev.item_id.split(".")
        number = self.number_of(turn.brief, parts[1]) if len(parts) > 1 else ""
        said = ev.value if isinstance(ev.value, str) else ""
        if not said.strip():
            raise NotFound(f"{ev.item_id}: change it on the approval page")
        field = FIELD_OF.get(parts[2], "") if len(parts) == 3 else ""
        rec = turn.brief.package.find(number) if turn.brief.package and number else None
        if field and hasattr(rec, field):  # the exact line is known: no call has to read anything
            await self.act(
                turn,
                PackageAction(
                    event_id=ev.event_id,
                    action="change_line",
                    target=f"{number}.{field}",
                    text=said[:4000],
                ),
            )
            return
        await self.on_text(turn, said, about=number)

    async def on_answer_edit(self, turn: _Turn, ev: AnswerEdit) -> None:
        """An answer of the talk is changed after the package was written: a change of the package like any other."""
        qa = turn.memory.qa_for(ev.card_id)
        if qa is None:
            raise NotFound(f"question {ev.card_id}")
        said = answer_text(
            qa.model_copy(update={"answer": ev.value, "custom_text": ev.custom_text})
        )
        if not said.strip():
            return
        before = turn.change_set
        await self.on_text(turn, f"{qa.card.question} {said}")
        if turn.change_set is not None and turn.change_set is not before:
            turn.change_set = turn.change_set.model_copy(
                update={"reason": f"{ANSWER_EDIT}{qa.card_id}"}
            )
            self._new_answer(turn, qa, ev.value, ev.custom_text)

    def _new_answer(self, turn: _Turn, qa: QaRecord, value: Any, typed: str | None) -> None:
        """The list of questions and answers says what counts now, and a later writing reads the same."""
        update = {
            "version": qa.version + 1,
            "status": "answered",
            "answer": value,
            "custom_text": typed,
            "answered_at": self.svc.clock.now(),
        }
        turn.memory.supersede_qa(qa, qa.model_copy(update=update))

    async def on_assumption(self, turn: _Turn, ev: AssumptionDecision) -> bool:
        """An assumption that stands for a line of "We assumed this". False: it belongs to a field of the Brief."""
        number = self.number_of(turn.brief, ev.id)
        if not number:
            return False
        text = ev.value if isinstance(ev.value, str) else ""
        await self.act(
            turn,
            PackageAction(
                event_id=ev.event_id,
                action="assumed",
                target=number,
                value="yes" if ev.decision == "accept" else "",
                text="" if ev.decision == "accept" else text,
            ),
        )
        return True


def _only_steers(text: str) -> bool:
    """ "Hello", "wait", "undo": said to the talk, not about the app."""
    found = route(text, has_pending_card=True)
    return found is not None and found.kind != "you_decide"


__all__ = ["PackageController"]
