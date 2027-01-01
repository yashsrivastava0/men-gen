"""``FlowHooks``: the thin mixin that applies the pure flow modules to a turn.

``Service`` inherits it; every method here is called from a one to three line hook in ``service.py``. The
class body under ``TYPE_CHECKING`` only tells the type checker what the host service provides.

Hooks, in the order a turn meets them:

* ``_flow_voice_remove``   a dictation read-back list is on screen and the user says "remove 2";
* ``_flow_hold_references`` references are handled here, so the understander's own reference updates and the
                           reference effects of its facts are not projected (BUG-21);
* ``_flow_references``     named references are stored as ``assumed`` (never Locked on a mention), a named
                           business is checked first, "exactly like" gets one patterns-only warning;
* ``_flow_on_message``     "everything is a must", five or more apps, voice echo and numbered read-back;
* ``_flow_locked_edit`` / ``_flow_locked_chat``  the impact-preview confirm for Locked values;
* ``reopen_slot``          the typed back-edge (one targeted question, at most ``max_back_edge_loops``).
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Sequence
from typing import TYPE_CHECKING, Any, cast

from pydantic import JsonValue

from mde_compass.domain import PatchOp
from mde_compass.domain.events import CardEvent, Notice
from mde_compass.engine.flows import (
    apps_scope,
    data,
    locked_edit,
    priorities,
    references,
    reopen,
    voice,
)
from mde_compass.engine.ports import Caller, TurnResult
from mde_compass.safety.screen import screen

if TYPE_CHECKING:
    from mde_compass.catalog import Catalog
    from mde_compass.config import CompassConfig
    from mde_compass.engine.ports import Ports
    from mde_compass.engine.service import _Turn
    from mde_compass.store.ports import Store
    from mde_core.clock import Clock


class _SystemEvent:
    """The synthetic inbound event of a turn the engine starts itself (the back-edge)."""

    def __init__(self, event_id: str) -> None:
        self.event_id = event_id
        self.contributor_id: str | None = None


class FlowHooks:
    if TYPE_CHECKING:
        catalog: Catalog
        config: CompassConfig
        ports: Ports | None
        store: Store
        clock: Clock
        _locks: dict[str, asyncio.Lock]

        def _t(self, turn: _Turn, key: str, **values: str | int) -> str: ...
        def _label(self, turn: _Turn, slot_id: str) -> str: ...
        def _section_label(self, turn: _Turn, path: str) -> str: ...
        def _prov(self, turn: _Turn, kind: str, quote: str = "") -> Any: ...
        def _rebuild(self, turn: _Turn) -> None: ...
        def _ctx(self, turn: _Turn) -> Any: ...
        async def _reshow_or_advance(self, turn: _Turn) -> None: ...
        async def _advance(self, turn: _Turn) -> None: ...
        async def _load(self, tenant: str, session_id: str, event: Any) -> _Turn: ...
        async def _commit(self, turn: _Turn) -> None: ...

    # ------------------------------------------------------------------ small helpers
    def _flow_who(self, turn: _Turn) -> str | None:
        """The contributor speaking (enterprise), so a second contributor's different value is disputed."""
        return getattr(turn.event, "contributor_id", None)

    def _flow_card_id(self, turn: _Turn) -> str:
        return f"Q-{len(turn.asked_cards()) + 1:03d}"

    def _flow_slot(self, turn: _Turn, slot_id: str) -> tuple[JsonValue, str]:
        rec = turn.slots.get(slot_id)
        return (rec.value, rec.status) if rec is not None else (None, "empty")

    # ------------------------------------------------------------------ references
    def _flow_filter_updates(self, updates: Sequence[Any]) -> list[Any]:
        """Reference updates from the understander are handled by ``_flow_references`` (stored as assumed); explicit
        removals still go through the slot store."""
        return [u for u in updates if u.slot_id != references.SLOT or u.remove]

    def _flow_hold_references(self, understood: Any) -> tuple[Any, list[str]]:
        """A reference named in a message is not projected from the interpreter's facts or updates (BUG-21), which
        would store it as the person's own value (Locked-capable) before ``_flow_references`` sees it; ``_flow_references`` stores it as ``assumed`` and says what needs
        saying. The facts stay in the ledger without that effect; removals still apply. Returns the understanding
        without those effects and every reference the message named (the ``references`` list first)."""

        def held(effect: Any) -> bool:
            return bool(effect.slot_id == references.SLOT and effect.mode != "remove")

        named: list[str] = list(understood.references)
        for upd in understood.slot_updates:
            if upd.slot_id == references.SLOT and not upd.remove:
                named += references.labels_in(upd.value)
        facts: list[Any] = []
        for fact in understood.facts:
            if not any(held(e) for e in fact.effects):
                facts.append(fact)
                continue
            for effect in filter(held, fact.effects):
                try:
                    named += references.labels_in(json.loads(effect.value_json))
                except ValueError:
                    continue  # a bad value names nothing (the projector would have refused it too)
            facts.append(
                fact.model_copy(update={"effects": [e for e in fact.effects if not held(e)]})
            )
        kept = understood.model_copy(
            update={
                "slot_updates": self._flow_filter_updates(understood.slot_updates),
                "facts": facts,
            }
        )
        return kept, named  # duplicates are harmless: ``_flow_references`` adds each label once

    def _flow_references(self, turn: _Turn, names: Sequence[str], text: str) -> None:
        """Store the references this message names as ``assumed`` and say what needs saying, once."""
        found: list[tuple[str, str]] = [(n, n) for n in names]
        own = references.own_business(text)
        if own is not None and own[0].casefold() not in {n.casefold() for n in names}:
            found.append((own[0], own[1]))
        if not found:
            return
        rec = turn.slots.get(references.SLOT)
        items: list[Any] = (
            list(rec.value) if rec is not None and isinstance(rec.value, list) else []
        )
        have = {str(i.get("label", "")).casefold() for i in items if isinstance(i, dict)}
        new: list[tuple[str, str]] = []
        for label, quote in found:
            if label.casefold() in have:
                continue
            have.add(label.casefold())
            new.append((label, quote))
            items.append({"label": label, "borrow": [], "avoid": []})
        if not new:
            return
        turn.slots.write(
            references.SLOT, items, state="assumed", provenance=self._prov(turn, "user_text", text[:300]),
            confidence=0.5, turn_id=turn.turn_id, contributor_id=self._flow_who(turn),
        )  # fmt: skip
        for label, quote in new:
            claimed = references.own_business(quote) is not None or (
                own is not None and own[0] == label
            )
            if claimed:
                turn.notice(
                    "reference_check", self._t(turn, "flows.reference.check_own", name=label)
                )
            elif references.exact_copy_cue(text):
                turn.notice(
                    "patterns_only", self._t(turn, "flows.reference.patterns_only", name=label)
                )

    # ------------------------------------------------------------------ which card is next

    # ------------------------------------------------------------------ answers to those cards

    # ------------------------------------------------------------------ messages
    def _flow_on_message(self, turn: _Turn, ev: Any, text: str, understood: Any) -> None:
        """After the understander: "everything is a must", many apps, voice echo."""
        quote = priorities.everything_is_must(text)
        if quote is not None:
            _, status = self._flow_slot(turn, priorities.SLOT)
            if status != "confirmed":
                turn.slots.write(
                    priorities.SLOT, priorities.SIGNAL_VALUE, state="volunteered",
                    provenance=self._prov(turn, "voice" if ev.input_mode == "voice" else "user_text", quote),
                    confidence=0.8, turn_id=turn.turn_id, contributor_id=self._flow_who(turn),
                )  # fmt: skip
        self._flow_phase_apps(turn, text)
        if ev.input_mode == "voice":
            self._flow_voice(turn, text, understood)

    def _flow_phase_apps(self, turn: _Turn, text: str) -> None:
        """Five or more apps listed in THIS message: the main two now, the rest as later scope records."""
        held, status = self._flow_slot(turn, apps_scope.APPS_SLOT)
        named = apps_scope.named_apps(text)
        if len(named) < data.policy().apps_phase_at:
            return
        plan = apps_scope.phase_plan(cast(JsonValue, apps_scope.union(named, held)))
        if plan is None:
            return
        status = status if status in ("volunteered", "confirmed") else "volunteered"
        prov = self._prov(turn, "user_text", text[:300])
        turn.slots.write(
            apps_scope.APPS_SLOT, cast(JsonValue, plan.now), state=status, provenance=prov,  # type: ignore[arg-type]
            confidence=0.7, turn_id=turn.turn_id, contributor_id=self._flow_who(turn),
        )  # fmt: skip
        feats, _ = self._flow_slot(turn, apps_scope.FEATURES_SLOT)
        records = apps_scope.later_records(plan.later, self._t(turn, "flows.apps.later_intent"))
        turn.slots.write(
            apps_scope.FEATURES_SLOT, apps_scope.merge_features(feats, records), state="volunteered",
            provenance=prov, confidence=0.7, turn_id=turn.turn_id, contributor_id=self._flow_who(turn),
        )  # fmt: skip
        pol = data.policy()
        turn.out.append(
            Notice(
                code="apps_phased",
                text=self._t(turn, "flows.apps.phased", now=apps_scope.names(plan.now), later=apps_scope.names(plan.later, pol.apps_max_listed_later)),
                chips=[a["name"] for a in plan.now],
            )
        )  # fmt: skip

    def _flow_voice(self, turn: _Turn, text: str, understood: Any) -> None:
        geo, _ = self._flow_slot(turn, "context.geo")
        brand, _ = self._flow_slot(turn, "brand.name")
        refs, _ = self._flow_slot(turn, references.SLOT)
        ambiguous = (
            bool(getattr(understood, "ambiguous", None))
            or float(getattr(understood, "confidence", 1.0)) < 0.5
        )
        plan = voice.plan(text, geo=geo, brand=brand, references=refs, ambiguous=ambiguous)
        chips = [e.text for e in plan.echoes]
        items = ", ".join(chips)
        if plan.readback:
            echo = self._t(turn, "flows.voice.echo_line", items=items) if chips else ""
            body = self._t(
                turn,
                "flows.voice.readback",
                n=len(plan.statements),
                list=voice.numbered(plan.statements),
                echo=echo,
            )
            turn.say(body, chips=chips)
        elif chips:
            turn.notice("voice_echo", self._t(turn, "flows.voice.echo", items=items), chips=chips)

    async def _flow_voice_remove(self, turn: _Turn, text: str) -> bool:
        """ "remove 2" right after a numbered read-back: clear what that line saved (honestly, or say nothing was)."""
        items = voice.last_list([line.text for line in turn.transcript if line.role == "assistant"])
        picked = voice.removal_request(text, len(items)) if items else []
        if not picked:
            return False
        from mde_compass.engine.language import normalize

        gone = [items[n - 1] for n in picked]
        cleared = 0
        for statement in gone:
            norm = normalize(statement)
            for slot_id, rec in turn.slots.all().items():
                quotes = [
                    normalize(p.quote) for p in rec.provenance if p.type == "voice" and p.quote
                ]
                if not any(q and q in norm for q in quotes):
                    continue
                part = voice.removable(rec.value, norm)
                if part is None:
                    continue  # several items and none named: say so rather than clear what we cannot tell
                res = turn.slots.write(
                    slot_id, part, state="volunteered", provenance=self._prov(turn, "voice", statement),
                    remove=True, turn_id=turn.turn_id,
                )  # fmt: skip
                cleared += 1 if res.applied else 0
        listed = ", ".join(gone)
        turn.say(
            self._t(
                turn,
                "flows.voice.removed" if cleared else "flows.voice.remove_nothing",
                items=listed,
            )
        )
        left = [s for i, s in enumerate(items, start=1) if i not in picked]
        if left:
            turn.say(self._t(turn, "flows.voice.remaining", list=voice.numbered(left)))
        self._rebuild(turn)
        await self._reshow_or_advance(turn)
        return True

    # ------------------------------------------------------------------ Locked values
    def _flow_locked_card(self, turn: _Turn, ops: Sequence[PatchOp]) -> bool:
        from mde_compass.engine.service import VARIANTS_FRAME

        changes = locked_edit.changed_locked(turn.brief, self.catalog, ops)
        if not changes:
            return False
        card = locked_edit.build_card(
            turn.brief, changes, catalog=self.catalog, card_id=self._flow_card_id(turn),
            language=turn.lang, frame=VARIANTS_FRAME,
            section=self._section_label(turn, changes[0][0].brief_path),
        )  # fmt: skip
        turn.asked.append((card, {"frame": VARIANTS_FRAME, "reason": "locked_change"}))
        turn.out.append(CardEvent(card=card))
        return True

    def _flow_locked_edit(self, turn: _Turn, ev: Any) -> bool:
        """A UI edit of a Locked value asks first (with what depends on it); anything else applies at once."""
        return self._flow_locked_card(turn, [PatchOp(op="set", path=ev.item_id, value=ev.value)])

    def _flow_locked_chat(self, turn: _Turn, ops: Sequence[PatchOp]) -> bool:
        """The same confirm for a change made in words, when the ops are plain edits of Locked slots."""
        return self._flow_locked_card(turn, ops)

    # ------------------------------------------------------------------ the typed back-edge
    async def reopen_slot(
        self, caller: Caller, session_id: str, slot_id: str, reason: str
    ) -> TurnResult:
        """A later stage (research) reopens ONE slot with a single targeted question; never a new interview.

        At most ``config.gate.max_back_edge_loops`` such questions per session, then a notice and nothing else.
        The card is answered like any variant pick (a new value, or "Keep what I said")."""
        from mde_compass.engine import service as svc
        from mde_core.errors import Conflict, NotFound
        from mde_core.ids import new_id

        assert self.ports is not None, "Service.ports is not bound"
        slot = self.catalog.slots.get(slot_id)
        if slot is None:
            raise NotFound(f"slot {slot_id}")
        token = svc._TENANT.set(caller.tenant_id)
        try:
            async with self._locks.setdefault(session_id, asyncio.Lock()):
                async with self.store.begin(caller.tenant_id) as uow:
                    session = await uow.sessions.get(session_id)
                    if not await uow.sessions.try_begin_turn(session_id):
                        raise Conflict("a turn is already running for this session")
                    seq_before = session.outbound_seq
                try:
                    turn = await self._load(
                        caller.tenant_id, session_id, _SystemEvent(new_id("evt"))
                    )
                    await self._flow_reopen(turn, slot_id, screen(reason).text[:300])
                    await self._commit(turn)
                finally:
                    async with self.store.begin(caller.tenant_id) as uow:
                        await uow.sessions.end_turn(session_id)
                async with self.store.begin(caller.tenant_id) as uow:
                    produced = await uow.events.list_outbound(session_id, after_seq=seq_before)
                return TurnResult(accepted=True, events=produced)
        finally:
            svc._TENANT.reset(token)

    async def _flow_reopen(self, turn: _Turn, slot_id: str, reason: str) -> None:
        from mde_compass.engine.service import VARIANTS_FRAME

        assert self.ports is not None
        slot = self.catalog.slots[slot_id]
        if (
            reopen.loops_used([q.why for q in turn.questions])
            >= self.config.gate.max_back_edge_loops
        ):
            turn.notice("back_edge_limit", self._t(turn, "flows.reopen.limit"))
            return
        cur = turn.slots.get(slot_id)
        current = cur.value if cur is not None else None
        vs = await self.ports.variant_maker.variants(
            self._ctx(turn), path=slot.brief_path, current=current, reason=reason
        )
        variants = [(v.label, v.value, v.reason) for v in vs.variants]
        card = reopen.build_card(slot, catalog=self.catalog, card_id=self._flow_card_id(turn), reason=reason, current=current, variants=variants, language=turn.lang, frame=VARIANTS_FRAME)  # fmt: skip
        turn.asked.append(
            (card, {"frame": VARIANTS_FRAME, "reason": reopen.REASON, "slot": slot_id})
        )
        turn.out.append(CardEvent(card=card))
