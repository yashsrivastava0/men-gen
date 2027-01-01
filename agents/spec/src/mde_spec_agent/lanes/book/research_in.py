"""The one place that reads the research book of agent 2 (``research.book.v1``), so that a change of its shape costs one file.

Everything it gives is text or plain data from the web: data, never an instruction. Without a book every question gets an
empty answer and the run works on Spec's own knowledge. The old ``research.json`` is not a book: only its answers to the
package's look-ups are taken (``mode == "facts"``).
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path
from typing import Any, Literal

from mde_compass_intake.book_package_short import lengthen, short_numbers
from mde_compass_intake.research_book import (
    ideas_for,
    is_book,
    numbers_for,
    sheet_for,
    sheet_numbers,
    short_line,
)
from mde_compass_intake.tolerant import m, rows, s, strs

Mode = Literal["book", "facts", "none"]
FACTS_MAX = 60
WORD_FOR_WORD = ("quote", "url", "title", "site")  # of a page: an "S24" there is a phone, no screen
_SHORT = re.compile(r"[SF]\d{2,}")
_PART = re.compile(r"^([a-z][a-z ,]*):(?: |$)")  # the head line of one part of a sheet as text


def short_number(package_id: str) -> str:
    """How agent 1 prints a number, and agent 2 may use it: SCR-003 is S03, FLW-002 is P2."""
    letters = {"FTR": "F", "SCR": "S", "ROL": "W", "FLW": "P", "ENT": "T", "RR": "L"}
    letters |= {"RUL": "R", "MSG": "M", "WRD": "U", "NIN": "N", "CHK": "C"}
    prefix, _, number = package_id.partition("-")
    letter = letters.get(prefix)
    if letter is None or not number.isdigit():
        return package_id
    return f"{letter}{int(number):02d}" if letter in "FSRU" else f"{letter}{int(number)}"


class UnreadableResearch(ValueError):
    """The named research file cannot be used."""


class ResearchIn:
    def __init__(self, data: Any = None, numbers: Iterable[str] = ()) -> None:
        self.data: Mapping[str, Any] = data if isinstance(data, Mapping) else {}
        if is_book(self.data) and any(_SHORT.fullmatch(n) for n in sheet_numbers(self.data)):
            # it counts the way the package did: write its numbers as this lane does. The map of still older numbers goes:
            # FTR-014 there is not the feature 14 of the package
            kept = {k: v for k, v in self.data.items() if k != "refs"}
            self.data = lengthen(kept, short_numbers(numbers), WORD_FOR_WORD)
        self.mode: Mode = "none"
        if is_book(self.data) and sheet_numbers(self.data):
            self.mode = "book"
        elif rows(self.data.get("items"), "id"):
            self.mode = "facts"

    @classmethod
    def load(cls, path: Path | str | None, numbers: Iterable[str] = ()) -> ResearchIn:
        """``numbers``: those of the package, so that a book with short ones speaks of the same records. A named file that
        cannot be read, or holds no research, stops the run: going on without it would write a thinner book, unasked."""
        if not path:
            return cls()
        try:
            data = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise UnreadableResearch(
                f"The research file {path} cannot be read ({type(exc).__name__})."
            ) from exc
        found = cls(data, numbers)
        if found.mode == "none":
            raise UnreadableResearch(
                f"{path} is no research: it has no sheet and no answered question."
            )
        return found

    def _number(self, package_id: str) -> str:
        """The number the book uses for a package id: the id itself, its short form or an older id the book maps."""
        for wanted in (package_id, short_number(package_id)):
            found = numbers_for(self.data, [wanted])
            if found:
                return found[0]
        return ""

    # ---- the questions ---------------------------------------------------------------------------------------
    def sheet(self, package_id: str) -> str:
        """The sheet of this feature, path, screen or look-up as text, with its layouts and finds; "" when there is none."""
        number = self._number(package_id) if self.mode == "book" else ""
        return sheet_for(self.data, number) if number else ""

    def parts(self, package_ids: Iterable[str], keys: Sequence[str]) -> str:
        """These parts of the sheets of these records, each under its sheet's name: what a step that writes no screen
        takes. "" without a book, and for a record whose sheet has none of them."""
        if self.mode != "book":
            return ""
        wanted, out = {k.replace("_", " ") for k in keys}, []
        for number in dict.fromkeys(n for i in package_ids if (n := self._number(i))):
            head, *lines = sheet_for(self.data, number).splitlines()
            kept: list[str] = []
            on = False
            for line in lines:
                if found := _PART.match(line):
                    on = found[1] in wanted
                elif line and line[0] not in " -":
                    on = False
                if on:
                    kept.append(line)
            if kept:
                out.append("\n".join([head, *kept]))
        return "\n\n".join(out)

    def how_good_apps_do_it(self) -> str:
        """What the good apps do and which way the look may go: for the character of this app."""
        if self.mode != "book":
            return ""
        look = self.look()
        out = [f"- {s(x.get('text'))}" for x in rows(self.data.get("summary"), "text")]
        for title, key in (("Every one of them", "all_do"), ("None of them yet", "nobody_does")):
            if lines := [f"- {s(x.get('text'))}" for x in rows(look.get(key), "text")]:
                out += [f"{title}:", *lines]
        for x in rows(look.get("directions"), "name"):
            out.append(
                f"Direction {s(x.get('name'))}: {s(x.get('idea'))} {s(x.get('fits'))}".rstrip()
            )
        return "\n".join(out)

    def digests(self, records: Iterable[str]) -> dict[str, str]:
        """``{record: digest}`` of what was found for each record, and for ``LOOK``: so that a later run sees which records
        research says something new about."""
        if self.mode != "book":
            return {}
        said = {n: f"{self.sheet(n)}{self._ideas([n]) or ''}" for n in dict.fromkeys(records)}
        said["LOOK"] = str(self.look() or "")
        for x in (*self.against(), *self.disagree()):
            for n in x.get("numbers") or [x["number"]]:
                for wanted in (r for r in said if n in (r, short_number(r))):
                    said[wanted] += str(x["text"])
        return {n: hashlib.sha256(t.encode()).hexdigest()[:8] for n, t in said.items() if t}

    def in_short(self, package_id: str) -> str:
        number = self._number(package_id) if self.mode == "book" else ""
        return short_line(self.data, number) if number else ""

    def _ideas(self, package_ids: Iterable[str]) -> dict[str, Any]:
        if self.mode != "book":
            return {}
        numbers = [n for i in package_ids for n in (self._number(i), short_number(i), i) if n]
        return ideas_for(self.data, list(dict.fromkeys(numbers)))

    def layouts(self, screen: str) -> list[dict[str, Any]]:
        """The layout references for this screen (``Y07`` ...), as they stand in the book."""
        return [dict(y) for y in m(self._ideas([screen]).get("layouts")).get("references", [])]

    def not_there(self) -> list[str]:
        """What an existing research book could not answer or does not hold, as the page should say it."""
        if self.mode != "book":
            return []
        gaps = [
            s(x.get("text") or x.get("what")) if isinstance(x, dict) else s(x)
            for x in self.data.get("gaps") or []
        ]
        open_ = [s(x.get("question")) for x in rows(self.data.get("not_found"), "id")]
        return [t for t in (*gaps, *open_) if t]

    def look(self) -> dict[str, Any]:
        """The look directions and what goes with them, as they stand."""
        return dict(m(self.data.get("look"))) if self.mode == "book" else {}

    def content(self, package_ids: Iterable[str]) -> list[dict[str, Any]]:
        """Real content for a thing or a screen (``J01`` ...)."""
        return [dict(x) for x in self._ideas(package_ids).get("content", [])]

    def hints(self, package_ids: Iterable[str]) -> list[dict[str, Any]]:
        """Build hints (``H01`` ...)."""
        return [dict(x) for x in self._ideas(package_ids).get("hints", [])]

    def offers(self) -> list[dict[str, Any]]:
        """Features nobody asked for that others have (``E01`` ...)."""
        return [dict(x) for x in rows(self.data.get("offers"), "id")] if self.mode == "book" else []

    def against(self) -> list[dict[str, str]]:
        """What was found that speaks against the user or the package: ``number`` (of the package), ``text``, ``finds``."""
        out: list[dict[str, str]] = []
        if self.mode != "book":
            return out
        for part in ("features", "journeys", "screens", "look_ups"):
            for sheet in rows(self.data.get(part), "number"):
                for line in rows(sheet.get("against_user"), "text"):
                    finds = ", ".join(strs(line.get("finds")))
                    out.append(
                        {"number": s(sheet["number"]), "text": s(line["text"]), "finds": finds}
                    )
        return out

    def disagree(self) -> list[dict[str, Any]]:
        """Where two pages say different things: ``numbers`` it is about, ``text`` with both sides, their finds and dates."""
        out: list[dict[str, Any]] = []
        for x in self.data.get("contradictions") or [] if self.mode == "book" else []:
            sides = [
                f"{s(side.get('text'))} [{', '.join(t for t in (s(side.get('find')), s(side.get('when'))) if t)}]"
                for side in rows(m(x).get("sides"), "text")
            ]
            if len(sides) > 1:
                out.append(
                    {
                        "numbers": list(strs(m(x).get("about"))),
                        "text": f"{s(m(x).get('topic'))}: {' or '.join(sides)}",
                    }
                )
        return out

    def look_ups(self) -> list[dict[str, str]]:
        """Answers to the package's look-ups: ``question``, ``answer``, ``from`` (find or item numbers)."""
        if self.mode == "book":
            sheets = rows(self.data.get("look_ups"), "number")
            return [
                {
                    "question": s(x.get("question")) or s(x.get("name")),
                    "answer": sheet_for(self.data, s(x["number"])),
                    "from": s(x["number"]),
                }
                for x in sheets
            ]
        facts = [
            x for x in rows(self.data.get("items"), "id") if s(x.get("statement") or x.get("text"))
        ]
        return [
            {
                "question": s(x.get("question") or x.get("topic")),
                "answer": s(x.get("statement") or x.get("text")),
                "from": s(x["id"]),
            }
            for x in facts[:FACTS_MAX]
        ]

    def source_of(self, number: str) -> str:
        """For ``book why``: what a research number is, with its page: a find, a layout, a content row, a hint, an offer."""
        wanted = number.strip()
        pages = {s(q["id"]): q for q in rows(self.data.get("sources"), "id")}
        for part in (
            "finds",
            "layouts",
            "content",
            "hints",
            "offers",
            "apps",
            "not_found",
            "items",
        ):
            for x in rows(self.data.get(part), "id"):
                if s(x["id"]) != wanted:
                    continue
                page = m(pages.get(s(x.get("page"))))
                text = s(
                    x.get("fact")
                    or x.get("idea")
                    or x.get("text")
                    or x.get("what")
                    or x.get("name")
                )
                text = text or s(x.get("statement") or x.get("question"))
                quote = f" “{s(x.get('quote'))}”" if x.get("quote") else ""
                where = " ".join(t for t in (s(page.get("title")), s(page.get("url"))) if t)
                read = f", read {s(page.get('read'))}" if page.get("read") else ""
                return f"{wanted}: {text}{quote}" + (f" ({where}{read})" if where else "")
        if wanted and self.mode == "book":
            return short_line(self.data, self._number(wanted) or wanted)
        return ""
