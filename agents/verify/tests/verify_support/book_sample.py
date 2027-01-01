"""A small build book with nothing wrong in it: three screens of a room-booking app, for Verify's tests."""

from __future__ import annotations

from mde_spec_core.book import Book, PackageLine
from mde_spec_core.book.base import Line
from mde_spec_core.book.looks import Character
from mde_spec_core.book.screens import (
    Action,
    Input,
    Layout,
    Moment,
    Motion,
    Part,
    Placed,
    ScreenBrief,
    ScreenLooks,
    ScreenWorks,
    Zone,
)
from mde_spec_core.book.works import Operation, Person, Rule

MAIN = "#1D4ED8"
GROUND = "#F4F8FC"
PALETTE = f"Blue and white: ground {GROUND}, card #FFFFFF, text #14263A, main {MAIN}, text_on_main #FFFFFF"


def _said(line_id: str, kind: str, text: str) -> PackageLine:
    record = line_id.partition(".")[0]
    return PackageLine(id=line_id, record=record, kind=kind, text=text, mark="said")


def _lines() -> list[PackageLine]:
    return [
        _said("APP.devices.1", "devices", "Phones, Android and iPhone, held upright."),
        _said("APP.money.1", "money", "Free. There is no price anywhere."),
        _said("LOOK.style", "style", "Paper list (wish)"),
        _said("LOOK.colours", "colours", "Your colours: blue and white (wish)"),
        _said("LOOK.palette", "palette", PALETTE),
        _said("LOOK.must_not_look_like.1", "must_not_look_like", "It must not look like a bank."),
    ]


def _layout(screen: str, *, picture: bool = False) -> ScreenLooks:
    parts = [
        Placed(
            component="row card",
            place="one per room",
            drawn_as="rows",
            content="Room 1, free today",
        )
    ]
    if picture:
        parts.append(
            Placed(component="photo", place="top", drawn_as="picture", content="the laundry room")
        )
    return ScreenLooks(
        id=screen,
        layouts=[
            Layout(
                id=f"{screen}.layout.A",
                name="List",
                idea="the rooms as a calm list",
                recommended=True,
                bar="the screen's name, centred",
                zones=[
                    Zone(
                        name="top",
                        from_percent=0,
                        to_percent=10,
                        stays=True,
                        parts=[Placed(component="title bar", place="top", content="Rooms")],
                    ),
                    Zone(name="list", from_percent=10, to_percent=100, parts=parts),
                ],
                moves=[
                    Motion(
                        what="rows slide in",
                        why="they arrive",
                        without_motion="they are just there",
                    )
                ],
                remembered_for="the free room stands out in green",
            )
        ],
    )


def _works(screen: str, job: str, *, search: bool = False) -> ScreenWorks:
    return ScreenWorks(
        id=screen,
        job=job,
        first_question="Which room is free?",
        parts=[
            Part(
                id=f"{screen}.rooms",
                what="the rooms with their state",
                says="{name}, {state}",
                sources=["listRooms.name"],
            )
        ],
        inputs=[Input(id=f"{screen}.search", label="Search", what="search rooms by name")]
        if search
        else [],
        actions=[
            Action(
                id=f"{screen}.open",
                label="Book",
                does="books the room",
                operation="bookRoom",
                says="Booked",
            )
        ],
        moments=[
            Moment(
                id=f"{screen}.m.empty",
                moment="no rooms",
                happens="says so and offers to reload",
                says="No rooms yet",
                can_do="Reload",
                question="empty",
            )
        ],
    )


def sample() -> Book:
    names = {"SCR-001": "Home", "SCR-002": "Free rooms", "SCR-003": "One booking"}
    briefs = [
        ScreenBrief(id=s, name=n, main=s != "SCR-003", people=["ROL-001"]) for s, n in names.items()
    ]
    book = Book(
        lines=_lines(),
        app=[
            Line(id="L.APP.devices.1", text="Phones, Android and iPhone, held upright."),
            Line(id="L.APP.money.1", text="Free. There is no price anywhere."),
        ],
        people=[Person(id="ROL-001", name="Resident", first_screen="SCR-001")],
        rules=[
            Rule(
                id="RUL-001",
                text="A resident holds at most two bookings at a time.",
                screens=["SCR-002", "SCR-003"],
                operations=["bookRoom"],
            )
        ],
        operations=[
            Operation(
                id="OP-01",
                name="bookRoom",
                method="POST",
                path="/bookings",
                does="books a room for a resident; refused at two bookings",
            )
        ],
        everywhere=[Line(id="EVW.loading", text="While something loads, grey rows stand there.")],
        briefs=briefs,
        works=[
            _works("SCR-001", "see what is next", search=True),
            _works("SCR-002", "find a free room", search=True),
            _works("SCR-003", "look at one booking"),
        ],
        screen_looks=[
            _layout("SCR-001", picture=True),
            _layout("SCR-002", picture=True),
            _layout("SCR-003"),
        ],
        character=Character(
            must_hold=[
                f"Blue is the main colour. (main {MAIN})",
                f"The pale ground stands behind all screens. (ground {GROUND})",
            ],
            must_not=["It must not look like a bank."],
        ),
    )
    book.work("SCR-001").handover.append(
        Line(id="SCR-001.v.1", text="Added suggestion, first screen: show the next booking on top.")
    )
    return book
