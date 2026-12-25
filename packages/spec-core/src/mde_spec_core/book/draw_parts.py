"""The parts of a drawing: from one placed component of a layout to a block that knows its size and paints itself.

What a component is comes from its name, its place, its height, its role and its content, in this order of trust. What nobody
can guess is drawn as a text, never left out."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from itertools import pairwise

from .draw_canvas import WIDE, Letters, Sheet, base_line, letters_of, shortened, width, wrapped
from .look_colours import contrast
from .screens import Placed

Paint = Callable[[Sheet, float, float, float, float], None]  # sheet, x, y, width, height

FIGURE = r"[^\w\s,;]{0,3}\d[\d.,:]*\d|[^\w\s,;]{0,3}\d"
_FIGURES = re.compile(rf"^(?P<name>.*?)\s*(?P<figures>(?:(?<!\S)(?:{FIGURE})(?:\s?[^\W\d]{{1,3}}|\s?[%€$£¥₹₦])?(?:\s+|$)){{1,2}})$")  # fmt: skip


@dataclass
class Block:
    wide: float
    high: float
    paint: Paint
    side: str = "left"
    grows: float = 0  # how much higher it may become when there is room
    beside: bool = False
    below: bool = False


# ----------------------------------------------------------------------------------------------------- what a place means
def words_of(component: str) -> set[str]:
    """``PriceLine`` -> price, line."""
    return {w.lower() for w in re.findall(r"[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+", component)}


NOT_SEEN = re.compile(
    r"\b(in (the )?place of|instead of|replaces|sheet from below|from below|slides? (up|in)|pops? up|opens? (over|on a)|"
    r"only (when|after|if)|after a (touch|tap)|when (it |the )?(is )?(open|touched)|hidden|folded away|overlay|over the lower)\b",
    re.IGNORECASE,
)
SENTENCE = re.compile(
    r"\b(in|part of|inside) (the|a|one) (running )?(sentence|text)\b|\brunning text\b", re.I
)
COLUMNS = re.compile(r"\b(two|three|four|2|3|4)[\s-]*(columns?|across|in a row|side by side|beside each other|tiles)\b", re.I)  # fmt: skip
_MANY = {"two": 2, "2": 2, "three": 3, "3": 3, "four": 4, "4": 4}


def columns_of(place: str) -> int:
    m = COLUMNS.search(place)
    if m:
        return _MANY[m[1].lower()]
    return 2 if re.search(r"\b(grid|mosaic)\b", place, re.I) else 0


def side_of(place: str) -> str:
    """left, right or centre; "" when nothing is said."""
    found = [
        (m.start(), side)
        for side, rx in (
            ("right", r"\bright\b|\btrailing\b|\bat the end\b"),
            ("left", r"\bleft\b|\bleading\b|\bat the start\b"),
            ("centre", r"\bcent(re|er)(ed)?\b|\bin the middle\b"),
        )
        if (m := re.search(rx, place, re.I))
    ]
    return min(found)[1] if found else ""


# ------------------------------------------------------------------------------------------------------- what a part shows
def figures_of(text: str) -> tuple[str, list[str]]:
    """``2 rye loaves 4.80 9.60`` -> ("2 rye loaves", ["4.80", "9.60"])."""
    m = _FIGURES.match(text.strip())
    if not m:
        return text.strip(), []
    parts = re.findall(rf"(?:{FIGURE})(?:\s?[^\W\d]{{1,3}}(?!\w)|\s?[%€$£¥₹₦])?", m["figures"])
    return m["name"].strip(" :,"), [p.strip() for p in parts]


def items_of(content: str) -> list[str]:
    return [x.strip() for x in re.split(r"\s*(?:;|\n|•)\s*", content) if x.strip()]


def options_of(content: str) -> list[str]:
    """``Whole / Sliced`` -> the options of a choice."""
    found = [x.strip() for x in re.split(r"\s+[/|]\s+", content) if x.strip()]
    return found if 2 <= len(found) <= 5 and all(len(x) <= 24 for x in found) else []


# ---------------------------------------------------------------------------------------------------------------- shapes
def picture(s: Sheet, x: float, y: float, w: float, h: float, *, r: float | None = None) -> None:
    """A calm shape that says "here is a picture": ground, hill and light, no icon."""
    r = s.corner if r is None else r
    key = f"{s.name}p{len(s.out)}"
    # a pale second colour would leave an empty place
    role = "second" if contrast(s["second"], s["ground"]) >= 1.6 else "quiet_text"
    x0 = WIDE - x - w if s.rtl else x
    s.raw(f'<clipPath id="{key}"><rect x="{x0:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{min(r, w / 2, h / 2):.1f}"/></clipPath><g clip-path="url(#{key})">')  # fmt: skip
    s.rect(x, y, w, h, s.soft(role, 0.22), r=0)
    s.circle(x + w * 0.72, y + h * 0.3, min(w, h) * 0.13, s.soft(role, 0.1))
    s.circle(x + w * 0.2, y + h * 1.18, max(w, h) * 0.55, s.soft(role, 0.38))
    s.circle(x + w * 0.88, y + h * 1.3, max(w, h) * 0.52, s.soft(role, 0.52))
    s.raw("</g>")


def ghost(s: Sheet, x: float, y: float, w: float) -> None:
    """Two quiet bars: "and more of the same"."""
    s.rect(x, y, w * 0.46, 11, s.soft("line", 0.9), r=5.5)
    s.rect(x + w * 0.82, y, w * 0.18, 11, s.soft("line", 0.9), r=5.5)


def tick(s: Sheet, x: float, y: float, colour: str) -> None:
    s.strokes([(x - 5, y), (x - 1, y + 4.5), (x + 6, y - 5)], colour, 2.4)


def edge_of(s: Sheet, role: str) -> dict[str, object]:
    return {"edge": s["text"], "thick": 1.5} if role in s.weak else {}


def fitting(text: str, letters: Letters, room: float) -> Letters:
    """The letters a little smaller when one line would not hold the text, never below four fifths."""
    need = width(text, letters)
    if need <= max(room, 0):  # nothing written needs no room, not even where there is none
        return letters
    return letters.sized(round(letters.size * max(room / need, 0.8), 1))


# -------------------------------------------------------------------------------------------------------------- the blocks
def button(s: Sheet, p: Placed, wide: float) -> Block:
    told = p.content or " ".join(re.findall(r"[A-Z]?[a-z]+|\d+", p.component))
    label, high = fitting(told, letters_of(s.look, p.text_role or "label"), wide - 24), max(p.height_points, 48)  # fmt: skip
    words = words_of(p.component)
    quiet = bool(
        words & {"text", "link", "quiet", "ghost", "plain", "second", "secondary", "outline"}
    )
    role = p.colour_role if p.colour_role in ("second", "error", "disabled") else s.pressed

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        text = shortened(told, label, w - 24)
        if quiet and p.colour_role not in ("error", "disabled"):
            if words & {"outline", "secondary", "second"}:
                c.rect(x, y, w, h, "none", edge=c.ink(role), thick=1.5)
                c.text(x + w / 2, base_line(y, label, h), text, label, c.ink(role), "middle")
            else:
                at, anchor = (x + w / 2, "middle") if w > WIDE * 0.7 else (x, "start")
                c.text(at, base_line(y, label, h), text, label, c.ink(role), anchor, under=True)
            return
        c.rect(x, y, w, h, c[role], **edge_of(c, role))  # type: ignore[arg-type]
        c.text(x + w / 2, base_line(y, label, h), text, label, c[f"text_on_{role}"], "middle")

    return Block(wide, high, paint)


def icon(s: Sheet, p: Placed, wide: float) -> Block:
    words = words_of(p.component) | words_of(p.content.title())
    size = max(p.height_points, 44)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        ink, mid, cy = c.ink(p.colour_role or "text"), x + 12, y + h / 2
        if words & {"close", "cancel"}:
            c.line(mid - 7, cy - 7, mid + 7, cy + 7, ink, 2.2)
            c.line(mid + 7, cy - 7, mid - 7, cy + 7, ink, 2.2)
        elif words & {"menu", "more"}:
            for d in (-6, 0, 6):
                c.line(mid - 9, cy + d, mid + 9, cy + d, ink, 2.2)
        elif words & {"add", "plus", "new"}:
            c.line(mid - 8, cy, mid + 8, cy, ink, 2.4)
            c.line(mid, cy - 8, mid, cy + 8, ink, 2.4)
        elif words & {"back", "arrow", "previous"}:
            c.strokes([(mid + 4, cy - 9), (mid - 5, cy), (mid + 4, cy + 9)], ink, 2.6)
        elif words & {"next", "forward", "chevron"}:
            c.strokes([(mid - 4, cy - 9), (mid + 5, cy), (mid - 4, cy + 9)], ink, 2.6)
        else:
            c.circle(mid, cy, 10, "none", ink, 2.2)
            c.circle(mid, cy, 3, ink)

    return Block(min(wide, 48), size, paint)


def choice(s: Sheet, p: Placed, wide: float, options: list[str]) -> Block:
    label, high = letters_of(s.look, "label"), max(p.height_points, 44)
    role = p.colour_role if p.colour_role in ("main", "second") else "second"

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        one = w / len(options)
        c.rect(x, y, w, h, c["card"], edge=c.soft("text", 0.35))
        c.rect(x + 3, y + 3, one - 6, h - 6, c[role], r=max(c.corner - 3, 0), **edge_of(c, role))  # type: ignore[arg-type]
        for i, option in enumerate(options):
            small = label.sized(min(label.size, 17))
            ink = c[f"text_on_{role}"] if i == 0 else c.ink("text", "card")
            c.text(x + one * (i + 0.5), base_line(y, small, h), shortened(option, small, one - 12), small, ink, "middle")  # fmt: skip

    return Block(wide, high, paint)


def counter(s: Sheet, p: Placed, wide: float) -> Block:
    label, number, high = (
        letters_of(s.look, "body"),
        letters_of(s.look, "number"),
        max(p.height_points, 48),
    )
    name, found = figures_of(p.content)
    value = found[-1] if found else next(iter(re.findall(r"\d+", p.content)), "1")
    role = p.colour_role if p.colour_role in ("main", "second") else "main"

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        at = x + w - 148 if w > 200 else x
        if at > x:
            c.text(x, base_line(y, label, h), shortened(name.rstrip(" -−+"), label, at - x - 8), label, c.ink("text"))  # fmt: skip
        for i, sign in enumerate("-+"):
            mid = at + 24 + i * 100
            c.circle(mid, y + h / 2, 21, c[role] if sign == "+" else c["card"], c.ink(role), 1.5)
            ink = c[f"text_on_{role}"] if sign == "+" else c.ink(role, "card")
            c.line(mid - 7, y + h / 2, mid + 7, y + h / 2, ink, 2.4)
            if sign == "+":
                c.line(mid, y + h / 2 - 7, mid, y + h / 2 + 7, ink, 2.4)
        c.text(at + 74, base_line(y, number, h), value, number, c.ink("text"), "middle")

    return Block(max(wide, 148), high, paint)


def switch(s: Sheet, p: Placed, wide: float) -> Block:
    label, high = letters_of(s.look, p.text_role or "body"), max(p.height_points, 48)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        c.text(x, base_line(y, label, h), shortened(p.content, label, w - 64), label, c.ink("text"))
        role = p.colour_role if p.colour_role in ("main", "second") else "main"
        c.rect(x + w - 52, y + h / 2 - 15, 52, 30, c[role], r=15, **edge_of(c, role))  # type: ignore[arg-type]
        c.circle(x + w - 15, y + h / 2, 12, c[f"text_on_{role}"])

    return Block(wide, high, paint)


def entry(s: Sheet, p: Placed, wide: float) -> Block:
    """A field one types into: what it asks above, what stands in it inside."""
    small, body = letters_of(s.look, "small"), letters_of(s.look, "body")
    name, _, value = p.content.partition(":")
    box = max(p.height_points, 50)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        c.text(x, base_line(y, small), shortened(name.strip(), small, w), small, c.ink("quiet_text", need=4.5))  # fmt: skip
        top = y + small.height + 5
        c.rect(x, top, w, box, c["card"], edge=c.soft("text", 0.45), thick=1.2)
        c.text(x + 14, base_line(top, body, box), shortened(value.strip(), body, w - 28), body, c.ink("text", "card"))  # fmt: skip
        if not value.strip():
            c.line(x + 14, top + 14, x + 14, top + box - 14, c.ink("main", "card"), 1.6)

    return Block(wide, small.height + 5 + box, paint)


def message(s: Sheet, p: Placed, wide: float) -> Block:
    body = letters_of(s.look, p.text_role or "body")
    role = p.colour_role if p.colour_role in ("success", "warning", "error", "disabled", "second") else "warning"  # fmt: skip
    lines = wrapped(p.content, body, wide - 28)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        c.rect(x, y, w, h, c[role], **edge_of(c, role))  # type: ignore[arg-type]
        c.lines(x + 14, y + 12, lines, body, c[f"text_on_{role}"])

    return Block(wide, body.height * len(lines) + 24, paint)


def tag(s: Sheet, p: Placed, wide: float) -> Block:
    label = fitting(p.content, letters_of(s.look, p.text_role or "label"), wide - 40)
    text = shortened(p.content, label, wide - 40)
    own = min(width(text, label) + 40, wide)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        filled = p.colour_role in ("main", "second", "success", "warning", "error")
        fill, ink = (c[p.colour_role], c[f"text_on_{p.colour_role}"]) if filled else (c["card"], c.ink("text", "card"))  # fmt: skip
        c.rect(x, y, w, h, fill, edge=c.soft("text", 0.4))
        c.circle(x + 13, y + h / 2, 3.2, c["ground"], c.soft("text", 0.4))
        c.text(x + 25, base_line(y, label, h), text, label, ink)

    return Block(own, max(p.height_points, label.height + 14), paint)


def bar(s: Sheet, names: list[str], high: float = 58) -> Block:
    """The main places at the foot, the first one chosen."""
    small = letters_of(s.look, "small")
    small = small.sized(min(small.size, 12.5 if len(names) > 3 else 14))

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        c.line(0, y, WIDE, y, c["line"])
        one = w / max(len(names), 1)
        for i, name in enumerate(names):
            mid = x + one * (i + 0.5)
            ink = c.ink("main") if i == 0 else c.ink("quiet_text")
            c.rect(mid - 10, y + 9, 20, 20, ink if i == 0 else "none", r=min(c.corner, 10), edge=ink, thick=1.8)  # fmt: skip
            c.text(mid, y + 47, shortened(name, small, one - 4), small, ink, "middle")

    return Block(WIDE, high, paint, side="centre")


def progress(s: Sheet, p: Placed, wide: float) -> Block:
    body = letters_of(s.look, p.text_role or "small")
    numbers = [float(x) for x in re.findall(r"\d+", p.content)[:2]]
    share = min(numbers[0] / numbers[1], 1) if len(numbers) == 2 and numbers[1] else 0.4
    lines = wrapped(p.content, body, wide, 2)

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        at = c.lines(x, y, lines, body, c.ink("text"))
        role = p.colour_role if p.colour_role in ("main", "second") else "main"
        c.rect(x, at + 7, w, 10, c.soft("line", 0.9), r=5)
        c.rect(x, at + 7, max(w * share, 10), 10, c[role], r=5, **edge_of(c, role))  # type: ignore[arg-type]

    return Block(wide, body.height * len(lines) + 19, paint)


def pictures(s: Sheet, p: Placed, wide: float, room: float) -> Block:
    """One picture with what stands below it, or a wall of them in columns."""
    many = columns_of(p.place)
    body, small = letters_of(s.look, p.text_role or "body"), letters_of(s.look, "small")
    number = letters_of(s.look, "number")
    items = items_of(p.content) or [""]
    if many:
        gap = 14.0
        full = min(wide * many + gap * (many - 1), room) if wide < WIDE * 0.7 else min(wide, room)
        one = (full - gap * (many - 1)) / many
        rows = 2 if len(items) <= many * 2 else 3
        high = one + body.height + small.height + 10
        note = body.sized(min(body.size, one / 7.5))

        def wall(c: Sheet, x: float, y: float, w: float, h: float) -> None:
            for i in range(many * rows):
                left, top = x + (i % many) * (one + gap), y + (i // many) * (high + gap)
                picture(c, left, top, one, one)
                if i >= len(items):
                    ghost(c, left, top + one + 14, one)
                    continue
                words = [t.strip() for t in items[i].split(",") if t.strip()]
                counts = [t for t in words if re.fullmatch(r"\d{1,3}", t)]
                told = [t for t in words if t not in counts[:1]]
                if counts:
                    r = 24.0 if one > 120 else 17.0
                    c.circle(left + r + 8, top + one - r - 8, r, c["second"], c["text"] if "second" in c.weak else "", 1.5)  # fmt: skip
                    c.text(left + r + 8, base_line(top + one - 2 * r - 8, number, 2 * r), counts[0], number, c["text_on_second"], "middle")  # fmt: skip
                at = c.lines(left, top + one + 6, [shortened(told[0] if told else "", note, one)], note, c.ink("text"))  # fmt: skip
                c.lines(left, at, [shortened(", ".join(told[1:]), small, one)], small, c.ink("quiet_text", need=4.5))  # fmt: skip

        return Block(full, high * rows + gap * (rows - 1), wall)
    lines = wrapped(p.content, body, wide, 2) if p.content else []
    below = body.height * len(lines) + (8 if lines else 0)
    high = float(p.height_points) or (wide * 0.62 if wide > 180 else wide)

    def single(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        full = w >= WIDE - 2
        picture(c, x, y, w, h - below, r=0 if full else None)
        c.lines(
            x + (16 if full else 0), y + h - below + 6, lines, body, c.ink(p.colour_role or "text")
        )

    return Block(wide, high + below, single, grows=wide * 0.55 if not p.height_points and wide > 180 else 0)  # fmt: skip


def rows(s: Sheet, p: Placed, wide: float, *, ghosts: int = 0, on: str = "ground") -> Block:
    """Lines of a list: the name left, the figure at the right edge, what is less important below in quiet letters."""
    role = p.text_role or "body"
    body, small = letters_of(s.look, "body" if role in ("display", "title", "number") else role), letters_of(s.look, "small")  # fmt: skip
    large = letters_of(s.look, role if role in ("display", "title") else "number")
    laid: list[tuple[list[str], str, list[str], float]] = []
    for item in items_of(p.content) or [""]:
        head, _, rest = item.partition(", ") if figures_of(item.partition(", ")[0])[1] else (item, "", "")  # fmt: skip
        name, found = figures_of(head)
        figure = found[-1] if found else ""
        less = [*found[:-1], *([rest] if rest else [])]
        taken = width(figure, large) + 14 if figure else 0
        # a line without a name is a figure with its explanation: the figure leads
        lines = wrapped(name, body, wide - taken, 2)
        less_lines = [t for x in less for t in wrapped(x, small, wide - (0 if rest or not name else taken), 2)]  # fmt: skip
        high = max(body.height * len(lines), large.height if figure else 0) + small.height * len(less_lines)  # fmt: skip
        laid.append((lines, figure, less_lines, max(high + 18, float(p.height_points))))
    ruled = len(laid) + ghosts > 1

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        for i, (lines, figure, less, high) in enumerate(laid):
            inner = max(body.height * len(lines), large.height if figure else 0)
            top = y + (high - inner - small.height * len(less)) / 2
            ink = c.ink(p.colour_role or "text", on, 4.5)
            if figure:
                at, anchor = (x + w, "end") if lines or (p.place and side_of(p.place) == "right") else (x, "start")  # fmt: skip
                c.text(at, base_line(top, large, inner), figure, large, ink, anchor)
            c.lines(x, top + (inner - body.height * len(lines)) / 2, lines, body, ink)
            if less:
                right = not lines and side_of(p.place) == "right"
                c.lines(x + w if right else x, top + inner, less, small, c.ink("quiet_text", on, 4.5), "end" if right else "start")  # fmt: skip
            y += high
            if ruled and (i < len(laid) - 1 or ghosts):
                c.line(x, y, x + w, y, c["line"])
        for i in range(ghosts):
            ghost(c, x, y + 22, w)
            y += 54
            if i < ghosts - 1:
                c.line(x, y, x + w, y, c["line"])

    return Block(wide, sum(r[3] for r in laid) + 54 * ghosts, paint)


def writing(s: Sheet, p: Placed, wide: float, *, on: str = "ground", most: int = 4) -> Block:
    look = letters_of(s.look, p.text_role or "body")
    side = side_of(p.place) or "left"
    lines = wrapped(p.content, look, wide, most)
    touched = bool(p.touch) or p.colour_role == "main"

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        ink = c.ink(p.colour_role or "text", on, 3.0 if look.size >= 24 else 4.5)
        at, anchor = {"right": (x + w, "end"), "centre": (x + w / 2, "middle")}.get(
            side, (x, "start")
        )
        for i, line in enumerate(lines):
            c.text(at, base_line(y + (h - look.height * len(lines)) / 2 + look.height * i, look), line, look, ink, anchor, under=touched and p.colour_role == "main")  # fmt: skip

    return Block(wide, max(look.height * len(lines), float(p.height_points)), paint)


def sentence(s: Sheet, blocks: list[tuple[Placed, str]], wide: float) -> Block:
    """Parts that read as one sentence: pieces that stand in the text already are marked in it, the others follow."""
    first = blocks[0][0]
    look = letters_of(s.look, first.text_role or "display")
    text, marks = "", []
    for p, words in blocks:
        if p.colour_role == "main" or p.touch:
            marks.append(words)
        if words.casefold() not in text.casefold():
            text = f"{text} {words}".strip()
    lines = wrapped(text, look, wide, 12)

    joined = " ".join(lines)
    spans = [(at, at + len(m)) for m in marks if (at := joined.casefold().find(m.casefold())) >= 0]

    def paint(c: Sheet, x: float, y: float, w: float, h: float) -> None:
        plain, start = c.ink(first.colour_role or "text"), 0
        for i, line in enumerate(lines):
            cuts = {start, start + len(line)}
            for a, b in spans:
                cuts |= {min(max(q, start), start + len(line)) for q in (a, b)}
            stops = sorted(cuts)
            runs = [
                (joined[a:b], any(m <= a and b <= e for m, e in spans)) for a, b in pairwise(stops)
            ]
            c.runs(x, base_line(y + look.height * i, look), runs, look, plain, c.ink("main"))
            start += len(line) + 1

    return Block(wide, look.height * len(lines) + 6, paint)
