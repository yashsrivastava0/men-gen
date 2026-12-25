"""The book: every record in one document, ``records.json``. Everything else of the folder is printed from it by code.

``Book`` holds nothing that changes from run to run (no run id, no time), so the same records give the same bytes.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, Field

from .base import Flag, Line, NotNeeded, PackageLine, Rec, Refused
from .looks import Character, Component, Look, LookIdea, PatternOption
from .screens import ScreenBrief, ScreenLooks, ScreenWorks
from .works import (
    Decision,
    Message,
    Name,
    NameRequest,
    Offer,
    OpenPoint,
    Operation,
    PathSheet,
    Person,
    PhonePart,
    PretendRecipe,
    PretendRow,
    Route,
    Rule,
    SharedState,
    Thing,
    Word,
)

BOOK_SCHEMA = "spec.book.v1"
RECORDS_FILE = "records.json"


class BookMeta(Rec):
    name: str = ""
    language: str = (
        "en"  # the first language of the app: the language of the texts the writers draft
    )
    languages: list[str] = Field(default_factory=lambda: ["en"])
    size: str = ""  # small, medium, large
    research: Literal["book", "facts", "none"] = "none"
    only: list[str] = Field(default_factory=list)  # a partial book: SCR ids; [] = every screen
    label: str = ""  # "MOCK", "STAND-IN"; "" for a live run
    research_sheets: dict[str, str] = Field(
        default_factory=dict
    )  # what was found for a record, as a digest
    chosen_look: int = 0  # 0 until the second yes
    look_chosen_by: str = ""  # "user", or "recommended" for the headless helper


class UserPage(Rec):
    """What the page of the second yes says in plain words. Offers and points stand in their own records."""

    in_short: str = ""
    will_be_built: list[str] = Field(default_factory=list)
    differs: list[str] = Field(
        default_factory=list
    )  # from the package, with the DEC id at the start
    looks: list[str] = Field(default_factory=list)  # one sentence per look
    research_note: str = ""


class ResearchSheet(Rec):
    """A sheet of the research book that our layouts refer to, unchanged."""

    number: str
    text: str


class Book(Rec):
    schema_: str = Field(default=BOOK_SCHEMA, alias="schema")
    meta: BookMeta = Field(default_factory=BookMeta)
    # the package as plain data
    lines: list[PackageLine] = Field(default_factory=list)
    not_needed: list[NotNeeded] = Field(default_factory=list)
    refused: list[Refused] = Field(default_factory=list)
    # the fixed half
    app: list[Line] = Field(default_factory=list)  # ids APP.1 ...; topics of the package
    people: list[Person] = Field(default_factory=list)
    decisions: list[Decision] = Field(default_factory=list)
    open_points: list[OpenPoint] = Field(default_factory=list)
    offers: list[Offer] = Field(default_factory=list)
    names: list[Name] = Field(default_factory=list)
    name_requests: list[NameRequest] = Field(default_factory=list)
    things: list[Thing] = Field(default_factory=list)
    routes: list[Route] = Field(default_factory=list)
    shared: list[SharedState] = Field(default_factory=list)
    operations: list[Operation] = Field(default_factory=list)
    rules: list[Rule] = Field(default_factory=list)
    everywhere: list[Line] = Field(
        default_factory=list
    )  # behaviour everywhere, ids EVW.loading ...
    phone: list[PhonePart] = Field(default_factory=list)
    messages: list[Message] = Field(default_factory=list)
    paths: list[PathSheet] = Field(default_factory=list)
    briefs: list[ScreenBrief] = Field(default_factory=list)
    works: list[ScreenWorks] = Field(default_factory=list)
    pretend: list[PretendRow] = Field(default_factory=list)
    recipes: list[PretendRecipe] = Field(default_factory=list)
    # the free half
    character: Character = Field(default_factory=Character)
    ideas: list[LookIdea] = Field(default_factory=list)
    looks: list[Look] = Field(default_factory=list)
    patterns: list[PatternOption] = Field(default_factory=list)
    components: list[Component] = Field(default_factory=list)
    screen_looks: list[ScreenLooks] = Field(default_factory=list)
    research: list[ResearchSheet] = Field(default_factory=list)
    # both
    words: list[Word] = Field(default_factory=list)
    page: UserPage = Field(default_factory=UserPage)
    flags: list[Flag] = Field(default_factory=list)

    model_config = {"extra": "forbid", "populate_by_name": True}

    # ---- reading ---------------------------------------------------------------------------------------------
    def brief(self, screen: str) -> ScreenBrief:
        return _one(self.briefs, screen)

    def work(self, screen: str) -> ScreenWorks:
        return _one(self.works, screen)

    def looks_of(self, screen: str) -> ScreenLooks:
        return _one(self.screen_looks, screen)

    def route(self, screen: str) -> Route:
        return _one(self.routes, screen)

    def in_scope(self, screen: str) -> bool:
        """Is this screen written in this book? A partial book (``meta.only``) says so honestly."""
        return not self.meta.only or screen in self.meta.only

    def line(self, line_id: str) -> PackageLine:
        return _one(self.lines, line_id)

    def operation(self, name: str) -> Operation | None:
        return next((o for o in self.operations if o.name == name), None)

    def thing(self, name_or_id: str) -> Thing | None:
        return next((t for t in self.things if name_or_id in (t.id, t.name)), None)

    def ids(self) -> dict[str, BaseModel]:
        """Every record with a number, nested ones included."""
        return dict(walk(self))


def _one(items: Any, wanted: str) -> Any:
    for x in items:
        if x.id == wanted:
            return x
    raise KeyError(wanted)


def put(items: list[Any], record: Any, *, key: str = "id") -> None:
    """Replace the record of the same number, or append it; the list stays sorted by number."""
    wanted = getattr(record, key)
    items[:] = sorted(
        [x for x in items if getattr(x, key) != wanted] + [record], key=lambda x: getattr(x, key)
    )


def walk(rec: BaseModel) -> Iterator[tuple[str, BaseModel]]:
    """``(number, record)`` for every record that has one, in the order of the document."""
    number = getattr(rec, "id", None)
    if isinstance(number, str) and number:
        yield number, rec
    elif isinstance(rec, Look):
        yield f"LOOK-{rec.number}", rec
    for name in type(rec).model_fields:
        value = getattr(rec, name)
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, BaseModel):
                yield from walk(item)


# ------------------------------------------------------------------------------------------------------ in and out
def dumps(book: Book) -> str:
    """The same records, the same bytes."""
    data = book.model_dump(mode="json", by_alias=True)
    return json.dumps(data, ensure_ascii=False, indent=1, sort_keys=False) + "\n"


def loads(text: str) -> Book:
    return Book.model_validate_json(text)


def load(path: Path) -> Book:
    return loads(path.read_text(encoding="utf-8"))
