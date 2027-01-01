"""What every screen and message must have, and whether the app can be walked through (D-476).

``detail_checks`` names what is missing, for the repair call. ``complete_details`` fills what is still blank after it
with a plain line, so that nothing the builder needs is empty. A written value is never replaced.
"""

from __future__ import annotations

import re
from collections.abc import Iterator

from mde_compass.domain.package import CHANNELS, MAX_MOTION, PICTURE_SOURCES, Finding, Package
from mde_compass.engine.look_contrast import with_status
from mde_compass.engine.look_words import refused_colours
from mde_compass.engine.package_text import fact_words, fold, has_phrase, t

STATES: tuple[str, ...] = ("loading", "empty", "error", "retry")
MAX_SCREENS_BUILT = 60  # the builder takes no more
MAX_EFFECTS = 4
_CHANNEL_WORDS: tuple[tuple[str, str], ...] = (
    ("e-mail", "email"),
    ("mail", "email"),
    ("sms", "sms"),
    ("text", "text message"),
    ("inbox", "inbox"),
    ("in-app", "in the app"),
    ("in app", "in the app"),
    ("in the app", "in the app"),
    ("push", "push"),
    ("notification", "push"),
)


def channel(value: str) -> str:
    """The builder's spelling of how a message reaches somebody ("" when nothing was said)."""
    low = fold(value)
    if not low:
        return ""
    if low in CHANNELS:
        return low
    return next((name for word, name in _CHANNEL_WORDS if word in low), "push")


def picture_source(value: str) -> str:
    low = fold(value)
    return next((s for s in PICTURE_SOURCES if s in low), "placeholder")


def _f(code: str, text: str, *ids: str, serious: bool = True) -> Finding:
    return Finding(code=code, text=text, ids=[i for i in ids if i], serious=serious)


def detail_checks(pack: Package) -> list[Finding]:
    return list(_checks(pack))


def _checks(pack: Package) -> Iterator[Finding]:
    for s in pack.screens:
        missing = [n for n in STATES if not getattr(s, n).strip()]
        if missing:
            yield _f(
                "screen_states_missing",
                f"{s.id} {s.name} does not say what stands there for: {', '.join(missing)}",
                s.id,
                serious=False,
            )
        if not s.does:
            yield _f("screen_no_action", f"{s.id} {s.name}: one can do nothing there", s.id)
        dead = [a.text for a in s.does if not a.follows.strip() and not a.to]
        if dead:
            yield _f(
                "action_no_result",
                f'{s.id} {s.name}: nothing follows from "{dead[0]}" (say what follows, or where it leads)',
                s.id,
            )
    for p in pack.paths:
        if not p.steps or not p.done_when.filled():
            yield _f(
                "path_no_end",
                f"{p.id} {p.name} has no steps or does not say when one has arrived",
                p.id,
            )
    for m in pack.messages:
        if not m.channel or not m.if_refused.strip():
            yield _f(
                "message_no_channel",
                f"{m.id} ({m.when}) does not say how it arrives, or what happens when that is not allowed",
                m.id,
                serious=False,
            )
    if len(pack.screens) > MAX_SCREENS_BUILT:
        yield _f(
            "too_many_screens",
            f"{len(pack.screens)} screens; at most {MAX_SCREENS_BUILT} can be built",
        )


def on_screen_text(when: str, words: str, channel: str) -> bool:
    """An error or a "saved" that the writer filed as a message: it happens on a screen and reaches nobody elsewhere."""
    if channel not in ("", "push", "in the app") or not re.search(r"\bS\d+\b", when):
        return False
    return has_phrase(f"{when} {words}", fact_words().on_screen)


def link_basics(pack: Package, skip: frozenset[str] = frozenset()) -> None:
    """A first screen for every kind of person and a screen that every message opens, where the writers left none."""
    places = sorted(pack.screens, key=lambda s: (s.main_place == 0, s.main_place))
    if not places:
        return
    for w in pack.people:
        if w.id not in skip and not w.first_screen:
            mine = [s for s in places if w.id in s.people] or [s for s in places if not s.people]
            w.first_screen = mine[0].id if mine else ""
    for m in pack.messages:
        if m.id in skip or m.opens:
            continue
        said = fold(m.text)
        named = sorted((s for s in places if fold(s.name) in said), key=lambda s: -len(s.name))
        numbers = set(re.findall(r"\b[RS]\d+\b", m.when))
        about = [s for s in places if s.id in numbers] or [
            s for s in places if numbers & set(s.rules)
        ]
        m.opens = (named or about or places)[0].id


def complete_details(pack: Package, before: Package | None = None) -> None:
    """Fill what is blank. After a change (``before``) only what is new: nothing else may move under the person's eyes."""
    lang = pack.language
    old = {r.id for r in before.records()} if before else set()
    link_basics(pack, frozenset(old))
    look = pack.look
    if look.palette is not None and (before is None or look.palette != before.look.palette):
        no = refused_colours([w.text for w in pack.words] + [x.text for x in look.avoid])
        look.palette = with_status(look.palette, no)
    if before is None:
        _complete_look_motion(pack)
    for s in pack.screens:
        if s.id in old:
            continue
        for name in STATES:
            if not getattr(s, name).strip():
                setattr(s, name, t(lang, f"details.{name}"))
    for m in pack.messages:
        if m.id in old:
            continue
        m.channel = channel(m.channel) or "push"
        if not m.if_refused.strip():
            m.if_refused = t(lang, "details.if_refused")


def _complete_look_motion(pack: Package) -> None:
    lang, look = pack.language, pack.look
    look.effects = [x.strip() for x in look.effects if x.strip()][:MAX_EFFECTS] or [
        t(lang, "details.effect_shadow"),
        t(lang, "details.effect_press"),
    ]
    look.motion = [x.strip() for x in look.motion if x.strip()][:MAX_MOTION] or [
        t(lang, "details.motion_fade"),
        t(lang, "details.motion_slide"),
    ]


__all__ = [
    "MAX_SCREENS_BUILT",
    "STATES",
    "channel",
    "complete_details",
    "detail_checks",
    "link_basics",
    "picture_source",
]
