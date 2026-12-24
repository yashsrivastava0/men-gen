"""The `screens` step: cards, source copy and COULD entries for every release screen (doc 18 1.2 step 10).

Batches of screens = clamp(floor(0.5 x writer max output / average card tokens), 1, cards_per_call_max). Every batch is a
checkpointed unit (`ctx.batch`); its patch is applied in SORTED batch order after all batches finished, so a resumed run
ends with the same bytes. Gate 1 runs inside each call (the runner's one re-ask per node). A flagged call marks its
screens degraded and appends to `ctx.flags`; a budget refusal or a stop request propagates untouched.
"""

from __future__ import annotations

import dataclasses
from collections import defaultdict
from typing import Any

from mde_spec_agent.calls.base import Truncated
from mde_spec_agent.derive.refused import names_of, own_words
from mde_spec_agent.lanes.screens.batching import gather_batches, run_split
from mde_spec_agent.lanes.screens.common import (
    Gate1,
    call_versions,
    chunked,
    degraded_flag,
    facts_text,
    glossary_block,
    lane_rules,
    log_rcode,
    needs_decision_flag,
)
from mde_spec_agent.lanes.screens.rules import Decided, arrived, decided_rules, spoken_of
from mde_spec_agent.lanes.screens.scrn.build import Built, assemble, screens_patch
from mde_spec_agent.lanes.screens.scrn.schema import ScrnIn, SlotIn
from mde_spec_agent.lanes.screens.scrn.slots import build_slot, incoming_edges, vocab_lines
from mde_spec_agent.lanes.screens.scrn.spec import (
    CALL_ID,
    SPEC,
    VERSION,
    out_schema_version,
    prompt_version,
)
from mde_spec_agent.lanes.screens.scrn.validate import graph_validators
from mde_spec_agent.run.context import RunContext
from mde_spec_agent.run.patch import Patch, merge_patches
from mde_spec_core.callkit.fusion import items_per_call
from mde_spec_core.callkit.prompt import estimate_tokens
from mde_spec_core.graph import Acceptance, Screen, SpecGraph
from mde_spec_core.handover import screen_texts
from mde_spec_core.render import render_card


def release_targets(graph: SpecGraph) -> list[str]:
    """Screens that get a model-written card: the release, except the system set (library cards, policy-locked)."""
    rows = [s for s in graph.screens.values() if s.status == "in" and not s.system]
    rows.sort(key=lambda s: (s.app_id, s.module_id or "", s.id))
    return [s.id for s in rows]


def avg_card_tokens(graph: SpecGraph, ids: list[str], writer: Any) -> float:
    if not ids:
        return 1.0
    est = [estimate_tokens(render_card(graph.screens[i]), writer) for i in ids]
    return (
        sum(est) / len(est) * 1.4 + 120
    )  # the model's card is richer than the baseline, plus its copy


def _criticality(c: dict[str, Any], graph: SpecGraph) -> tuple[int, int]:
    import re

    if c["basis_kind"] == "journey_moment":
        m = re.search(r"(FLW-\w+) step (\d+)", c["basis"])
        f = graph.flows.get(m.group(1)) if m else None
        if f and f.primary and m and int(m.group(2)) in f.moments_that_matter:
            return (0, 0)  # a signature moment of a primary journey
        return (1, 0 if f and f.primary else 1)
    return (2, 0)


def trim_could(patches: list[Patch], graph: SpecGraph, cap_by_profile: dict[str, int]) -> int:
    """Keep each app within its COULD cap, signature moments first (V-42's own advice: trim by criticality). A tier C entry
    (the fixed stack cannot build it) is NOT dropped silently: it stays an optional entry with its tier, goes first when
    the cap bites, and each one that survives is listed as a ``capability_risk`` flag for G2 (BUG-DG-2). Works on the patch
    dicts so the checkpointed patches stay as written."""
    cap = cap_by_profile[graph.meta.profile]
    per_app: dict[str, list[tuple[tuple[bool, int, int], str, int]]] = defaultdict(list)
    for p in patches:
        for sid, node in sorted(p["tables"].get("screens", {}).items()):
            for i, c in enumerate(node["could"]):
                per_app[node["app_id"]].append(
                    ((c["tier"] == "C", *_criticality(c, graph)), sid, i)
                )
    drop: set[tuple[str, int]] = set()
    for rows in per_app.values():
        rows.sort()
        drop |= {(sid, i) for _, sid, i in rows[cap:]}
    for p in patches:
        for sid, node in sorted(p["tables"].get("screens", {}).items()):
            node["could"] = [c for i, c in enumerate(node["could"]) if (sid, i) not in drop]
            for c in node["could"]:
                if c["tier"] == "C":
                    p.setdefault("flags", []).append(_tier_c_flag(sid, c))
    return len(drop)


def _tier_c_flag(screen_id: str, could: dict[str, Any]) -> dict[str, Any]:
    return {
        "kind": "capability_risk",
        "capability": f"could:{could['id']}",
        "label": "an optional idea that needs a capability the fixed stack cannot build",
        "tier": "C",
        "production_recommended": False,
        "implied_by": [f"COULD {screen_id}.{could['id']}"],
        "note": "kept as an optional entry with its tier; it is outside the approved hash and is built only if the stack allows it",
    }


def missing_rules(screen: Screen, copy: dict[str, str], rules: list[Decided]) -> list[Decided]:
    """The decided rules with a figure that the screen's words do not carry."""
    texts = screen_texts(screen, copy).values()
    return [r for r in rules if r.numbers and not arrived(r, texts)]


def _complaints(built: Built, rules: dict[str, list[Decided]]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for sid, s in built.screens.items():
        lost = missing_rules(s, built.copy, rules.get(sid, []))
        if lost:
            out[sid] = [
                f"{sid}: the decided rule {r.id} is not on this screen; state it with its figures "
                f"{', '.join(r.numbers)}: {r.text}"
                for r in lost
            ]
    return out


async def _repair_rules(
    ctx: RunContext,
    cs: Any,
    make_input: Any,
    slots: dict[str, SlotIn],
    built: Built,
    rules: dict[str, list[Decided]],
    assemble_of: Any,
) -> None:
    """ONE more call for the screens that lost a decided rule (only those with their one re-ask still unused). A better
    card replaces the first; nothing else changes."""
    runner = ctx.runner
    if runner is None:
        return
    found = _complaints(built, rules)
    wrong = {sid: e for sid, e in found.items() if not runner.ledger.has_used(sid)}
    if not wrong:
        return
    items = [slots[sid] for sid in sorted(wrong)]
    for sid in wrong:
        runner.ledger.mark(sid)
    inp = make_input(items).model_copy(
        update={"reask": [e for v in wrong.values() for e in v][:20]}
    )
    try:
        res = await runner.run(cs, inp, step="screens")
    except Truncated:
        return
    if res.used_fallback:
        return
    again = assemble_of(make_input(items), res.output, [s.id for s in items])
    still = _complaints(again, rules)
    for sid, s in again.screens.items():
        if sid not in still:
            built.screens[sid] = s
            built.copy.update({k: v for k, v in again.copy.items() if k in s.copy_keys})


def unspoken_rules(screen: Screen, copy: dict[str, str], rules: list[Decided]) -> list[Decided]:
    """The decided rules WITHOUT a figure ("everything is free") that the screen's words do not speak of."""
    texts = list(screen_texts(screen, copy).values())
    return [r for r in rules if not r.numbers and not spoken_of(r, texts)]


def place_rules(ctx: RunContext, rules: dict[str, list[Decided]]) -> None:
    """A rule still missing is written on its screen by code, word for word. One with a figure is listed as an issue,
    because the writer was asked for it twice; one without is only written down: whether other words say the same,
    code cannot tell."""
    copy = ctx.graph.locale_copy.get(ctx.graph.meta.source_language, {})
    for sid, mine in sorted(rules.items()):
        screen = ctx.graph.screens.get(sid)
        if screen is None:
            continue
        lost = missing_rules(screen, copy, mine)
        for r in [*lost, *unspoken_rules(screen, copy, mine)]:
            screen.acceptance.append(
                Acceptance(
                    given=f"a person on {screen.name}",
                    when=f"the rule {r.id} applies",
                    then=r.text,
                )
            )
            if r not in lost:
                continue
            ctx.flags.append(
                needs_decision_flag(
                    sid, f"the card's writer left out the rule {r.id}; code added it: {r.text}"
                )
            )


async def screens_step(ctx: RunContext) -> None:
    if ctx.runner is None:  # the zero-cost preview: the baseline cards stand (no model call)
        return
    cfg, rules = ctx.config, lane_rules()
    snap = ctx.graph.model_copy(deep=True)  # the frozen graph: batches read it, never the live one
    lang = snap.meta.source_language
    ids = release_targets(snap)
    if not ids:
        return
    copy0 = dict(snap.locale_copy.get(lang, {}))
    incoming = incoming_edges(snap)
    slots = {
        i: build_slot(
            snap.screens[i],
            snap,
            cfg,
            rules,
            research=ctx.research,
            copy=copy0,
            incoming=incoming,
            spec_input=ctx.spec_input,
        )
        for i in ids
    }
    # decided rules per screen, also of the screens that get no model-written card
    ruled = {
        sid: found
        for sid, s in snap.screens.items()
        if s.status == "in" and (found := decided_rules(snap, s, ctx.spec_input))
    }
    per_call = items_per_call(
        ctx.writer, avg_card_tokens(snap, ids, ctx.writer), cfg.fusion.cards_per_call_max, cfg
    )
    batches = chunked(ids, per_call)
    facts = facts_text(snap, ctx.spec_input)
    gloss = glossary_block(snap, config=cfg)
    vocab = vocab_lines()
    gate1 = Gate1(snap, cfg, ctx.research)
    cs = dataclasses.replace(
        SPEC,
        validators=(
            *SPEC.validators,
            *graph_validators(
                snap,
                cfg,
                rules,
                gate1,
                names_of(ctx.spec_input),
                own_words(ctx.spec_input),
            ),
        ),
    )
    versions = call_versions(ctx, CALL_ID, VERSION, prompt_version(), out_schema_version())

    def make_input(items: list[SlotIn]) -> ScrnIn:
        return ScrnIn(
            language=lang,
            profile=snap.meta.profile,
            vocab=vocab,
            facts=facts,
            glossary=gloss,
            slots=items,
        )

    def producer(n: int, batch_ids: list[str]):
        async def produce() -> Patch:
            results = await run_split(
                ctx, cs, [slots[i] for i in batch_ids], make_input, lambda s: s.id, "screens"
            )
            patches: list[Patch] = []
            flags: list[dict[str, Any]] = []
            rcode: list[dict[str, str]] = []
            for items, res in results:
                inp = make_input(items)
                built = assemble(snap, inp, res.output, cfg, rules, ids=[s.id for s in items])
                flags += built.flags
                rcode += built.notes.rows
                if res.flagged:
                    for sid, s in sorted(built.screens.items()):
                        s.degraded = True
                        flags.append(degraded_flag("screens", sid, res.reason or "fallback"))
                else:
                    await _repair_rules(
                        ctx,
                        cs,
                        make_input,
                        slots,
                        built,
                        ruled,
                        lambda i, o, ids_: assemble(snap, i, o, cfg, rules, ids=ids_),
                    )
                patches.append(screens_patch(built, lang))
            merged = merge_patches(patches)
            merged["flags"] = flags
            merged["rcode"] = rcode
            return merged

        return produce

    coros = [
        ctx.batch("screens", f"scrn-{n:03d}-{b[0]}", versions, producer(n, b))
        for n, b in enumerate(batches)
    ]
    patches = await gather_batches(coros)  # results come back in batch order
    trimmed = trim_could(patches, snap, cfg.profiles.could_cap_per_app)
    for p in patches:
        ctx.apply(p)
        ctx.flags.extend(p.get("flags", []))
        log_rcode(ctx, p.get("rcode", []), step="screens")
    place_rules(ctx, ruled)
    degraded = sum(1 for i in ids if ctx.graph.screens[i].degraded)
    ctx.emit(
        "notice",
        what="screens.done",
        step="screens",
        cards=len(ids),
        degraded=degraded,
        could_trimmed=trimmed,
    )
