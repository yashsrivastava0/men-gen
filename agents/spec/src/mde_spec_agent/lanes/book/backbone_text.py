"""Small tools of the backbone: read the numbered lines a call was given, and write names the way code writes them."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

_HEAD = re.compile(r"^(?P<id>[A-Z][\w.-]*) \[(?P<mark>[a-z]+)\] (?P<rest>.*)$")
_WHY = re.compile(r" \(guessed because .*\)$")
_WORDS = re.compile(r" \((WRD-\d+(?:, WRD-\d+)*)\)$")
_TO = re.compile(r" -> ((?:SCR-\d+)(?: or SCR-\d+)*)$")
SMALL_WORDS = frozenset(["a", "an", "the", "of", "in", "on", "at", "for", "to", "by", "and", "or", "with", "from", "is", "are", "it", "its", "their", "his", "her", "one"])  # fmt: skip


# ------------------------------------------------------------------------------------------------------- lines, read back
@dataclass(frozen=True)
class Given:
    """One numbered line as ``blocks.line_text`` writes it. ``case`` is the button or the moment, when there is one."""

    id: str
    mark: str
    text: str
    case: str = ""
    to: tuple[str, ...] = ()
    words: tuple[str, ...] = ()

    @property
    def record(self) -> str:
        return self.id.partition(".")[0]

    @property
    def kind(self) -> str:
        bits = self.id.split(".")
        return bits[1] if len(bits) > 1 else ""

    @property
    def whole(self) -> str:
        return f"{self.case}: {self.text}" if self.case else self.text


WITH_CASE = ("action", "special", "state", "what_if")


def given_lines(text: str) -> list[Given]:
    """The numbered lines inside a block of text, in order. A line without a number belongs to the one before it."""
    out: list[Given] = []
    for raw in _joined(text):
        m = _HEAD.match(raw)
        if m is None:
            continue
        rest = _WHY.sub("", m["rest"])
        words = to = ()
        if w := _WORDS.search(rest):
            words, rest = tuple(w[1].split(", ")), rest[: w.start()]
        if t := _TO.search(rest):
            to, rest = tuple(t[1].split(" or ")), rest[: t.start()]
        case = ""
        if m["id"].split(".")[1:2] and m["id"].split(".")[1] in WITH_CASE and ": " in rest:
            case, _, rest = rest.partition(": ")
        out.append(Given(m["id"], m["mark"], rest.strip(), case.strip(), to, words))
    return out


def _joined(text: str) -> list[str]:
    out: list[str] = []
    for line in text.splitlines():
        # a title with a number and a mark is a line like the others: "== ENT-001 [said] Shelf"
        raw = line.removeprefix("== ") if _HEAD.match(line.removeprefix("== ")) else line
        if _HEAD.match(raw) or not out or not raw.strip() or raw.startswith("=="):
            out.append(raw)
        elif _HEAD.match(out[-1]) and not raw.endswith(":"):
            out[-1] += " " + raw.strip()
        else:
            out.append(raw)
    return out


def ids_in(text: str, *prefixes: str) -> list[str]:
    """Every number of these kinds in a text, once each, in order: ``ids_in(text, "ENT", "SCR")``."""
    found = re.findall(rf"(?<![\w-])(?:{'|'.join(prefixes)})-\d+(?![\w-])", text)
    return list(dict.fromkeys(found))


def figures(text: str) -> list[str]:
    """The numbers a sentence holds: ``["2", "4.80", "18"]``. Numbers of records (SCR-003) are none."""
    bare = re.sub(r"\b[A-Z]+-\d+(?:\.\w+)*", " ", text)
    return re.findall(r"\d+(?:[.,:]\d+)*", bare)


# ----------------------------------------------------------------------------------------------------------------- names
def words_of(text: str) -> list[str]:
    """``Order for {day}``, ``orderLine``, ``order_line`` as plain words in lower case, ASCII only."""
    flat = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    flat = re.sub(r"['’]s\b", "", flat).replace("'", "")
    flat = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", flat)
    return [w.lower() for w in re.findall(r"[A-Za-z0-9]+", flat)]


def _short(text: str, most: int) -> list[str]:
    """A name that is written as one already stays whole; a sentence gives its first words of weight."""
    words = words_of(text)
    if " " in text.strip():
        words = [w for w in words if w not in SMALL_WORDS] or words
        words = words[:most]
    if words and words[0][0].isdigit():
        words = ["n", *words]
    return words


def snake(text: str, most: int = 4) -> str:
    return "_".join(_short(text, most))


def kebab(text: str, most: int = 4) -> str:
    return "-".join(_short(text, most))


def camel(text: str, most: int = 4) -> str:
    words = _short(text, most)
    return "".join([*words[:1], *(w.capitalize() for w in words[1:])])


def pascal(text: str, most: int = 4) -> str:
    return "".join(w.capitalize() for w in _short(text, most))


def alike(name: str) -> str:
    """Two spellings of one name give the same: ``listItem``, ``list_items``, ``ListItems``."""
    words = words_of(name)
    if words and len(words[-1]) > 3:
        words[-1] = re.sub(r"(?<=[^s])s$", "", words[-1])
    return "".join(words)


def unique(name: str, taken: Iterable[str], more: Sequence[str] = ()) -> str:
    """``name``, or the name with one of ``more`` behind it, or with a number, so that it is not in ``taken``."""
    used = set(taken)
    if name not in used:
        return name
    for extra in more:
        if extra and f"{name}{extra}" not in used:
            return f"{name}{extra}"
    n = next(i for i in range(2, len(used) + 3) if f"{name}{i}" not in used)
    return f"{name}{n}"


_PARAM = re.compile(r"[:{]([A-Za-z_]\w*)\}?")


def route_path(path: str) -> str:
    """``/Items/{item_id}`` as the app's router writes it: ``/items/:item_id``."""
    return _path(path, ":", "") or "/"


def server_path(path: str) -> str:
    """The same address as the server call writes it: ``/items/{item_id}``."""
    return _path(path, "{", "}") or "/"


def _path(path: str, before: str, after: str) -> str:
    out: list[str] = []
    for part in path.strip().split("?")[0].split("/"):
        if m := _PARAM.fullmatch(part.strip()):
            out.append(f"{before}{snake(m[1])}{after}")
        elif part.strip():
            out.append(kebab(part, 6))
    return "/" + "/".join(p for p in out if p)


def params_in(path: str) -> list[str]:
    return [snake(p) for p in _PARAM.findall(path)]
