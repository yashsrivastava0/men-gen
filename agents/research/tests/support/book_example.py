"""One complete, small example: the state of a run and the book it becomes, over the made-up package and the made-up web.

It is written by hand and shows what every record is for and how exact it must be. ``fixtures/book/example-book.json`` is
its print (``tests/book/test_shapes.py`` keeps them equal). ``example_run`` puts the pages the example quotes into the
pool of a run folder under the page numbers used here, so a test can start at any step.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain import book as b
from mde_research_agent.domain import book_run as r
from support.book_run import open_run
from support.book_world import AS_OF, REVIEWS_URL, BookWorld

L = b.Line


def found(text: str, *finds: str) -> b.Line:
    return L(text=text, mark="found", finds=list(finds))


def usual(text: str) -> b.Line:
    return L(text=text, mark="usual")


def advice(text: str, *finds: str) -> b.Line:
    return L(text=text, mark="advice", finds=list(finds))


PAGES: tuple[tuple[str, str, str], ...] = (  # address, kind, app: Q01, Q02 ... in this order
    ("https://help.shedshare.example/", "help", "X01"),
    ("https://help.shedshare.example/borrow-a-tool", "help", "X01"),
    ("https://help.shedshare.example/bring-back", "help", "X01"),
    ("https://help.shedshare.example/late", "help", "X01"),
    ("https://help.shedshare.example/shelf", "help", "X01"),
    ("https://help.borrowbee.example/", "help", "X02"),
    ("https://help.borrowbee.example/loans", "help", "X02"),
    ("https://help.borrowbee.example/empty", "help", "X02"),
    ("https://blog.borrowbee.example/2023/loans", "maker", "X02"),
    ("https://help.shelfmark.example/renew", "help", "X03"),
    ("https://design.example/borrowbee-shelf", "design", "X02"),
    ("https://community.example/t/tool-library", "experience", ""),
    ("https://tools.example/most-borrowed", "list", ""),
    ("https://docs.expo.dev/versions/latest/sdk/camera/", "docs", ""),
    (REVIEWS_URL.format(country="us", app_id="9001"), "reviews", "X01"),
    (REVIEWS_URL.format(country="us", app_id="9002"), "reviews", "X02"),
)


def _k(
    n: int,
    page: int,
    fact: str,
    quote: str,
    kind: str,
    orders: str,
    *,
    question: str = "",
    against: str = "",
    note: str = "",
) -> b.Find:
    app = PAGES[page - 1][2]
    return b.Find(
        id=f"K{n:02d}",
        page=f"Q{page:02d}",
        fact=fact,
        quote=quote,
        kind=kind,  # type: ignore[arg-type]
        app=app,
        app_name={"X01": "Shedshare", "X02": "Borrowbee", "X03": "Shelfmark"}.get(app, ""),
        orders=orders.split(),
        question=question,
        language="en",
        against=against.split(),
        note=note,
    )


FINDS = [
    _k(1, 2, "In Shedshare one taps a tool, chooses the day of return and then taps Borrow; the tile turns grey and shows one's name.",
       "Tap a tool, choose the day you bring it back, then tap Borrow. The tile turns grey and shows your name.", "how", "F02 P01 S02"),
    _k(2, 2, "Shedshare lets a person have up to 4 tools at the same time and then says: Bring one back first.",
       'You can borrow up to 4 tools at the same time. If you already have 4, the button says "Bring one back first".', "rule", "F02 S02 L01"),
    _k(3, 2, "When somebody else was faster, Shedshare turns the button into Join the queue and keeps the tool 24 hours for the next one.",
       "If someone else was faster, the button changes to Join the queue. You get a message when it is your turn, and the tool is kept for you for 24 hours.", "wrong", "F02 P01 S02"),
    _k(4, 3, "In Shedshare one brings a tool back by scanning the code on the hook or by tapping Returned; the app then asks whether everything is fine.",
       "Scan the code on the hook or tap Returned. We ask whether everything is fine; tap Something is broken to tell the keeper.", "how", "F03 S03"),
    _k(5, 3, "Shedshare reminds one day before the due day and again on the morning of the day.",
       "A reminder comes one day before the tool is due and once more on the morning of the day.", "how", "F04 P02 S04"),
    _k(6, 4, "Shedshare stops new loans when a tool is 3 days late; whoever waits may send a friendly nudge once a day.",
       "If a tool is 3 days late we pause new loans until it is back. Whoever waits for it can send a friendly nudge, once a day.", "rule", "F03 P02 S03"),
    _k(7, 5, "Shedshare opens on the shelf: a search field on top, under it the switch Only what is here, then tiles with photo, name and Here or a first name.",
       "At the top is a search field, under it the switch Only what is here. Each tile shows a photo, the name of the tool and either Here or the first name of the person who has it.", "design", "F01 S01"),
    _k(8, 5, "Without a connection Shedshare shows the last state with the time and makes Borrow grey.",
       "Without a connection the shelf shows the last state with the time, and Borrow is grey.", "state", "F01 S01 S02"),
    _k(9, 5, "When a search finds nothing, Shedshare says No such tool on the shelf and offers Clear search.",
       'When nothing fits your search you see "No such tool on the shelf" and the button Clear search.', "state", "F01 S01"),
    _k(10, 7, "A loan in Borrowbee lasts 7 days.", "| A loan lasts | 7 days |", "figure", "F02 L01", question="q002"),
    _k(11, 7, "In Borrowbee one can have 3 items at a time.", "| Items at a time | 3 |", "figure", "F02 L01", question="q002"),
    _k(12, 7, "In Borrowbee a loan can be extended once by 7 days when nobody waits.",
       "A loan can be extended once by 7 days, as long as nobody waits for the item.", "rule", "F03 S03"),
    _k(13, 8, "When a hook is empty although the app says here, one taps Not here in Borrowbee; after 2 days the item counts as missing.",
       "When the hook is empty although the app says here, tap Not here. We ask the last borrower and mark the item as missing after 2 days.", "wrong", "F01 P01 S02"),
    _k(14, 9, "In 2023 Borrowbee announced loans of 14 days.", "From today a loan lasts 14 days for every member of Borrowbee.", "figure", "L01", note="older than K10"),
    _k(15, 10, "Shelfmark puts the next due item first, marks late ones in red with the word Late and has one button Renew all.",
       "The next due item stands first, items that are late are marked in red with the word Late. Tap Renew all to extend everything at once.", "design", "F03 S03"),
    _k(16, 10, "Shelfmark reminds 3 days before the due date.", "We remind you 3 days before the due date.", "figure", "F04"),
    _k(17, 11, "Borrowbee made the shelf its first screen because people open the app to look, and made the photo twice as large.",
       "People opened Borrowbee to look, not to manage. We moved the shelf to the first screen and made the photo twice as large.", "design", "S01 look"),
    _k(18, 11, "In Borrowbee's test dark green #1F6F4A on cream did better than white, because photos of metal tools looked warmer.",
       "Dark green #1F6F4A on a cream ground tested better than white, because photos of metal tools looked warmer.", "design", "look"),
    _k(19, 12, "A tool library with 240 members says most lend for 7 days and some for 14.", "Most lend for 7 days, some for 14.", "figure", "L01 F02", question="q002"),
    _k(20, 12, "In a tool library a photo of the empty hook helped most, because people see at once that something is missing.",
       "What helped most was a photo of the empty hook: people see at once that something is missing.", "design", "S01 content"),
    _k(21, 13, "The tools people borrow most are cordless drill, hammer drill, orbital sander and jigsaw.",
       "Cordless drill, hammer drill, orbital sander, jigsaw, spirit level, tile cutter, hedge trimmer, pressure washer, wheelbarrow, sack truck.", "content", "content S01"),
    _k(22, 13, "A long name on a label is Telescopic aluminium combination ladder, 3.80 metres.",
       "The longest name on our labels is Telescopic aluminium combination ladder, 3.80 metres.", "content", "content S01"),
    _k(23, 14, "expo-camera can scan QR codes and is included in Expo Go.", "It can scan barcodes and QR codes. It is included in Expo Go.", "build", "hints F03"),
    _k(24, 15, "A user praises that Shedshare shows who has the big drill before one walks to the shed.",
       "I can see who has the big drill before I walk to the shed.", "praise", "F01"),
    _k(25, 15, "A user complains that the reminder of Shedshare comes on the same day, when it is too late.",
       "The reminder comes on the same day, then it is already too late.", "praise", "F04"),
    _k(26, 16, "A user complains that Borrowbee said there although the hook was empty.", "It said there but the hook was empty.", "praise", "F01"),
]  # fmt: skip


def _part(what: str, **k: Any) -> b.Part:
    return b.Part(what=what, **k)


Y01 = b.LayoutRef(
    id="Y01", app="X01", app_name="Shedshare", screen="One tool", mark="seen", read=AS_OF, page="Q02", helps=["S02"],
    idea="One tool on the whole screen: the photo above, one decision below it.",
    zones=[
        b.Zone(name="Header", top=0, bottom=9, behaves="fixed", parts=[
            _part("arrow back", place="left", width=11, shape="line icon", colour="text", tap="back to the shelf"),
            _part("name of the tool", place="centre", width=70, content="Cordless drill", text_style="17 points, semibold", colour="text"),
        ]),
        b.Zone(name="Photo", top=9, bottom=52, parts=[
            _part("photo of the tool", place="full width", width=100, height=43, shape="square corners", content="the drill on its hook"),
            _part("state label", place="bottom left of the photo", width=24, height=4, shape="pill, filled", content="Here", text_style="13 points, bold", colour="white on green", states="grey with a first name when it is out"),
        ]),
        b.Zone(name="Day of return", top=52, bottom=82, parts=[
            _part("heading", place="left", width=90, content="When do you bring it back?", text_style="20 points, bold"),
            _part("row of seven days", place="full width, one line", width=92, height=9, shape="softly rounded squares, outlined", content="Mon 1, Tue 2 ...", text_style="15 points", colour="outline quiet, chosen day filled green", tap="chooses the day; the button below names it", states="one is chosen; days after the longest loan are grey"),
        ]),
        b.Zone(name="Button", top=86, bottom=96, behaves="floats", above="the page", parts=[
            _part("main button", place="centre", width=92, height=7, shape="softly rounded, filled", content="Borrow until Sunday", text_style="17 points, semibold", colour="white on green", tap="borrows the tool; the tile on the shelf turns grey and shows the name", states="grey without a connection; Join the queue when somebody was faster"),
        ]),
    ],
    after=["Tap on a day: the button changes its words to that day.", "Tap on the button: a tick for a moment, then back to the shelf."],
    colours=[b.ColourUse(role="ground", colour="white"), b.ColourUse(role="main action", colour="dark green"), b.ColourUse(role="quiet text", colour="grey")],
    letters="One size step only: headline 20, text 15 to 17; bold only for what can be decided.",
    density="Wide: about four things on one screen.",
    states=["Here", "chosen day"],
    good=["The button repeats the chosen day, so nobody is wrong about it."],
    not_to_take=["The name of the tool is cut at the end in the header."],
)  # fmt: skip
Y02 = b.LayoutRef(
    id="Y02", app="X01", app_name="Shedshare", screen="Shelf", mark="seen", read=AS_OF, page="Q05", helps=["S01"],
    idea="A wall of photos in two columns, searched from the top.",
    zones=[
        b.Zone(name="Search", top=6, bottom=13, behaves="fixed", parts=[_part("search field", place="full width", width=92, height=5, shape="pill, filled", content="Search the shed", text_style="16 points", colour="quiet text on light grey", tap="opens the keyboard; the tiles are filtered with every letter")]),
        b.Zone(name="Switch", top=13, bottom=19, behaves="fixed", parts=[_part("switch with words", place="left", width=60, content="Only what is here", text_style="15 points", tap="hides the tiles that are out", states="on: green")]),
        b.Zone(name="Tiles", top=19, bottom=91, parts=[_part("tile", place="two columns", width=45, height=26, shape="softly rounded, filled", content="photo above, name below, then Here or a first name", text_style="name 15 points semibold, state 13 points", colour="card white; a tile that is out is grey", tap="opens the tool", states="here, out")]),
        b.Zone(name="Bottom bar", top=91, bottom=100, behaves="fixed", parts=[_part("two places", place="spread evenly", width=50, content="Shelf, My tools", text_style="11 points", colour="chosen one green", states="a number on My tools when something is due")]),
    ],
    after=["Tap on a tile: the tool opens from the right."],
    colours=[b.ColourUse(role="ground", colour="light grey"), b.ColourUse(role="card", colour="white"), b.ColourUse(role="main action", colour="dark green")],
    letters="Names semibold, states small and quiet.", density="Six tiles on one screen.", states=["here", "out"],
    good=["What is out stays in its place, so the eye finds it again."],
)  # fmt: skip
Y03 = b.LayoutRef(
    id="Y03", app="X03", app_name="Shelfmark", screen="My loans", mark="seen", read=AS_OF, page="Q10", helps=["S03"],
    idea="A list ordered by what must go back next.",
    zones=[
        b.Zone(name="Header", top=0, bottom=12, behaves="fixed", parts=[_part("title", place="left", width=60, content="My loans", text_style="28 points, bold"), _part("button Renew all", place="right", width=28, height=4, shape="pill, outlined", text_style="15 points", tap="extends every loan at once")]),
        b.Zone(name="Loans", top=12, bottom=90, parts=[_part("row", place="full width", width=100, height=13, shape="flat, a thin line between rows", content="cover left, title, due day right", text_style="title 17 points, day 15 points", colour="late rows: the word Late in red", tap="opens the loan", states="due, late")]),
    ],
    after=["Tap on Renew all: every day changes in place and a line says how many were extended."],
    colours=[b.ColourUse(role="ground", colour="white"), b.ColourUse(role="warning", colour="red")],
    letters="Title twice as large as the rows.", density="Six rows on one screen.", states=["due", "late"],
)  # fmt: skip
Y04 = b.LayoutRef(
    id="Y04", app="X02", app_name="Borrowbee", screen="Shelf", mark="described", read=AS_OF, page="Q11", finds=["K17", "K18"], helps=["S01"],
    idea="The first screen is the shelf; the photo is the largest thing on each entry.",
    zones=[b.Zone(name="Shelf", top=0, bottom=100, parts=[_part("large photo", content="the thing itself, twice as large as before"), _part("name", place="under the photo"), _part("small label", place="under the name", content="the day it comes back", colour="dark green on cream")])],
    colours=[b.ColourUse(role="ground", colour="cream"), b.ColourUse(role="main action", colour="#1F6F4A")],
)  # fmt: skip

QUESTIONS = [
    r.Question(id="q001", orders=["S01", "F01"], view="designer", text="How do lending apps show on one tile that a tool is out and who has it?",
               searches=[r.PlannedSearch(query="lending app shelf tiles here or name of borrower help", family="help")], must=True),
    r.Question(id="q002", orders=["L01", "F02"], view="other_side", text="For how many days do tool libraries lend, and how many tools at a time?",
               searches=[r.PlannedSearch(query="tool library loan period days how many tools at a time", family="experience")], must=True),
    r.Question(id="q003", orders=["P02"], view="goes_wrong", text="What do tool libraries do when nobody answers the reminder for a month?",
               searches=[r.PlannedSearch(query="tool library overdue tool no answer after reminders", family="experience"), r.PlannedSearch(query="lending library overdue item policy block account", family="help")]),
]  # fmt: skip
NOT_FOUND = [
    b.NotFound(
        id="Z01",
        about=["P02"],
        question=QUESTIONS[2].text,
        searches=[s.query for s in QUESTIONS[2].searches],
    )
]

CAST = [
    r.CastApp(id="X01", name="Shedshare", kind="rival", why="The same job: people of one street share tools from one shed.", helps=["F01", "F02", "F03", "F04", "S01", "S02", "S03"], platforms=["ios", "android"], site="https://www.shedshare.example", store="https://apps.store.example/app/shedshare/id9001", store_id="9001", store_country="us", help="https://help.shedshare.example/", rating="4.6", ratings=812, reviews=PAGES[14][0], pictures=["https://img.store.example/shedshare/1.png", "https://img.store.example/shedshare/advert.png", "https://img.store.example/shedshare/2.png"]),
    r.CastApp(id="X02", name="Borrowbee", kind="rival", why="Lends the things of a club or house, with loans and reminders.", helps=["F01", "F02", "F03"], platforms=["ios", "android"], site="https://www.borrowbee.example", store="https://apps.store.example/app/borrowbee/id9002", store_id="9002", store_country="us", help="https://help.borrowbee.example/", rating="4.1", ratings=97, reviews=PAGES[15][0], pictures=["https://img.store.example/borrowbee/1.png", "https://img.store.example/borrowbee/2.png"]),
    r.CastApp(id="X03", name="Shelfmark", kind="neighbour", why="A public library solves one moment best: seeing at a glance what must go back next.", moment="What do I have, and when must it go back?", helps=["S03", "F04"], platforms=["ios", "android"], site="https://www.shelfmark.example", store="https://apps.store.example/app/shelfmark/id9003", store_id="9003", store_country="us", rating="4.8", ratings=15230, pictures=["https://img.store.example/shelfmark/1.png"]),
]  # fmt: skip
PROFILES = [
    b.AppProfile(id="X01", name="Shedshare", kind="rival", why=CAST[0].why, platforms=["ios", "android"], site=CAST[0].site, store=CAST[0].store, help=CAST[0].help,
        in_short=found("A shelf of photos in which every tile says Here or who has the tool.", "K07"),
        menu=[found("Two places at the bottom, the shelf first.", "K07")], screens=[found("Shelf, one tool, loans.", "K07", "K01")],
        main_path=[found("One taps a tool.", "K01"), found("One chooses the day of return.", "K01"), found("One taps Borrow and the tile turns grey with one's name.", "K01")],
        words=[found("Borrow, Returned, Join the queue, Something is broken.", "K01", "K03", "K04")],
        praise=[b.ReviewPoint(text="One sees who has a tool before walking to the shed.", mark="found", finds=["K24"], reviews=1)],
        hate=[b.ReviewPoint(text="The reminder comes too late.", mark="found", finds=["K25"], reviews=1)],
        states=[found("When somebody has a tool, its tile is grey and shows that name.", "K01")],
        limits=[found("At most 4 tools at the same time.", "K02"), found("New loans stop when a tool is 3 days late.", "K06")],
        features=[b.AppFeature(name="Shelf with names", finds=["K07"]), b.AppFeature(name="Queue for a tool", finds=["K03"]), b.AppFeature(name="Reminders", finds=["K05"]), b.AppFeature(name="Scan the code on the hook", finds=["K04"])],
        reviews=b.ReviewStats(read=4, low=2, high=2, first="2025-03-11", last="2026-11-02", rating="4.6", ratings=812),  # type: ignore[arg-type]
        not_seen=["extending a loan"]),
    b.AppProfile(id="X02", name="Borrowbee", kind="rival", why=CAST[1].why, platforms=["ios", "android"], site=CAST[1].site, store=CAST[1].store, help=CAST[1].help,
        in_short=found("Opens on the shelf, because people come to look and not to manage.", "K17"),
        limits=[found("A loan lasts 7 days and can be extended once.", "K10", "K12"), found("At most 3 items at a time.", "K11")],
        look=[found("Dark green on cream, with a large photo.", "K17", "K18")],
        hate=[b.ReviewPoint(text="The app said there but the hook was empty.", mark="found", finds=["K26"], reviews=1)],
        features=[b.AppFeature(name="Shelf with names", finds=["K17"]), b.AppFeature(name="Extend a loan", finds=["K12"]), b.AppFeature(name="Say that a tool is not on its hook", finds=["K13"])],
        reviews=b.ReviewStats(read=2, low=1, high=1, first="2024-01-05", last="2026-05-20", rating="4.1", ratings=97),  # type: ignore[arg-type]
        not_seen=["a queue"]),
    b.AppProfile(id="X03", name="Shelfmark", kind="neighbour", why=CAST[2].why, platforms=["ios", "android"], site=CAST[2].site, store=CAST[2].store,
        in_short=found("The loans of a library, the next due one first.", "K15"),
        features=[b.AppFeature(name="Extend a loan", finds=["K15"]), b.AppFeature(name="Reminders", finds=["K16"])], not_seen=["who else has a book"]),
]  # fmt: skip
MUST_HAVES = [
    b.MustHave(feature="Shelf with names", seen_in=["X01", "X02"], of=3, level="common", ours="there", numbers=["F01"], finds=["K07", "K17"]),
    b.MustHave(feature="Reminders", seen_in=["X01", "X03"], of=3, level="common", ours="there", numbers=["F04"], finds=["K05", "K16"]),
    b.MustHave(feature="Extend a loan", seen_in=["X02", "X03"], of=3, level="common", ours="missing", numbers=["F03"], finds=["K12", "K15"]),
    b.MustHave(feature="Queue for a tool", seen_in=["X01"], of=3, level="special", ours="missing", numbers=["F02"], finds=["K03"]),
]  # fmt: skip


def _state(name: str, line: b.Line, way_out: str) -> b.StateNote:
    return b.StateNote(
        state=name, text=line.text, mark=line.mark, finds=line.finds, way_out=way_out
    )


F01 = b.FeatureSheet(number="F01", name="See what is in the shed", neighbours=["F02", "S01"],
    in_short=found("The best apps open on the shelf itself and say on every tile Here or who has the tool.", "K07", "K17"),
    ways=[b.AppWay(app="X01", steps=[found("The shelf opens first, the search field on top.", "K07"), found("A switch hides what is out.", "K07")], good="One sees the answer without a tap."),
          b.AppWay(app="X02", steps=[found("The shelf is the first screen and the photo is large.", "K17")], good="The photo is found faster than the name.", weak="The state can be wrong when a hook is empty.")],
    steps=[advice("Open on the shelf, tiles in two columns, every tile with photo, name and state.", "K07", "K17"), advice("Search from the first letter.", "K07"), advice("A switch Only what is there under the search field.", "K07")],
    states=[_state("nothing fits", found("The words No such tool on the shelf.", "K09"), "the button Clear search"), _state("no connection", found("The last state with the time; borrowing is grey.", "K08"), "pull down to try again")],
    goes_wrong=[found("The app says there but the hook is empty; people then tap Not here.", "K13", "K26")],
    other_side=[advice("Show the first name only, not the house.", "K07")]).model_copy(update={"not_found": []})  # fmt: skip
F02 = b.FeatureSheet(number="F02", name="Borrow a tool", neighbours=["F01", "F03", "S02"],
    in_short=found("One chooses the day of return first and then taps one button.", "K01"),
    ways=[b.AppWay(app="X01", steps=[found("Tap a tool.", "K01"), found("Choose the day.", "K01"), found("Tap Borrow; the tile turns grey and shows the name.", "K01")], good="The day is part of the loan and not a later question.")],
    steps=[advice("Offer the next seven days as a row and choose none beforehand.", "K01", "K10"), advice("Let the button repeat the chosen day.", "K01"), advice("Show the tick for a moment and go to My tools.", "K01")],
    states=[_state("somebody was faster", found("The button changes to Join the queue.", "K03"), "see who has it and until when"), _state("limit reached", found("The button says Bring one back first.", "K02"), "the way to My tools")],
    limits=[found("Shedshare allows 4 tools, Borrowbee 3.", "K02", "K11")],
    guesses=[b.GuessNote(number="R01", guess="at most 3 tools at a time", verdict="fits", text="3 is what Borrowbee uses; Shedshare allows 4.", mark="found", finds=["K11", "K02"]),
             b.GuessNote(number="R02", guess="at most 7 days", verdict="fits", text="7 days is the most common loan.", mark="found", finds=["K10", "K19"])],
    open_points=[b.OpenPoint(question="May a household or a person have 3 tools?", belongs_to="user", until_then="count per person")])  # fmt: skip
F03 = b.FeatureSheet(number="F03", name="Bring it back", neighbours=["F02", "S03"],
    in_short=found("One tap says it is back, and the app asks at once whether everything is fine.", "K04"),
    steps=[advice("One button Brought back on each entry, no question before it.", "K04"), advice("Then one question: Is everything fine? with Yes and Something is broken.", "K04")],
    limits=[found("Shedshare stops new loans when a tool is 3 days late.", "K06")], goes_wrong=[found("Tools stay out late; whoever waits may send a friendly nudge once a day.", "K06")])  # fmt: skip
F04 = b.FeatureSheet(number="F04", name="Be reminded", depth="short", neighbours=["F03", "S04"], in_short=found("One message the day before and one on the morning of the day.", "K05"),
    steps=[advice("Send it the day before in the early evening, when people can still go to the shed.", "K05", "K25")])  # fmt: skip


def _step(step: str, screen: str, does: b.Line, wants: b.Line, fears: b.Line) -> b.JourneyStep:
    return b.JourneyStep(step=step, screen=screen, does=does, wants=wants, fears=fears)


P01 = b.JourneySheet(number="P01", name="The first tool", neighbours=["F01", "F02"], in_short=found("Three taps from the shelf to the loan.", "K01"),
    ways=[b.AppWay(app="X01", steps=[found("Tool, day, Borrow.", "K01")], good="No account question in between.")],
    steps=[_step("Opens the shelf and looks for a drill.", "S01", found("Types a few letters or scrolls through photos.", "K07"), usual("To know at once whether it is there."), found("To walk to the shed for nothing.", "K24")),
           _step("Opens the drill and chooses the day.", "S02", found("Taps a day and reads it again on the button.", "K01"), usual("To be sure it is allowed that long."), usual("To promise something wrong.")),
           _step("Taps Borrow and sees the drill under My tools.", "S03", found("Sees the name on the tile.", "K01"), usual("A sign that it worked."), found("That somebody was faster.", "K03"))],
    what_if=[b.WhatIf(case="The hook is empty although the shelf says there", text="One taps Not here and the last borrower is asked.", mark="found", finds=["K13"])],
    messages=[b.MessageNote(when="The tool is yours", text="The drill is yours until Sunday.", mark="advice", finds=["K01"])],
    stories=[b.UserStory(who="Neighbour", wants="to borrow a tool with the day it comes back", so_that="the others know when they can have it", done_when=["The shelf shows my name", "The tool stands under My tools with its day"], finds=["K01"])])  # fmt: skip
P02 = b.JourneySheet(number="P02", name="Late with a tool", neighbours=["F03", "F04"], in_short=found("A friendly reminder first, a stop for new loans only later.", "K05", "K06"),
    steps=[_step("The day before, a message reminds the person.", "", found("Reads it on the locked phone.", "K05"), usual("To know which tool and until when."), usual("To be blamed.")),
           _step("Brings the tool two days late and taps Brought back.", "S03", found("Finds the late one on top, marked.", "K15"), usual("To get it over with."), found("That new loans are stopped.", "K06"))],
    messages=[b.MessageNote(when="The day before", to="whoever has it", text="The drill is due tomorrow. Need it longer? Ask in the app.", mark="advice", finds=["K05", "K12"])],
    stories=[b.UserStory(who="Neighbour", wants="to be reminded before the day", so_that="nobody waits in vain", done_when=["The message comes once on the day before"], finds=["K05"])], not_found=["Z01"])  # fmt: skip

OUR_SHELF = b.OurLayout(name="Two columns of photos", idea="The wall of the shed as it hangs, two tools side by side.",
    zones=[b.Zone(name="Search and switch", top=6, bottom=19, behaves="fixed", parts=[_part("search field", place="full width", width=92, height=5, shape="softly rounded", content="Search the shed", text_style="16 points", colour="quiet text on card", tap="filters with every letter"), _part("switch", place="left, under it", width=60, content="Only what is there", text_style="15 points", tap="hides what is out")]),
           b.Zone(name="Tiles", top=19, bottom=91, parts=[_part("tile", place="two columns", width=45, height=27, shape="softly rounded, filled", content="photo 70 percent of the tile, then the name in at most two lines, then the state", text_style="name 16 points bold, state 13 points", colour="card; out: photo half as strong and the first name", tap="opens S02", states="there, out, broken")]),
           b.Zone(name="Bottom bar", top=91, bottom=100, behaves="fixed", parts=[_part("two places", place="spread evenly", content="Shelf, My tools", text_style="12 points", colour="chosen one in the main colour")])],
    after=["Tap on a tile: S02 opens from the right, the photo grows into its place."], colours=[b.ColourUse(role="ground", colour="cream"), b.ColourUse(role="main action", colour="dark green")],
    letters="Names bold like labels on a wall.", density="Six tiles on one screen.", states=["there", "out", "broken", "nothing fits", "no connection"],
    fits_when="Every tool has a photo.", borrows=["Y02", "K17"], trade_off="Long names need two lines.")  # fmt: skip
OUR_LIST = OUR_SHELF.model_copy(update={"name": "One wide row per tool", "idea": "A list with a small photo left, for long names.", "zones": [OUR_SHELF.zones[0], b.Zone(name="Rows", top=19, bottom=91, parts=[_part("row", place="full width", width=92, height=11, shape="softly rounded, filled", content="photo left, name and place on the wall, state right", text_style="name 17 points bold, place 13 points", colour="card", tap="opens S02", states="there, out, broken")]), OUR_SHELF.zones[2]], "density": "Seven rows on one screen.", "fits_when": "Many tools have long names or no good photo.", "borrows": ["Y03", "K22"], "trade_off": "Less like a wall, more like an inventory."})  # fmt: skip

S01 = b.ScreenSheet(number="S01", name="Shelf", main=True, neighbours=["F01", "S02"], first_question=advice("Is the tool there, and if not, who has it?", "K24"),
    content=[b.ContentPart(part="Search field", text="First, because most people come for one tool.", mark="found", finds=["K07"]), b.ContentPart(part="Tile: photo", text="The largest thing, it is found faster than a name.", mark="found", finds=["K17"]), b.ContentPart(part="Tile: state", text="There, or the first name of who has it.", mark="found", finds=["K07"])],
    buttons=[b.ButtonNote(button="Only what is there", text="Always visible; hides tiles that are out.", mark="found", finds=["K07"], states=["on", "off"], follows="The tiles close up without a jump.")],
    states=[_state("loading", usual("Grey tiles in the shape of the real ones."), "none needed"), _state("empty", advice("No tool yet: the keeper sees the button Add the first tool, others a friendly line.", "K20"), "ask the keeper"), _state("nothing fits", found("No such tool on the shelf.", "K09"), "Clear search"), _state("no connection", found("The last state with the time.", "K08"), "pull down")],
    filter_sort=[found("One switch is enough: what is here.", "K07"), advice("What is there first, then by name.", "K07")],
    components=[b.ComponentOption(part="Entry", option="tile", text="Photo above, words below.", mark="found", finds=["K07"], fits_when="Every tool has a photo."), b.ComponentOption(part="Entry", option="row", text="Photo left, words right.", mark="advice", finds=["K22"], fits_when="Names are long.")],
    references=["Y02", "Y04"], layouts=[OUR_SHELF, OUR_LIST], in_short=found("A wall of photos that answers without a tap.", "K07", "K17"))  # fmt: skip
OUR_TOOL = b.OurLayout(name="Photo above, day below", idea="One tool, one decision, one button.",
    zones=[b.Zone(name="Header", top=0, bottom=9, behaves="fixed", parts=[_part("arrow back", place="left", width=11, tap="back to S01")]), b.Zone(name="Photo", top=9, bottom=50, parts=[_part("photo", place="full width", width=100, height=41, content="the tool on its hook"), _part("state", place="bottom left of the photo", width=30, height=4, shape="stencilled label", content="There", colour="cream on dark green")]), b.Zone(name="Day", top=52, bottom=82, parts=[_part("name of the tool", place="left", width=92, text_style="24 points, stencil capitals"), _part("row of seven days", place="full width", width=92, height=9, shape="squares, outlined", text_style="16 points", colour="chosen one filled dark green", tap="chooses the day", states="chosen, too late")]), b.Zone(name="Button", top=86, bottom=96, behaves="floats", above="the page", parts=[_part("main button", place="centre", width=92, height=7, shape="softly rounded, filled", content="Borrow until Sunday", text_style="18 points, bold", colour="white on dark green", tap="borrows; then S03", states="grey until a day is chosen")])],
    after=["Tap on a day: the button names it.", "Tap on the button: a tick for a moment, then S03."], colours=[b.ColourUse(role="ground", colour="cream"), b.ColourUse(role="main action", colour="dark green")], letters="The name large, all else quiet.", density="Four things.", states=["there", "out", "limit reached"], fits_when="Always.", borrows=["Y01"], trade_off="Rules about the tool need a second look further down.")  # fmt: skip
OUR_SHEET = OUR_TOOL.model_copy(update={"name": "Sheet over the shelf", "idea": "The tool opens as a sheet, the shelf stays visible.", "trade_off": "Less room for the photo.",
    "zones": [b.Zone(name="Shelf behind", top=0, bottom=28, behaves="fixed", parts=[_part("the shelf, darkened", place="full width", width=100, height=28, content="the tiles where one came from", tap="closes the sheet")]), b.Zone(name="Head of the sheet", top=28, bottom=48, behaves="fixed", parts=[_part("photo", place="left", width=34, height=17, shape="small corners", content="the tool on its hook"), _part("name and state", place="right of the photo", width=54, text_style="22 points, bold", content="Cordless drill, There")]), b.Zone(name="Day", top=48, bottom=84, parts=[_part("list of days", place="full width", width=92, height=34, shape="rows with a thin line", content="Tomorrow, Saturday, Sunday ...", text_style="17 points", tap="chooses the day", states="chosen: a tick on the right")]), b.Zone(name="Button", top=86, bottom=96, behaves="floats", above="the sheet", parts=[_part("main button", place="centre", width=92, height=7, shape="softly rounded, filled", content="Borrow until Sunday", colour="white on dark green", tap="borrows; the sheet slides down", states="grey until a day is chosen")])]})  # fmt: skip
S02 = b.ScreenSheet(number="S02", name="One tool", neighbours=["F02", "S01", "S03"], main=True, first_question=advice("Can I have it, and until when?", "K01"),
    content=[b.ContentPart(part="Photo", text="Large, so one takes the right tool from the wall.", mark="advice", finds=["K17"]), b.ContentPart(part="Day of return", text="Before the button, because it is part of the loan.", mark="found", finds=["K01"])],
    buttons=[b.ButtonNote(button="Borrow", text="Active as soon as a day is chosen.", mark="advice", finds=["K01"], states=["grey", "active", "Join the queue"], follows="The tool stands under My tools.")],
    states=[_state("out", found("The name of who has it; the button offers the queue.", "K03"), "see the day of return"), _state("limit reached", found("Bring one back first.", "K02"), "My tools"), _state("no connection", found("The button is grey.", "K08"), "try again")],
    components=[b.ComponentOption(part="Day of return", option="row of seven days", text="Every day is one touch.", mark="advice", finds=["K10"], fits_when="The longest loan is a week."), b.ComponentOption(part="Day of return", option="calendar sheet", text="A month opens from below.", mark="usual", fits_when="Loans may be longer.")],
    rules=[found("Nobody may have more than the allowed number of tools at once.", "K02")],
    data=[advice("Tool: name (text), photo, state (There or Out), and who has it (from the loan).", "K07")],
    pictures=[advice("The photo of the tool fills the top; an empty hook stands for a missing photo.", "K20")],
    ways=[b.AppWay(app="X01", steps=[found("Choose the day, then press Borrow.", "K01")], good="One decision on one page.")],
    references=["Y01"], no_reference="Only one app showed the page of a single thing with its button.", layouts=[OUR_TOOL, OUR_SHEET], in_short=found("Photo, day, button.", "K01"))  # fmt: skip
OUR_LOANS = b.OurLayout(name="Next due first", idea="One list, the most urgent on top.",
    zones=[b.Zone(name="Header", top=0, bottom=12, behaves="fixed", parts=[_part("title", place="left", width=70, content="My tools", text_style="28 points, bold")]), b.Zone(name="Loans", top=12, bottom=91, parts=[_part("card", place="full width", width=92, height=20, shape="softly rounded, filled", content="photo left, name, Back on Sunday, button Brought back", text_style="name 17 points bold, day 15 points", colour="late: the day in the warning colour with the word Late", tap="the button takes the card out of the list", states="due, due tomorrow, late")]), b.Zone(name="Bottom bar", top=91, bottom=100, behaves="fixed", parts=[_part("two places", content="Shelf, My tools", text_style="12 points")])],
    after=["Tap on Brought back: the card folds up, then the question Is everything fine?"], colours=[b.ColourUse(role="ground", colour="cream"), b.ColourUse(role="warning", colour="rust red")], letters="The day as strong as the name.", density="Three cards.", states=["due", "late", "nothing borrowed"], fits_when="At most 3 tools.", borrows=["Y03"], trade_off="No room for past loans.")  # fmt: skip
OUR_WEEK = OUR_LOANS.model_copy(update={"name": "A week as a line", "idea": "Seven days across the top, the tools hang under their day.", "trade_off": "Late ones have no day to hang under.",
    "zones": [b.Zone(name="Header", top=0, bottom=12, behaves="fixed", parts=[_part("title", place="left", width=70, content="My tools", text_style="28 points, bold")]), b.Zone(name="Week", top=12, bottom=24, behaves="fixed", parts=[_part("seven days", place="full width, one line", width=92, height=10, shape="squares, outlined", content="Mon 1, Tue 2 ...", text_style="15 points", tap="the list jumps to that day", states="a filled one has a tool that comes back")]), b.Zone(name="Tools of the day", top=24, bottom=91, parts=[_part("row", place="full width", width=92, height=11, content="photo left, name, button Brought back right", text_style="17 points", tap="the button takes the row out", states="due, late")]), b.Zone(name="Bottom bar", top=91, bottom=100, behaves="fixed", parts=[_part("two places", content="Shelf, My tools", text_style="12 points")])]})  # fmt: skip
S03 = b.ScreenSheet(number="S03", name="My tools", main=True, neighbours=["F03", "S02"], first_question=advice("What must go back next?", "K15"),
    content=[b.ContentPart(part="Loans", text="The next due first, late ones marked with a word and not only a colour.", mark="found", finds=["K15"])],
    buttons=[b.ButtonNote(button="Brought back", text="On every card.", mark="advice", finds=["K04"], follows="The question whether everything is fine.")],
    states=[_state("empty", advice("Nothing borrowed, with the way to the shelf.", "K15"), "To the shelf"), _state("too late", found("The word Late in red.", "K15"), "Brought back")],
    components=[b.ComponentOption(part="Ask for more days", option="button on the card", text="Extends once when nobody waits.", mark="found", finds=["K12"], fits_when="The user adds extending.")],
    references=["Y03"], no_reference="Only one app of the cast showed its list of loans.", layouts=[OUR_LOANS, OUR_WEEK], in_short=found("A short list in the order of urgency.", "K15"))  # fmt: skip
S04 = b.ScreenSheet(number="S04", name="Settings", depth="short", neighbours=["F04"], in_short=usual("One switch and a name, nothing else."), first_question=usual("Are my reminders on?"),
    content=[b.ContentPart(part="Reminders", text="A switch with the words what it does.", mark="usual")], states=[_state("messages forbidden by the phone", usual("The switch is grey and a line says why."), "Open the settings of the phone")])  # fmt: skip

CONTENT = [b.ContentRecord(id="J01", about=["S01", "S02", "T01"], thing="Tool", language="en",
    entries=[found(x, "K21") for x in ("Cordless drill", "Hammer drill", "Orbital sander", "Jigsaw", "Spirit level", "Tile cutter", "Hedge trimmer", "Pressure washer", "Wheelbarrow", "Sack truck")],
    longest=[found("Telescopic aluminium combination ladder, 3.80 metres", "K22")], hard_cases=[found("An empty hook: show a photo of the hook.", "K20")],
    figures=[b.FigureNote(text="days of one loan", low="7", high="14", unit="days", sources=2, mark="found", finds=["K10", "K19"])], words=[found("People say borrow and bring back, not rent.", "K01")])]  # fmt: skip
HINTS = [b.BuildHint(id="H01", part="Scanning the code on a hook", about=["F03"], offers=[found("expo-camera scans QR codes.", "K23")], runs_in="expo_go", runs_note="Included in Expo Go.", link=PAGES[13][0], read=AS_OF)]  # fmt: skip
LOOK_UPS = [b.LookUpAnswer(number="L01", question=QUESTIONS[1].text, helps=["R01", "R02"], answer=[found("Most lend for 7 days, some for 14.", "K10", "K19"), found("3 to 4 things at a time.", "K11", "K02")])]  # fmt: skip
CONTRADICTIONS = [b.Contradiction(topic="How long a loan lasts in Borrowbee", about=["R02"], sides=[b.Side(text="7 days", find="K10", when="2026-06-12"), b.Side(text="14 days", find="K14", when="2023-02-01")])]  # type: ignore[arg-type]  # fmt: skip


def _direction(n: int, name: str, idea: str, **k: Any) -> b.Direction:
    light = b.Palette(
        ground="#FBF6EA",
        card="#FFFFFF",
        text="#1E2A22",
        quiet_text="#55635A",
        main="#1F6F4A",
        text_on_main="#FFFFFF",
        second="#E8DFC8",
        text_on_second="#1E2A22",
        line="#D9CFB4",
        good="#1F6F4A",
        warning="#A63A1E",
    )
    return b.Direction(id=f"D{n:02d}", name=name, idea=idea, fits="Dark green and cream, strong letters, never like a shop.", light=light, **k)  # fmt: skip


LOOK = b.LookPart(frame="Dark green and cream, like the wall of a workshop; strong letters; nothing that looks like a shop.",
    all_do=[found("The photo is the largest part of an entry.", "K17")], nobody_does=[advice("Nobody draws the outline of the missing tool on the wall.", "K20")],
    directions=[
        _direction(1, "Shadow board", "The painted outline of a tool stays on the wall when the tool is out.", typefaces=[b.Typeface(family="Saira Condensed", use="names of tools", scripts=["Latin"], why="narrow and strong, like painted labels"), b.Typeface(family="Inter", use="text", scripts=["Latin"])], shapes="square with small corners", density="two columns, calm", pictures="tools photographed from the front on their hooks", icons="line, 2 points", components=["Tile with an outline drawing behind the photo"], motion=["The photo slides off its outline when somebody borrows the tool."], moment="The outline that stays when a tool is gone.", borrows=["K20", "Y02"], keep_away=["prices", "stars"]),
        _direction(2, "Label maker", "Every name is a strip of embossed tape.", typefaces=[b.Typeface(family="Barlow Condensed", use="names and figures", scripts=["Latin"]), b.Typeface(family="Barlow", use="text", scripts=["Latin"])], shapes="strips with straight ends", density="rows, tight", pictures="small, cut out", icons="filled", components=["Name as a strip across the photo"], motion=["A new name is printed letter by letter, once."], moment="The strip with one's own name on the tool.", borrows=["Y03"], keep_away=["gradients"]),
        _direction(3, "Shed door", "Quiet cream paper, one green door that opens.", typefaces=[b.Typeface(family="Bitter", use="headlines", scripts=["Latin"]), b.Typeface(family="Source Sans 3", use="text", scripts=["Latin"])], shapes="softly rounded", density="airy", pictures="large, warm light", icons="line", components=["One tool on the whole width"], motion=["The shelf opens like a door at the first start."], moment="The door.", borrows=["K18"], keep_away=["dark ground"]),
    ])  # fmt: skip
SUMMARY = [
    found("Open on the shelf and answer on the tile: there, or the first name.", "K07", "K17"),
    found("Ask for the day before the button, and let the button repeat it.", "K01"),
    advice("Remind the day before in the evening, not on the morning.", "K05", "K25"),
    found("Say what to do when the hook is empty although the app says there.", "K13", "K26"),
    found("Seven days and three tools are what others use too.", "K10", "K11"),
]
OFFERS = [b.Offer(id="E01", name="Extend a loan", why=found("Two of the three apps have it, and people ask for more days when nobody waits.", "K12", "K15"), seen_in=["X02", "X03"], of=3, about=["F03", "S03"])]  # fmt: skip


def example_state() -> r.BookState:
    """The state of a finished run, without the orders (``example_run`` lets the agent make them)."""
    sheets = r.SheetSet(
        features=[F01, F02, F03, F04],
        journeys=[P01, P02],
        screens=[S01, S02, S03, S04],
        content=CONTENT,
        hints=HINTS,
        look_ups=LOOK_UPS,
        contradictions=CONTRADICTIONS,
    )
    state = r.BookState(
        cast=CAST,
        profiles=PROFILES,
        layouts=[Y01, Y02, Y03, Y04],
        must_haves=MUST_HAVES,
        questions=QUESTIONS,
        finds=FINDS,
        not_found=NOT_FOUND,
        drafts=sheets,
        sheets=sheets,
        look=LOOK,
        summary=SUMMARY,
        offers=OFFERS,
        dropped=[
            r.DroppedFind(
                fact="Ratings of people are the best feature.",
                quote="Ratings of people are the best feature of any sharing app.",
                kind="praise",
                orders=["F01"],
                reason="refused",
            )
        ],
        builder_first=[
            r.BuilderQuestion(order="S02", text="Which days can be chosen?", answer_by="research")
        ],
    )
    return r.BookState.model_validate_json(state.model_dump_json())


def example_book() -> b.Book:
    """The finished book, with sources and counts as code fills them."""
    s = example_state()
    world = BookWorld.made_up()
    pages = [world.pages[key] for url, _, _ in PAGES for key in [_canonical(url)]]
    return b.Book(
        label="MOCK", run_id="rrn_book", as_of=AS_OF, program_id="prg_tool_shelf", size="small", languages=["en"],
        summary=s.summary, apps=s.profiles, must_haves=s.must_haves, features=s.sheets.features, journeys=s.sheets.journeys, screens=s.sheets.screens,
        layouts=s.layouts, look=s.look, content=s.sheets.content, hints=s.sheets.hints, offers=s.offers, look_ups=s.sheets.look_ups,
        contradictions=s.sheets.contradictions, not_found=s.not_found, finds=s.finds,
        sources=[
            b.SourcePage(id=f"Q{i:02d}", url=url, title=p.title, site=url.split("/")[2], kind=kind, app=app, published=p.published, read=AS_OF, language="en", words=len(p.text.split()), search="s0001", query="share tools with neighbours app")  # type: ignore[arg-type]
            for i, ((url, kind, app), p) in enumerate(zip(PAGES, pages, strict=True), 1)
        ],
        counts=b.BookCounts(searches=14, pages=len(PAGES), pictures=5, calls=31, gap_rounds=1, finds_kept=len(s.finds), finds_dropped=len(s.dropped)),
    )  # fmt: skip


def _canonical(url: str) -> str:
    from mde_research_agent.core.urls import canonical_url

    return canonical_url(url)


async def example_run(folder: Path, **more: Any) -> tuple[BookContext, r.BookState]:
    """A run folder whose pool holds the quoted pages as Q01 to Q16, and the state that belongs to it."""
    ctx = open_run(folder, **more)
    for url, kind, app in PAGES:
        assert await ctx.pool.page(url, kind=kind, app=app, language="en") is not None, url  # type: ignore[arg-type]
    return ctx, example_state()
