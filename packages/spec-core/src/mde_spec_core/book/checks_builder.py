"""Checks 21, 22 and 23: the builder reads what is written; one can sign in and out, the platform is said, lists and forms
have their states; every journey is whole and no sentence of the person is set aside without a record that carries it."""

from __future__ import annotations

import json
import re

from .book import Book, walk
from .builder import (
    MOTION_MAX,
    PLATFORM_LINE,
    ROLE_NAMES,
    chosen_look,
    has_curve,
    has_time,
    runtime,
    says_refusal,
)
from .checking import Check, CheckInput, Finding
from .checks_intake import not_said_yet
from .looks import BUTTON_ROLES, COLOUR_ROLES, TEXT_ROLES
from .screens import ScreenWorks
from .texts import snake

_HEX = re.compile(r"#[0-9A-Fa-f]{6}")
# a screen with these has a list of something on it
LIST_STATES = ("loading", "empty", "failed", "very_full")
_TYPED = ("text", "phone_number", "email", "whole_number", "decimal", "money")
_SIGN_OUT = re.compile(r"(?i)sign[ _-]?out|log[ _-]?out|logout|signout")
_RECORD = re.compile(
    r"\b(?:(?:SCR|RUL|DEC|MSG|ENT|SHD|PHN|ROL|FLW|OP|CHK|OFF|CMP)-\w+(?:\.\w+)*|(?:EVW|APP)\.\w+)"
)


def _hole(check: int, where: str, what: str, fix: str, order: str = "") -> Finding:
    return Finding(check=check, where=where, what=what, fix=fix, order=order)


# ------------------------------------------------------------------------------------------- 21 the builder reads it
def _messages(book: Book) -> list[Finding]:
    out: list[Finding] = []
    told = [o.does for o in book.operations] + [r.text for r in book.rules]
    for m in book.messages:
        order = f"messages:{m.id}"
        if m.channel not in runtime().channels:
            out.append(_hole(21, m.id, f"The builder does not know the channel “{m.channel}”.", f"Use one of: {', '.join(runtime().channels)}.", order))  # fmt: skip
        if not any(m.id in text for text in told):
            out.append(_hole(21, m.id, f"No server call and no rule says when {m.id} is sent and to whom.", "Write it where the sending call stands."))  # fmt: skip
    return out


def _abilities(book: Book) -> list[Finding]:
    out: list[Finding] = []
    can = runtime()
    for p in book.phone:
        if p.ability not in can.phone:
            out.append(_hole(21, p.id, f"The builder cannot run the ability “{p.ability}”.", "Take another one, or leave it out.", "messages:"))  # fmt: skip
        if p.expo_part and p.expo_part not in can.libraries:
            out.append(_hole(21, p.id, f"The app template has no library “{p.expo_part}”.", "Name one it has, or none.", "messages:"))  # fmt: skip
        if not (p.asked_when and p.if_refused.strip()):
            continue
        for w in book.works:
            if w.id in p.screens and not says_refusal(w, p):
                what = f"{w.id} does not say what stands there when the phone does not allow {p.ability}."
                out.append(_hole(21, w.id, what, "Add a moment with its words.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def _colours(book: Book) -> list[Finding]:
    out: list[Finding] = []
    for look in book.looks:
        order = f"look:LOOK-{look.number}"
        values = [v for c in (*look.colours, *look.other_colours) for v in (c.light, c.dark)]
        values += [v for c in look.own_colours for v in (c.light, c.dark, c.letters_light, c.letters_dark)]  # fmt: skip
        if bad := sorted({v for v in values if not _HEX.fullmatch(v)}):
            out.append(_hole(21, f"LOOK-{look.number}", f"Not a colour as #RRGGBB: {', '.join(bad[:5])}.", "Write every colour as #RRGGBB.", order))  # fmt: skip
        if taken := sorted(c.name for c in look.own_colours if snake(c.name) in ROLE_NAMES):
            out.append(_hole(21, f"LOOK-{look.number}", f"A colour of the look's own has the name of a role: {', '.join(taken)}.", "Give it another name.", order))  # fmt: skip
        first = {u.role for u in look.fonts[0].uses} if look.fonts else set()
        if missing := [r for r in TEXT_ROLES if look.fonts and r not in first]:
            out.append(_hole(21, f"LOOK-{look.number}", f"The first pair of typefaces has no {', '.join(missing)}; the builder reads no other pair.", "Put every text role into the first pair.", order))  # fmt: skip
        if len(look.motion) > MOTION_MAX:
            out.append(_hole(21, f"LOOK-{look.number}", f"{len(look.motion)} ways of moving; the builder reads {MOTION_MAX}.", "Keep three.", order))  # fmt: skip
        for m in look.motion:
            if not (has_time(m.how_fast) and has_curve(m.how_fast)):
                out.append(_hole(21, f"LOOK-{look.number}", f"“{m.how_fast}” is not read: it needs “N ms” from 40 to 600 and “spring” or “linear”.", "Write the time and the curve.", order))  # fmt: skip
    return out


def _colour_roles(book: Book) -> list[Finding]:
    look = chosen_look(book)
    own = {x for c in (look.own_colours if look else []) for x in (c.name, snake(c.name), f"text_on_{snake(c.name)}")}  # fmt: skip
    known = {"", "disabled", *COLOUR_ROLES, *BUTTON_ROLES, *own}
    out: list[Finding] = []
    for s in book.screen_looks:
        used = {p.colour_role for x in s.layouts for z in x.zones for p in z.parts}
        if bad := sorted(used - known):
            out.append(Finding(check=21, where=s.id, what=f"The layouts of {s.id} use colour roles nobody has: {', '.join(bad)}.", fix="Use a colour role of the look.", order=f"screen_layouts:{s.id}", severity="note"))  # fmt: skip
    return out


def sheet_text(book: Book, works: ScreenWorks) -> str:
    """What a builder reads for one screen: its sheet and the recommended layout."""
    rows = [works.model_dump(mode="json", exclude_defaults=True, exclude={"answered"})]
    for s in book.screen_looks:
        if s.id == works.id and s.layouts:
            chosen = next((x for x in s.layouts if x.recommended), s.layouts[0])
            rows.append(chosen.model_dump(mode="json", exclude_defaults=True))
    return json.dumps(rows, ensure_ascii=False, separators=(",", ":"))


def _sheets(ci: CheckInput) -> list[Finding]:
    out: list[Finding] = []
    most = ci.limits.sheet_tokens_max
    for w in ci.book.works:
        tokens = int(len(sheet_text(ci.book, w)) / ci.limits.chars_per_token)
        if tokens > most:
            out.append(_hole(21, w.id, f"The sheet of {w.id} has about {tokens} tokens, the builder keeps {most}.", "Say each thing once; cut nothing the screen needs.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def _one_each(book: Book) -> list[Finding]:
    """The builder finds each part, input, button, moment, test and failure by its ID."""
    out: list[Finding] = []
    for w in book.works:
        rows = (*w.parts, *w.inputs, *w.actions, *w.moments, *w.tests, *(f for a in w.actions for f in a.failures))  # fmt: skip
        ids = [x.id for x in rows]
        for twice in sorted({i for i in ids if ids.count(i) > 1}):
            what = f"{twice} stands for two elements of the screen; the builder needs an ID for each."  # fmt: skip
            out.append(_hole(21, twice, what, "Give one of them another key.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def builder_reads(ci: CheckInput) -> list[Finding]:
    book = ci.book
    return [
        *_one_each(book),
        *not_said_yet(ci),
        *_messages(book),
        *_abilities(book),
        *_colours(book),
        *_colour_roles(book),
        *_sheets(ci),
    ]


# ----------------------------------------------------------------------- 22 signing in and out, platform, lists, forms
def _kind(book: Book, screen: str) -> str:
    return next((b.kind for b in book.briefs if b.id == screen), "")


def _signing(book: Book) -> list[Finding]:
    out: list[Finding] = []
    screens = {b.id for b in book.briefs}
    for p in book.people:
        if not p.first_screen:
            out.append(_hole(22, p.id, f"{p.name} has no first screen: signed in, nothing opens.", "Name their home screen.", "ways:"))  # fmt: skip
        elif _kind(book, p.first_screen) == "auth" and p.first_screen in screens:
            out.append(_hole(22, p.id, f"The first screen of {p.name} is a sign-in screen, not their home.", "Name their home screen.", "ways:"))  # fmt: skip
    if not any(r.sign_in == "needed" for r in book.routes) or book.meta.only:
        return out
    doors = {b.id for b in book.briefs if b.kind in ("auth", "onboarding")}
    if not doors:
        out.append(_hole(22, "APP", "Screens need somebody signed in, and there is no screen to sign in or start on.", "Add a welcome or sign-in screen."))  # fmt: skip
        return out
    if not {w.id for w in book.works} >= screens:
        return out
    signs_out = any(
        _SIGN_OUT.search(f"{a.id} {a.label} {a.does}") and doors & set(a.targets)
        for w in book.works
        for a in w.actions
    )
    if not signs_out:
        out.append(_hole(22, "APP", "No button signs out and returns to the welcome or sign-in screen.", "Add it where one's own account is.", _own_account(book)))  # fmt: skip
    return out


def _own_account(book: Book) -> str:
    own = next((b.id for b in book.briefs if re.search(r"(?i)profile|account|settings|more", b.name)), "")  # fmt: skip
    home = own or next((p.first_screen for p in book.people if p.first_screen), "")
    return f"screen_works:{home}" if home else ""


def _lists(book: Book) -> list[Finding]:
    """A screen that shows a list says what stands there while it loads, without anything, when it fails and when very
    full."""
    out: list[Finding] = []
    many: set[str] = set()
    for o in book.operations:
        many |= {f"{o.name}.{v.name}" for v in o.outs if v.many or v.type == "list"}
        if o.paging.strip():
            many.add(o.name)
    for w in book.works:
        sources = [s for p in w.parts for s in p.sources]
        if not any(s in many or s.partition(".")[0] in many for s in sources):
            continue
        said = {m.question for m in w.moments} | {a.question for a in w.answered}
        if missing := [k for k in LIST_STATES if k not in said]:
            what = f"{w.id} shows a list and says nothing for: {', '.join(missing)}."
            out.append(_hole(22, w.id, what, "A moment or an answer for each.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def _forms(book: Book) -> list[Finding]:
    out: list[Finding] = []
    for w in book.works:
        for i in w.inputs:
            if i.type not in _TYPED:
                continue
            lacks = [n for n, v in (("limits", i.limits), ("what is said when it is wrong", i.when_wrong if i.required else "-")) if not v.strip()]  # fmt: skip
            if lacks:
                what = f"The input “{i.label or i.what}” has no {' and no '.join(lacks)}."
                out.append(_hole(22, i.id, what, "Say what fits and what is said when it does not.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def signed_and_whole(ci: CheckInput) -> list[Finding]:
    book = ci.book
    out: list[Finding] = []
    if book.people and not any(x.id == PLATFORM_LINE or re.search(r"(?i)iphone|android|\bios\b|web", x.text) for x in book.app):  # fmt: skip
        out.append(_hole(22, "APP", "Nothing says on which phones the app runs.", "Say it in the lines about the app."))  # fmt: skip
    return [*out, *_signing(book), *_lists(book), *_forms(book)]


# -------------------------------------------------------------------------------------- 23 journeys and said sentences
def _journeys(book: Book) -> list[Finding]:
    out: list[Finding] = []
    roles = {x.id for x in book.people}
    for p in book.paths:
        if gone := [x for x in p.who if x not in roles]:
            what = f"The journey “{p.name}” needs {', '.join(gone)}, which no kind of person of the book is."
            out.append(_hole(23, p.id, what, "Name people of the book.", f"paths:{p.id}"))
        fields = [
            ("how it starts", p.starts.strip()),
            ("what else can happen", p.branches),
            ("what stays when it is left half way", p.left_half_way.strip()),
            ("when it is done", p.done_when),
            ("what the others see", p.others_see.strip() if len(book.people) > 1 else "-"),
        ]
        if lacks := [n for n, v in fields if not v]:
            what = f"The journey “{p.name}” does not say {', '.join(lacks)}."
            out.append(_hole(23, p.id, what, "Fill each in.", f"paths:{p.id}"))
    return out


def _said_set_aside(book: Book) -> list[Finding]:
    """A sentence of the person is set aside only by naming the record that carries it."""
    said = {x.id: x for x in book.lines if x.mark == "said"}
    if not said:
        return []
    numbers = {n for n, _ in walk(book)}
    out: list[Finding] = []
    for row in book.not_needed:
        line = said.get(row.what)
        if line is None or line.kind == "not_part":  # what is left out has nothing to carry it
            continue
        carriers = [n for n in _RECORD.findall(row.because) if n in numbers and n != row.what]
        if not carriers:
            what = (
                f"The person said “{line.text}”. It is set aside without a record that carries it."
            )
            call = "screen_works" if line.record.startswith("SCR-") else "settle"
            out.append(_hole(23, row.what, what, "Use it, or name the number of the record that carries it.", f"{call}:{line.record}"))  # fmt: skip
    return out


def whole_journeys(ci: CheckInput) -> list[Finding]:
    return [*_journeys(ci.book), *_said_set_aside(ci.book)]


CHECKS: dict[int, Check] = {21: builder_reads, 22: signed_and_whole, 23: whole_journeys}
