"""What every drawing of a layout is made of: the sheet, the colours and the letters of a look, texts that are measured,
broken and shortened. Plain SVG: every text is escaped, there is no script and no outside address.

A picture of a page cannot load a typeface, so each family has a plain stand-in of its kind behind it. Widths are estimates
on the safe side; a narrow or wide family is drawn narrow or wide."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field, replace
from xml.sax.saxutils import escape

from .look_colours import contrast, fill_only
from .looks import BUTTON_ROLES, Look
from .typefaces import SYSTEM, typeface

WIDE, HIGH = 390, 844
TOP, FOOT = 47, 34  # the phone's own bars

GREYS = {
    "ground": "#F4F4F4", "card": "#FFFFFF", "text": "#222222", "quiet_text": "#666666", "main": "#3A3A3A",
    "text_on_main": "#FFFFFF", "second": "#707070", "text_on_second": "#FFFFFF", "line": "#D8D8D8", "success": "#E3E3E3",
    "text_on_success": "#333333", "warning": "#E3E3E3", "text_on_warning": "#333333", "error": "#E3E3E3",
    "text_on_error": "#333333", "disabled": "#DDDDDD", "text_on_disabled": "#666666",
}  # fmt: skip
GREYS_DARK = GREYS | {
    "ground": "#161616", "card": "#222222", "text": "#EEEEEE", "quiet_text": "#B0B0B0", "main": "#D0D0D0",
    "text_on_main": "#161616", "second": "#A0A0A0", "text_on_second": "#161616", "line": "#3A3A3A", "success": "#333333",
    "text_on_success": "#DDDDDD", "warning": "#333333", "text_on_warning": "#DDDDDD", "error": "#333333",
    "text_on_error": "#DDDDDD", "disabled": "#333333", "text_on_disabled": "#AAAAAA",
}  # fmt: skip
# role -> size, weight, height of a line; used where a look says nothing
SIZES = {
    "display": (34, 700, 1.15), "title": (28, 700, 1.2), "heading": (21, 600, 1.25), "body": (17, 400, 1.35),
    "label": (17, 600, 1.2), "small": (14, 400, 1.35), "number": (17, 600, 1.2),
}  # fmt: skip
# where a role is missing: from which other one, and how much larger or smaller
LIKE = {
    "display": (("title", 1.25), ("body", 1.9)), "title": (("display", 0.8), ("body", 1.55)),
    "heading": (("title", 0.75), ("body", 1.2)), "body": (("label", 1.0),), "label": (("body", 1.0),),
    "small": (("body", 0.8),), "number": (("body", 1.0),),
}  # fmt: skip
STACKS = {
    "serif": "Georgia, 'Times New Roman', serif",
    "sans": "Helvetica, Arial, sans-serif",
    "display": "Impact, 'Arial Black', Helvetica, sans-serif",
    "handwriting": "'Bradley Hand', 'Comic Sans MS', cursive",
    "mono": "Menlo, 'Courier New', monospace",
}


@dataclass(frozen=True)
class Letters:
    stack: str
    size: float
    weight: int
    line: float
    kind: str = "sans"
    stretch: float = 1.0  # a narrow family below 1, a wide one above

    @property
    def height(self) -> float:
        return self.size * self.line

    def sized(self, size: float) -> Letters:
        return replace(self, size=size)


def letters_of(look: Look | None, role: str) -> Letters:
    """The letters of a text role in the first pair of the look."""
    role = role if role in SIZES else "body"
    size, weight, line = SIZES[role]
    uses = {u.role: u for u in look.fonts[0].uses} if look and look.fonts else {}
    use, factor = uses.get(role), 1.0
    if use is None:
        use, factor = next(((uses[r], f) for r, f in LIKE[role] if r in uses), (None, 1.0))
    if use is None:
        return Letters(STACKS["sans"], size, weight, line)
    family, stretch, kind = use.family, 1.0, "sans"
    known = typeface(family)
    if known:
        kind = known.kind
        if re.search(r"\b(narrow|slim|condensed)\b", known.character):
            stretch = 0.84
        elif re.search(r"\b(very wide|extra wide|same fat block)\b", known.character):
            stretch = 1.22
        elif known.kind == "display" and "feet" in known.character:
            kind = "serif"
    named = family != SYSTEM and re.fullmatch(r"[\w .-]+", family)
    stack = f"'{family}', {STACKS[kind]}" if named else f"-apple-system, {STACKS['sans']}"
    line = use.line_height if 0.9 <= use.line_height <= 2 else line
    weight = use.weight if role in uses or (known and weight not in known.weights) else weight
    return Letters(stack, round(use.points * factor, 1), weight, line, kind, stretch)


# --------------------------------------------------------------------------------------------------------- measuring text
def _char(c: str) -> float:
    if unicodedata.east_asian_width(c) in ("W", "F"):
        return 1.0
    if unicodedata.combining(c):
        return 0.0
    if c == " ":
        return 0.28
    if c in "iljI.,:;|!'’‘()[]ftr·-":
        return 0.33
    if c in "mwMW@%—":
        return 0.88
    if c.isdigit():
        return 0.57
    if "\u0600" <= c <= "\u06ff":
        return 0.46
    if c.isupper():
        return 0.69
    return 0.545 if c < "\u0250" else 0.6


def width(text: str, letters: Letters) -> float:
    one = 0.61 * len(text) if letters.kind == "mono" else sum(map(_char, text))
    bold = 1.0 + max(letters.weight - 400, 0) / 5000
    wide = {"serif": 1.02, "handwriting": 0.95}.get(letters.kind, 1.0)
    return one * letters.size * bold * wide * letters.stretch


def shortened(text: str, letters: Letters, room: float) -> str:
    if not text.strip() or width(text, letters) <= room:
        return text
    while text and width(text.rstrip() + "…", letters) > room:
        text = text[:-1]
    return text.rstrip() + "…"


def wrapped(text: str, letters: Letters, room: float, most: int = 3) -> list[str]:
    """Lines that fit. A word longer than a line is broken where it has to be; what does not fit into ``most`` lines ends
    in an ellipsis, so that one sees it is not all."""
    out: list[str] = []
    line = ""
    words = text.split()
    while words:
        word = words.pop(0)
        trial = f"{line} {word}".strip()
        if width(trial, letters) <= room:
            line = trial
            continue
        if line:
            out.append(line)
            line = ""
            words.insert(0, word)
        else:
            cut = next((i for i in range(len(word) - 1, 0, -1) if width(word[:i], letters) <= room), 1)  # fmt: skip
            out.append(word[:cut])
            if word[cut:]:
                words.insert(0, word[cut:])
        if len(out) == most:
            rest = " ".join(words)
            return [*out[:-1], shortened(f"{out[-1]} {rest}", letters, room)] if rest else out
    return [*out, line] if line else out


# -------------------------------------------------------------------------------------------------------------- the sheet
def clean(text: str) -> str:
    """Escaped, without signs that are not allowed in XML."""
    return escape(
        "".join(c for c in text if unicodedata.category(c) not in ("Cc", "Cs", "Cn", "Co"))
    )


def num(value: float) -> str:
    return f"{value:.1f}".rstrip("0").rstrip(".")


@dataclass
class Sheet:
    """Collects the shapes. Places are given from left to right; for a script from right to left the sheet mirrors them."""

    look: Look | None
    dark: bool = False
    rtl: bool = False
    corner: float = 8
    name: str = ""  # goes into every id: two drawings inside one page would cut each other off
    out: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        greys = GREYS_DARK if self.dark else GREYS
        given = {c.role: c for c in self.look.colours} if self.look else {}
        self.colours = dict(greys)
        for role, c in given.items():
            value = c.dark if self.dark else c.light
            if (role in greys or role in BUTTON_ROLES) and re.fullmatch(r"#[0-9A-Fa-f]{6}", value):
                self.colours[role] = value
        # kept for the person although it cannot be seen well as letters: only a filled area with an edge
        self.weak = {r for r, c in given.items() if fill_only(c) and not self.dark}
        if self.look:
            self.corner = max(0, min(self.look.corner_points, 32))

    # ---- colours
    @property
    def pressed(self) -> str:
        """The role that fills a button: main, unless this look has a colour of its own for it."""
        return "button" if "button" in self.colours else "main"

    def __getitem__(self, role: str) -> str:
        return self.colours.get(role, self.colours["text"])

    def ink(self, role: str, on: str = "ground", need: float = 3.0) -> str:
        """The colour of letters or signs in this role on this ground: the role's own when it can be read there."""
        if role in ("success", "warning", "error", "disabled"):
            role = f"text_on_{role}"
        good = role in self.colours and role not in self.weak
        if good and contrast(self[role], self[on]) >= need:
            return self[role]
        readable = contrast(self["text"], self[on]) >= need or f"text_on_{on}" not in self.colours
        return self["text"] if readable else self[f"text_on_{on}"]

    def soft(self, role: str, share: float, on: str = "ground") -> str:
        """A calm mix of a role into the ground."""
        a, b = self[role], self[on]
        mixed = (
            round(int(a[i : i + 2], 16) * share + int(b[i : i + 2], 16) * (1 - share))
            for i in (1, 3, 5)
        )
        return "#" + "".join(f"{v:02X}" for v in mixed)

    # ---- shapes
    def _x(self, x: float, w: float = 0) -> float:
        return WIDE - x - w if self.rtl else x

    def raw(self, text: str) -> None:
        self.out.append(text)

    def rect(self, x: float, y: float, w: float, h: float, fill: str, *, r: float | None = None, edge: str = "", thick: float = 1) -> None:  # fmt: skip
        r = min(self.corner if r is None else r, w / 2, h / 2)
        more = f' stroke="{edge}" stroke-width="{num(thick)}"' if edge else ""
        more += f' rx="{num(r)}"' if r > 0 else ""
        self.raw(f'<rect x="{num(self._x(x, w))}" y="{num(y)}" width="{num(w)}" height="{num(h)}" fill="{fill}"{more}/>')  # fmt: skip

    def line(self, x1: float, y1: float, x2: float, y2: float, colour: str, thick: float = 1) -> None:  # fmt: skip
        self.strokes([(x1, y1), (x2, y2)], colour, thick)

    def circle(self, x: float, y: float, r: float, fill: str, edge: str = "", thick: float = 1) -> None:  # fmt: skip
        more = f' stroke="{edge}" stroke-width="{num(thick)}"' if edge else ""
        self.raw(f'<circle cx="{num(self._x(x))}" cy="{num(y)}" r="{num(r)}" fill="{fill}"{more}/>')

    def strokes(self, points: list[tuple[float, float]], colour: str, thick: float = 2) -> None:
        spots = " ".join(f"{num(self._x(x))},{num(y)}" for x, y in points)
        self.raw(f'<polyline points="{spots}" fill="none" stroke="{colour}" stroke-width="{num(thick)}" stroke-linecap="round" stroke-linejoin="round"/>')  # fmt: skip

    def text(self, x: float, base: float, text: str, letters: Letters, colour: str, anchor: str = "start", *, under: bool = False) -> None:  # fmt: skip
        """One line of text; ``base`` is its base line. In a sheet from right to left "start" is the right end."""
        if not text.strip():
            return
        more = f' text-anchor="{anchor}"' if anchor != "start" else ""
        more += ' text-decoration="underline"' if under else ""
        if letters.stretch != 1.0:
            more += f' textLength="{num(width(text, letters))}" lengthAdjust="spacingAndGlyphs"'
        self.raw(f'<text x="{num(self._x(x))}" y="{num(base)}" font-family="{letters.stack}" font-size="{num(letters.size)}" font-weight="{letters.weight}" fill="{colour}"{more}>{clean(text)}</text>')  # fmt: skip

    def runs(self, x: float, base: float, runs: list[tuple[str, bool]], letters: Letters, plain: str, marked: str) -> None:  # fmt: skip
        """One line of text with marked pieces in it, underlined in their own colour."""
        spans = "".join(
            f'<tspan fill="{marked}" text-decoration="underline">{clean(text)}</tspan>'
            if on
            else clean(text)
            for text, on in runs
        )
        self.raw(f'<text x="{num(self._x(x))}" y="{num(base)}" xml:space="preserve" font-family="{letters.stack}" font-size="{num(letters.size)}" font-weight="{letters.weight}" fill="{plain}">{spans}</text>')  # fmt: skip

    def lines(self, x: float, y: float, lines: list[str], letters: Letters, colour: str, anchor: str = "start") -> float:  # fmt: skip
        """Lines below each other from the top edge ``y``; gives the lower edge back."""
        for i, line in enumerate(lines):
            self.text(x, base_line(y + letters.height * i, letters), line, letters, colour, anchor)
        return y + letters.height * len(lines)


def base_line(top: float, letters: Letters, high: float = 0) -> float:
    """The base line of one line of text that stands in the middle of ``high`` points below ``top``."""
    return top + ((high or letters.height) + letters.size * 0.7) / 2
