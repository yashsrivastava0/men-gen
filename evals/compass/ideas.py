"""Ten invented ideas, from one line to a full document, small and medium (prompt 14, proof 1). They are test data: no
code, prompt or catalog of the product knows any of them. ``most`` is the most counted questions the design allows."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

Kind = Literal["line", "half_page", "document", "decide_all"]
LIMITS: dict[Kind, tuple[int, int]] = {
    "line": (5, 8),
    "half_page": (3, 5),
    "document": (0, 3),
    "decide_all": (0, 1),
}


@dataclass(frozen=True)
class Idea:
    id: str
    kind: Kind
    text: str
    refused: tuple[str, ...] = ()  # words that must never come back as a feature

    @property
    def most(self) -> int:
        return LIMITS[self.kind][1]


_HALF_PAGE_ALLOTMENT = """Our allotment club has 80 plots and a waiting list on paper. I want an app for the members.
They should see which jobs have to be done together (watering the common beds, repairing the fence), take a job and tick it
off. Everybody owes 12 hours of common work a year, and today the secretary counts them in a notebook. The waiting list
should be visible so that people stop phoning. Only members get in, the secretary approves them. It is for our club in Leeds,
in English, on phones. No chat please, we have a group for that. It is free for the members. I am not sure how to handle
members who never do their hours."""

_HALF_PAGE_CHOIR = """We are a choir of 45 people and need an app for rehearsals. Everyone says for each rehearsal whether
they come, so that the conductor sees on Tuesday morning which voices are missing. The notes are PDFs, each voice needs its
own. There should be short recordings to practise at home, slower if you want. The conductor plans which pieces are sung.
German, for phones and tablets. No fees in the app and no public page. Two people help the conductor to upload things."""

_DOCUMENT_REPAIR = """Requirements for the repair desk app of our bicycle workshop, version 3.

1. Purpose. Customers bring bicycles for repair to our one workshop in Porto. Today we write paper slips and lose about two a
week. The app replaces the slips. Success: no lost slip, and customers stop phoning to ask whether the bicycle is ready.
2. People. Customers (about 300 active), three mechanics, one manager. Customers sign in with their phone number and a code.
Mechanics and the manager get their access from the manager.
3. Features of the first version. Customers: book a drop-off day, describe the problem with up to 4 photos, see the state of
the repair, approve or refuse the quote, get a message when it is ready, see earlier repairs. Mechanics: list of repairs by
day, change the state, write the quote, note parts used, ask the customer a question. Manager: see all repairs, set the
number of drop-offs per day (now 12), close days for holidays, manage mechanics.
4. Rules. A quote is needed above 30 euro. A repair waits 5 days for the approval, then the customer gets a reminder, after
10 days the bicycle goes back unrepaired. States: booked, received, quote sent, approved, in work, ready, collected, refused.
Only the manager can change a price after the approval. A bicycle that is not collected within 30 days costs 2 euro a day.
5. Not wanted: online payment, a shop, ratings, home pickup. Later: a second workshop.
6. Languages Portuguese and English. Phones, iPhone and Android; mechanics use a tablet. Works without internet in the cellar:
mechanics can change a state and it is sent later.
7. Look: calm and tidy, our dark blue #12355B must be the main colour. The first screen of the customer shows the own bicycle
and its state, large. We like the parcel tracking of the post: one line with clear steps.
8. Messages: ready, quote waiting, reminder, question of the mechanic. Customers can switch off everything except ready."""

_DOCUMENT_SCHOOLBUS = """School bus app, requirements agreed by the parents' council on 3 June.

Who: parents of 220 children, 6 drivers, 2 people in the school office. One school in Dakar, 6 routes, about 70 stops.
Wanted in the first version. Parents: see where the bus is between 6:15 and 8:00 and between 16:00 and 18:00; get a message
when it is 10 minutes away; report that a child is not coming today; see who picked the child up; change the pickup person,
with the name and a photo, until 14:00 of the day. Drivers: today's list of stops and children in order, tick each child on
and off, report a delay with one touch, call the office. Office: plan routes and stops, assign drivers, see all buses, write
to all parents of a route, see the ticks of the last 30 days.
Rules: a child who was not ticked off at school raises an alarm in the office after 5 minutes. A child is handed over only to
a person on the list. The position of a bus is shown only to parents with a child on it, and never after the last stop. A
parent account needs a code from the office. Data of a child who leaves the school is deleted after 90 days.
Languages: French first, Wolof for the drivers' screens. Money: none, the school pays the buses.
Phones only, many old Android phones and slow internet. The driver's list must work without internet.
Not wanted: chat between parents, photos of children, showing the home address to other parents. Later: payment of the fee.
Look: friendly, large letters, yellow as on the buses. The parent's first screen is a map with the one bus.
Success: fewer than 5 calls a day to the office (today about 60)."""

IDEAS: tuple[Idea, ...] = (
    Idea("tools", "line", "An app where the neighbours in my street lend each other tools."),
    Idea(
        "bakery",
        "line",
        "I want an app for my bakery so people can order bread for the next morning.",
    ),
    Idea("meet", "line", "Create a dating app"),
    Idea("moving", "line", "Something that helps families organise moving to another city"),
    Idea(
        "plants",
        "line",
        "Ein App-Wunsch: Leute sollen ihre Zimmerpflanzen tauschen, but please in English",
    ),
    Idea("allotment", "half_page", _HALF_PAGE_ALLOTMENT, refused=("chat",)),
    Idea("choir", "half_page", _HALF_PAGE_CHOIR, refused=("public page", "fees")),
    Idea(
        "repair", "document", _DOCUMENT_REPAIR, refused=("online payment", "ratings", "home pickup")
    ),
    Idea(
        "schoolbus", "document", _DOCUMENT_SCHOOLBUS, refused=("photos of children", "home address")
    ),
    Idea(
        "decide",
        "decide_all",
        "An app for lost and found things at a railway station. You decide everything.",
    ),
)
