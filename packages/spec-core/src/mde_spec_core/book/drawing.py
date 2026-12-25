"""Code draws every layout as a simple SVG from its zones, colours and texts (prompt 16, section 6.4).

A phone of 390 by 844 points on first view, in the normal state: the zones with their share of the height, each part at its
place with its size, its letters, its colours and its real content. What opens later, stands in the place of something else
or belongs to another mode is not in the picture; ``<desc>`` names it. The same records give the same bytes."""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from .book import Book
from .draw_canvas import FOOT, HIGH, TOP, WIDE, Sheet, clean, num
from .draw_parts import (
    NOT_SEEN,
    SENTENCE,
    Block,
    bar,
    button,
    choice,
    columns_of,
    counter,
    entry,
    figures_of,
    icon,
    message,
    options_of,
    pictures,
    progress,
    rows,
    sentence,
    side_of,
    switch,
    tag,
    words_of,
    writing,
)
from .languages import language
from .looks import Look
from .screens import Layout, Placed, Zone

GAP, LEAST_GAP = 12.0, 6.0
_BELOW = re.compile(r"\b(below|under|underneath|beneath|full width|whole width|edge to edge|new line)\b", re.I)  # fmt: skip
_BESIDE = re.compile(r"\b(beside|next to|on the same line)\b", re.I)
_REPEATS = re.compile(r"\b(one below the other|below each other|each|every|rows?|list)\b", re.I)
_SURFACE = re.compile(r"\b(sheet|card|slip|panel|ticket|paper|note)\b", re.I)
_NO_BAR = re.compile(r"\b(no|none|not|without|hidden|gone)\b", re.I)
PICTURES = {"picture", "pictures", "photo", "photos", "image", "map", "cover", "video", "portrait", "poster", "illustration", "avatar", "gallery"}  # fmt: skip
ICONS = {"back", "arrow", "close", "menu", "icon", "chevron"}
CHOICES = {"choice", "segment", "segments", "segmented", "tabs", "chips", "filter", "switch"}
MESSAGES = {"message", "banner", "notice", "warning", "alert", "hint"}


@dataclass
class _Zone:
    zone: Zone
    high: float
    lines: list[list[Block]]
    surface: bool = False
    top: float = 0
    needs: float = field(default=0, init=False)

    def __post_init__(self) -> None:
        self.needs = sum(max(b.high for b in line) for line in self.lines) + LEAST_GAP * (len(self.lines) + 1)  # fmt: skip


# ----------------------------------------------------------------------------------------------- what a part is drawn as
class _Reader:
    """Knows of the sheet of the screen what helps to read a placed component: which ones are inputs, which are buttons,
    and which belong to a mode that is not the normal one."""

    def __init__(self, book: Book, screen: str, sheet: Sheet) -> None:
        self.sheet = sheet
        works = next((w for w in book.works if w.id == screen), None)
        self.actions = {a.id for a in works.actions} if works else set()
        self.inputs = {i.id for i in works.inputs} if works else set()
        normal = works.modes[0].name if works and works.modes else ""
        self.other_mode = {p.id for p in works.parts if p.modes and normal and normal not in p.modes} if works else set()  # fmt: skip

    def seen(self, p: Placed) -> bool:
        return p.part not in self.other_mode and not p.only_when and not NOT_SEEN.search(p.place)

    def said(self, p: Placed, wide: float, on: str, room: float, options: list[str]) -> Block:
        """As the writer of the layout says."""
        s, items = self.sheet, [x for x in p.content.split(";") if x.strip()]
        match p.drawn_as:
            case "picture":
                return pictures(s, p, wide, room)
            case "button":
                return button(s, p, wide)
            case "icon":
                return icon(s, p, wide)
            case "field":
                return entry(s, p, wide)
            case "choice":
                return choice(s, p, wide, options or items or [p.content])
            case "switch":
                return switch(s, p, wide)
            case "counter":
                return counter(s, p, wide)
            case "message":
                return message(s, p, wide)
            case "tag":
                return tag(s, p, wide)
            case "progress":
                return progress(s, p, wide)
            case "bar":
                return bar(s, [x for x in re.split(r"\s*[,;/|·]\s*", p.content) if x][:5])
            case "rows":
                again = bool(_REPEATS.search(p.place))
                return rows(s, p, wide, ghosts=2 if again and len(items) <= 1 else 0, on=on)
            case _:
                return writing(s, p, wide, on=on)

    def block(self, p: Placed, wide: float, on: str, room: float) -> Block:
        s, words = self.sheet, words_of(p.component)
        options = options_of(p.content)
        if p.drawn_as:
            return self.said(p, wide, on, room, options)
        if words & ICONS and not words & PICTURES and not p.content.strip() and wide < 90:
            return icon(s, p, wide)
        if options and (words & CHOICES or p.part in self.actions | self.inputs):
            return choice(s, p, wide, options)
        if words & {"counter", "stepper", "plus", "minus"}:
            return counter(s, p, wide)
        if words & {"switch", "toggle"}:
            return switch(s, p, wide)
        if words & {"bar", "navigation"} and not words & {"progress", "search", "action", "button", "title", "top"}:  # fmt: skip
            return bar(s, [x for x in re.split(r"\s*[,;/|·]\s*", p.content) if x][:5])
        if words & PICTURES:
            return pictures(s, p, wide, room)
        if words & {"progress", "meter", "ring", "gauge"}:
            return progress(s, p, wide)
        if p.part in self.inputs or words & {"field", "input", "search"}:
            return entry(s, p, wide)
        items = [x for x in p.content.split(";") if x.strip()]
        again = bool(words & {"row", "rows", "list"} or _REPEATS.search(p.place))
        loud = p.text_role in ("display", "title", "heading") and not figures_of(p.content.partition(", ")[0])[1]  # fmt: skip
        row_like = bool(words & {"row", "rows", "list", "line", "entry", "item", "cell"})
        row_like = row_like and not (loud and len(items) <= 1 and not again)
        if ("button" in words or (p.part in self.actions and p.height_points >= 40)) and not row_like:  # fmt: skip
            return button(s, p, wide)
        if words & MESSAGES or p.colour_role in ("success", "warning", "error"):
            return message(s, p, wide)
        if words & {"tag", "badge", "chip", "pill"}:
            return tag(s, p, wide)
        if row_like or ";" in p.content or p.text_role == "number":
            return rows(s, p, wide, ghosts=2 if again and len(items) <= 1 else 0, on=on)
        return writing(s, p, wide, on=on)


def _wide(p: Placed, margin: float) -> float:
    if columns_of(p.place):
        return WIDE * p.width_percent / 100 if p.width_percent else WIDE - 2 * margin
    if p.width_percent >= 97:
        return WIDE if words_of(p.component) & PICTURES else WIDE - 2 * margin
    return min(WIDE * p.width_percent / 100, WIDE - 2 * margin) if p.width_percent else WIDE - 2 * margin  # fmt: skip


def _margin(layout: Layout, look: Look | None) -> float:
    """One left edge for the whole screen: half of what the most usual wide part leaves free."""
    wide = [p.width_percent for z in layout.zones for p in z.parts if 78 <= p.width_percent <= 95]
    if wide:
        common = max(sorted(set(wide)), key=wide.count)
        return WIDE * (100 - common) / 200
    return float(max(12, min(look.spacing_points if look else 16, 32)))


# ------------------------------------------------------------------------------------------------------ lines of a zone
def _in_sentence(p: Placed) -> bool:
    return p.drawn_as == "sentence" or (not p.drawn_as and bool(SENTENCE.search(p.place)))


def _blocks(reader: _Reader, zone: Zone, margin: float, inner: float, on: str, hidden: list[str]) -> list[Block]:  # fmt: skip
    out: list[Block] = []
    run = [p for p in zone.parts if reader.seen(p) and _in_sentence(p)]
    if run:
        told = " ".join(p.content for p in run).casefold()
        run = [p for p in zone.parts if p in run or (reader.seen(p) and p.content and p.content.casefold() in told)]  # fmt: skip
    for p in zone.parts:
        if not reader.seen(p):
            hidden.append(p.content or p.component)
        elif run and p is run[0]:
            out.append(sentence(reader.sheet, [(q, q.content) for q in run], WIDE - 2 * margin))
        elif p not in run:
            room = WIDE - 2 * inner
            wide = _wide(p, margin)
            block = reader.block(p, wide if inner == margin else min(wide, room), on, room)
            block.side = block.side if block.side == "centre" else side_of(p.place) or "left"
            block.below = bool(_BELOW.search(p.place))
            block.beside = bool(_BESIDE.search(p.place))
            out.append(block)
    return out


def _lines(blocks: Sequence[Block], room: float) -> list[list[Block]]:
    """Parts that name different sides and fit stand beside each other, all others below."""
    out: list[list[Block]] = []
    for b in blocks:
        last = out[-1] if out else []
        fits = sum(x.wide for x in last) + b.wide <= room + 1
        free = b.side not in {x.side for x in last} or b.beside
        if last and fits and free and not b.below and (b.beside or b.side != "left"):
            if b.beside and b.side in {x.side for x in last}:
                b.side = "right"
            last.append(b)
        else:
            out.append([b])
    return out


# ------------------------------------------------------------------------------------------------------------- the zones
def _share(zones: list[_Zone], high: float) -> None:
    """Zones keep their share of the height; one that stays gets what its parts need, taken from the ones that scroll."""
    moving = [z for z in zones if not z.zone.stays] or zones
    for z in zones:
        if z in moving:
            continue
        lacks = z.needs - z.high
        biggest = max(moving, key=lambda m: m.high)
        if lacks > 0 and biggest.high - lacks > high * 0.2:
            z.high += lacks
            biggest.high -= lacks


def _paint(s: Sheet, z: _Zone, first: bool, last: bool, margin: float, inner: float, key: str) -> None:  # fmt: skip
    lines = z.lines
    if not lines:
        return
    spare = z.high - z.needs
    for line in lines:  # a picture may use the room nobody needs
        for b in line:
            if b.grows and spare > 0:
                b.high += min(b.grows, spare)
                spare -= min(b.grows, spare)
    highs = [max(b.high for b in line) for line in lines]
    gap = min(max(LEAST_GAP, (z.high - sum(highs)) / (len(lines) + 1)), GAP + 4 if z.zone.stays else GAP)  # fmt: skip
    used = sum(highs) + gap * (len(lines) - 1)
    too_much = used > z.high + 2
    y = z.top + gap
    if z.zone.stays and not first:
        y = z.top + max((z.high - used) / 2, LEAST_GAP)
    elif z.zone.stays and first and last:
        y = z.top + LEAST_GAP
    if z.surface:
        wide = WIDE - 2 * margin
        s.rect(margin, z.top + 4, wide, min(used + 2 * gap + 4, z.high - 8) if not too_much else z.high + 40, s["card"], edge=s["line"])  # fmt: skip
        y += 4
    if too_much:
        s.raw(f'<clipPath id="{key}"><rect x="0" y="{num(z.top)}" width="{WIDE}" height="{num(z.high)}"/></clipPath><g clip-path="url(#{key})">')  # fmt: skip
    if first and len(lines[0]) == 1 and lines[0][0].wide >= WIDE and lines[0][0].grows:
        lines[0][
            0
        ].high += y  # a picture over the whole width begins at the very top, behind the clock
        highs[0] += y
        y = 0
    for line, high in zip(lines, highs, strict=True):
        for b in line:
            x = {"right": WIDE - inner - b.wide, "centre": (WIDE - b.wide) / 2}.get(b.side, inner)
            b.paint(s, max(x, 0) if b.wide < WIDE else 0, y + (high - b.high) / 2, b.wide, b.high)
        y += high + gap
    if too_much:
        s.raw("</g>")
        if not last:
            s.line(0, z.top + z.high, WIDE, z.top + z.high, s["line"])


def _phone(s: Sheet) -> None:
    ink = s["text"]
    s.circle(WIDE / 2, 23, 6, s.soft("text", 0.8))
    s.rect(WIDE - 46, 18, 24, 11, "none", r=3, edge=ink, thick=1.2)
    s.rect(WIDE - 44, 20, 15, 7, ink, r=1.5)
    for i, h in enumerate((4, 6, 8, 10)):
        s.rect(WIDE - 76 + i * 5, 29 - h, 3.4, h, ink, r=1)
    s.rect(WIDE / 2 - 67, HIGH - 13, 134, 5, ink, r=2.5)


def _places(book: Book, screen: str, layout: Layout) -> list[str]:
    """The names for the bar at the foot, when this layout says that there is one and no zone holds it."""
    said = layout.bar.strip()
    if not said or _NO_BAR.search(said):
        return []
    if any(words_of(p.component) & {"bar", "navigation"} for z in layout.zones for p in z.parts):
        return []
    names = {b.id: b.name for b in book.briefs}
    for person in book.people:
        if screen in person.main_places and len(person.main_places) > 1:
            here = [screen, *[x for x in person.main_places if x != screen]]
            order = sorted(here, key=person.main_places.index)
            return [names.get(x, x) for x in order]
    return []


def draw_layout(book: Book, screen: str, layout: Layout, look: Look | None, *, dark: bool = False) -> str:  # fmt: skip
    """One screen of a phone. Without a look: greys. Every text of the app is escaped; no script, no outside address."""
    name = f"{layout.id.replace('.', '-')}-{look.number if look else 0}{'n' if dark else ''}-"
    s = Sheet(look, dark=dark, rtl=language(book.meta.language).direction == "rtl", name=name)
    reader, hidden = _Reader(book, screen, s), []
    margin = _margin(layout, look)
    places = _places(book, screen, layout)
    foot = 58.0 if places else 0.0
    room = HIGH - TOP - FOOT - foot
    zones: list[_Zone] = []
    for z in (z for z in layout.zones if not z.below):
        surface = not z.stays and bool(_SURFACE.search(f"{z.name} {layout.grouping}")) and any(
            p.width_percent < 97 and not columns_of(p.place) for p in z.parts
        )  # fmt: skip
        inner = margin + 16 if surface else margin
        blocks = _blocks(reader, z, margin, inner, "card" if surface else "ground", hidden)
        share = max(z.to_percent - z.from_percent, 0) / 100 * room
        zones.append(_Zone(z, share, _lines(blocks, WIDE - 2 * inner), surface))
    _share(zones, room)
    s.raw(f'<rect width="{WIDE}" height="{HIGH}" fill="{s["ground"]}"/>')
    top = float(TOP)
    for i, z in enumerate(zones):
        z.top = top
        last = i == len(zones) - 1
        _paint(s, z, i == 0, last, margin, margin + 16 if z.surface else margin, f"{name}z{i}")
        top += z.high
    if places:
        bar(s, places).paint(s, 0, HIGH - FOOT - foot, WIDE, foot)
    _phone(s)
    turn = ' direction="rtl"' if s.rtl else ""
    later = f" Not in the picture: {'; '.join(dict.fromkeys(hidden))}." if hidden else ""
    if below := [z.name for z in layout.zones if z.below]:
        later += f" Below the picture, when one scrolls: {'; '.join(below)}."
    told = f"<title>{clean(layout.name)}</title><desc>{clean(layout.idea + later)}</desc>"
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDE} {HIGH}" width="{WIDE}" height="{HIGH}"{turn}>'
        f"{told}{''.join(s.out)}</svg>\n"
    )
