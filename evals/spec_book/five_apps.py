"""Run C of prompt 16, section 11: five small packages, five kinds of apps, five countries. They exist to see whether five
apps get five clearly different characters and looks; only the character, the ideas, the looks and one main screen are
written for them. Made up by hand; no person, shop or address is real.

    uv run python -m evals.spec_book.five_apps <folder>     # writes <name>.json for each

Each one brings one situation of section 13: the look left open, a hard rule, a typed colour that cannot be read, right to
left, a script few typefaces have.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from evals.spec_book.mock_inputs import export_with, line

MAIN_SCREEN = "SCR-001"  # the one whose layouts are written


def said(kind: str, text: str, *words: str, **more: Any) -> dict[str, Any]:
    return line(kind, text, mark="said", words=words, **more)


def guess(kind: str, text: str, reason: str = "it follows from what they told", **more: Any) -> dict[str, Any]:  # fmt: skip
    return line(kind, text, mark="guess", reason=reason, **more)


def pick(
    name: str, description: str = "", *, strength: str = "wish", words: tuple[str, ...] = (), not_chosen: tuple[str, ...] = ()
) -> dict[str, Any]:  # fmt: skip
    mark = "said" if words else "guess"
    return {"mark": mark, "words": list(words), "reason": "", "name": name, "description": description, "strength": strength, "not_chosen": list(not_chosen)}  # fmt: skip


def screen(
    n: int, name: str, who: list[str], features: list[str], lines: list[dict[str, Any]], *, place: int = 0, group: str = "main_thing", start: str = ""
) -> dict[str, Any]:  # fmt: skip
    return {"mark": "usual", "words": [], "reason": "", "id": f"SCR-{n:03d}", "name": name, "group": group, "people": who, "features": features, "main_place": place, "main_for": [], "start": start, "lines": lines}  # fmt: skip


def build(
    *, name: str, language: str, app: list[dict[str, Any]], who: list[dict[str, Any]], people: list[tuple[str, list[dict[str, Any]]]],
    features: list[tuple[str, str]], refused: list[tuple[str, str, list[str]]], rules: list[tuple[str, str]],
    things: list[tuple[str, list[str], list[tuple[str, str]]]], look: dict[str, Any], screens: list[dict[str, Any]],
    path: list[tuple[str, str]], words: list[tuple[str, str]],
) -> dict[str, Any]:  # fmt: skip
    usual = {"mark": "usual", "words": [], "reason": ""}
    roles = [f"ROL-{i:03d}" for i in range(1, len(people) + 1)]
    ftrs = [f"FTR-{i:03d}" for i in range(1, len(features) + 1)]
    package = {
        "language": language,
        "size": {
            "band": "small",
            "features": len(features),
            "screens": len(screens),
            "set_by": "counted",
        },  # fmt: skip
        "app": {"name": name, "name_mark": "said", "name_words": ["WRD-001"], "lines": app},
        "niche": {"lines": who, "follows": []},
        "people": [
            {
                **usual,
                "id": roles[i],
                "name": n,
                "first_screen": MAIN_SCREEN if i == 0 else "",
                "lines": ls,
            }
            for i, (n, ls) in enumerate(people)
        ],  # fmt: skip
        "groups": [],
        "features": [
            {
                **usual,
                "id": ftrs[i],
                "name": n,
                "group": "main_thing",
                "people": roles,
                "lines": [line("sentence", t)],
                "needs": [],
                "leads_to": [],
                "remembers": ["ENT-001"],
            }
            for i, (n, t) in enumerate(features)
        ],  # fmt: skip
        "not_included": [
            {
                "mark": "said",
                "words": [],
                "reason": "",
                "id": f"NIN-{i:03d}",
                "what": w,
                "kind": "refused",
                "quote": q,
                "instead": "",
                "falls_away": [],
                "also_called": also,
                "feature": "",
                "group": "",
            }
            for i, (w, q, also) in enumerate(refused, 1)
        ],  # fmt: skip
        "paths": [
            {
                **usual,
                "id": "FLW-001",
                "name": features[0][0],
                "people": roles[:1],
                "features": ftrs[:1],
                "steps": [{"screen": s, "action": a} for s, a in path],
                "lines": [],
            }
        ],  # fmt: skip
        "rules": [
            {
                **usual,
                "id": f"RUL-{i:03d}",
                "text": t,
                "exceptions": "",
                "figures": [],
                "people": [],
                "features": ftrs[:1],
                "screens": [s["id"] for s in screens] if where == "all" else where.split(),
            }
            for i, (t, where) in enumerate(rules, 1)
        ],  # fmt: skip
        "messages": [],
        "things": [
            {
                **usual,
                "id": f"ENT-{i:03d}",
                "name": n,
                "details": d,
                "how_many": "",
                "how_many_mark": "guess",
                "features": ftrs,
                "states": [
                    {**usual, "name": s, "how": h, "others": "", "then": "", "message": ""}
                    for s, h in states
                ],
            }
            for i, (n, d, states) in enumerate(things, 1)
        ],  # fmt: skip
        "services": [],
        "offline": [guess("way", "What was loaded last stays readable, with its time.")],
        "look": look,
        "screens": screens,
        "open_points": [],
        "look_ups": [],
        "user_words": [
            {"id": f"WRD-{i:03d}", "asked": a, "answer": b, "ref": f"Q-{i:03d}"}
            for i, (a, b) in enumerate(words, 1)
        ],  # fmt: skip
        "findings": [],
    }
    return export_with(package, name=name.lower().replace(" ", "-"))


def _look(style: dict[str, Any], colours: dict[str, Any], palette: dict[str, str], main: dict[str, Any], lines: list[dict[str, Any]], *, layout: str = "", round_: int = 1, density: str = "calm", dark: bool = False) -> dict[str, Any]:  # fmt: skip
    return {"style": style, "round": round_, "density": density, "dark": dark, "colours": colours, "palette": palette, "main_screen": main, "layout": layout, "liked_app": pick(""), "lines": lines}  # fmt: skip


def _palette(name: str, ground: str, text: str, main: str, on_main: str, second: str, on_second: str, *, card: str = "#FFFFFF", quiet: str = "#5F5F5F") -> dict[str, str]:  # fmt: skip
    return {"name": name, "ground": ground, "card": card, "text": text, "quiet_text": quiet, "main": main, "text_on_main": on_main, "second": second, "text_on_second": on_second}  # fmt: skip


# ----------------------------------------------------------------------------- 1 a restaurant, Georgia: a rare script, a rule
def cellar_table() -> dict[str, Any]:
    guest, host = ["ROL-001"], ["ROL-002"]
    return build(
        name="Seven Steps Down",
        language="ka",
        app=[
            said("sentence", "Guests book one of our eleven tables and order the food that takes long before they come.", "WRD-001"),
            said("place", "One cellar restaurant in an old street of Tbilisi, Georgia.", "WRD-001"),
            said("languages", "Georgian first, English for guests from abroad.", "WRD-003"),
            guess("measure", "On a full evening nobody waits longer than ten minutes for the first plate."),
        ],
        who=[
            said("who", "Families and friends who sit for four hours, and some travellers.", "WRD-002"),
            guess("situation", "They decide in a group chat, one of them books for all, standing in the street or on a sofa."),
            guess("wrong_today", "They phone while the kitchen is loud; the slow dishes are asked for too late."),
        ],
        people=[
            ("Guest", [line("wants", "Wants a table for many and the slow dishes ready when they sit down.")]),
            ("Host", [line("wants", "Wants to know at four o'clock what the kitchen has to begin.")]),
        ],
        features=[
            ("Book a table", "Day, hour, how many people; the app offers the table that fits."),
            ("Order the slow dishes", "What takes longer than forty minutes can be ordered with the table."),
            ("Tonight", "The host sees all tables of the evening and what the kitchen begins when."),
        ],
        refused=[("Rating the dishes", "no stars, we are not a hotel", ["stars", "reviews", "ratings"])],
        rules=[
            ("Slow dishes can be ordered until 3 hours before the table.", "SCR-001 SCR-003"),
            ("A table is kept for 20 minutes.", "SCR-002 SCR-004"),
        ],
        things=[
            ("Table", ["how many seats", "its place: by the wine jars, under the arch, at the stairs"], []),
            ("Booking", ["day and hour", "how many people", "slow dishes with number", "name"], [("booked", "The guest touches “Keep this table”."), ("arrived", "The host touches “They are here”.")]),
        ],
        look=_look(
            pick("Candle and clay", "Dark like our cellar, one warm light", strength="rule", words=("WRD-004",), not_chosen=("White tablecloth", "Street food")),
            pick("Wine jar", "the red of our wine, never gold", words=("WRD-005",)),
            _palette("Wine jar", "#1C1412", "#F3E9DC", "#8E2436", "#FFFFFF", "#C98B5A", "#24140C", card="#2A1E1A", quiet="#C4B3A2"),
            pick("The table comes first", "One sees the cellar and the free tables, not a form"),
            [
                said("must_not_look_like", "a hotel, gold letters", "WRD-005"),
                guess("pictures", "Our own photos: dark, one light, hands and clay."),
                guess("words", "Speaks like a host at the door: short and warm."),
            ],
            layout="photo", round_=0, dark=True,
        ),
        screens=[
            screen(1, "The cellar tonight", guest, ["FTR-001", "FTR-002"], [
                line("purpose", "Is there a table for us, and where do we sit?"),
                said("shows", "The day, the hour and how many we are; all three can be changed here.", "WRD-002"),
                line("shows", "The free tables with seats and place: by the wine jars, under the arch, at the stairs."),
                line("shows", "The slow dishes that can still be ordered for this hour, with the time they take."),
                line("action", "Opens this table with the chosen hour.", case="Look at a table", to="SCR-002"),
                line("action", "Opens the slow dishes.", case="Order what takes long", to="SCR-003"),
                line("special", "“Tonight every chair is taken.” The next evening with room for as many people is named.", case="no table is free"),
                guess("special", "The two tables that can be pushed together are offered as one.", case="more than eight people"),
            ], place=1, start="first opening"),
            screen(2, "One table", guest, ["FTR-001"], [
                line("purpose", "Do we want to sit here?"),
                line("shows", "The place in the cellar, the seats, the day and the hour."),
                line("action", "Books it.", case="Keep this table", to="SCR-004"),
            ]),
            screen(3, "What takes long", guest, ["FTR-002"], [
                line("purpose", "What has to go into the oven before we come?"),
                line("shows", "Each slow dish with its time, price and for how many it is enough."),
                line("action", "Puts it to the booking.", case="Have it ready", to="SCR-004"),
            ]),
            screen(4, "Your evening", guest, ["FTR-001", "FTR-002"], [
                line("purpose", "What did we agree on?"),
                line("shows", "Day, hour, table, people, slow dishes, and the way down the stairs."),
                line("action", "Asks once, then gives the table back.", case="We cannot come", to="SCR-001"),
            ], place=2),
            screen(5, "Tonight", host, ["FTR-003"], [
                line("purpose", "What does the kitchen begin now?"),
                line("shows", "The tables by hour, the slow dishes by the minute they must begin."),
                line("action", "Marks the guests as arrived.", case="They are here"),
            ], place=1),
        ],
        path=[("SCR-001", "Touches Look at a table"), ("SCR-002", "Touches Keep this table"), ("SCR-004", "Reads it")],
        words=[
            ("What is your idea?", "we have a cellar restaurant in Tbilisi, seven steps down, eleven tables, people should book and order the slow things before"),
            ("Who comes?", "families, friends, they stay four hours, always one books for all"),
            ("Which language?", "Georgian, and English for the travellers"),
            ("How should it feel?", "dark like downstairs, one candle. it must be dark, always"),
            ("Colours?", "the red of the saperavi, please no gold, gold is for hotels"),
        ],
    )  # fmt: skip


# ---------------------------------------------------------------------------- 2 a shop for iPhone, Mexico: the look left open
def loom_shop() -> dict[str, Any]:
    buyer = ["ROL-001"]
    return build(
        name="Nudo",
        language="es",
        app=[
            said("sentence", "People buy hammocks from the eight families who knot them.", "WRD-001"),
            said("place", "Made in two villages in Yucatán, Mexico, sent all over the country.", "WRD-001"),
            said("devices", "iPhone only for now.", "WRD-003"),
            guess("languages", "Spanish."),
        ],
        who=[
            guess("who", "People who furnish a balcony or a room and look for one good thing, not for many."),
            guess("situation", "In the evening on the sofa, for pleasure, once in some years."),
            said("wrong_today", "On the big markets nobody sees who made it, and all look the same.", "WRD-002"),
        ],
        people=[("Buyer", [line("wants", "Wants to see how it is made, how wide it is and whether two fit in.")])],
        features=[
            ("Find a hammock", "About forty pieces; each exists once."),
            ("Who knotted it", "Every piece names the family, the thread and the weeks of work."),
            ("Buy it", "One piece, one payment, sent in six days."),
        ],
        refused=[("Discounts", "never a sale, it is weeks of work", ["sale", "offers", "percent off", "countdown"])],
        rules=[("A piece exists once: who pays first has it.", "SCR-001 SCR-002 SCR-003"), ("Sending inside Mexico is part of the price.", "SCR-002 SCR-003")],
        things=[
            ("Hammock", ["photos", "width and length", "thread: cotton, nylon or henequen", "colours of the thread", "weeks of work", "price", "the family"], [("for sale", "The family sends it to us."), ("sold", "Somebody pays it.")]),
            ("Family", ["name", "village", "photo of the hands", "since when"], []),
        ],
        look=_look(
            pick("You decide", "The user left the look open"),
            pick("You decide", ""),
            {},
            pick("You decide", ""),
            [guess("pictures", "Photos by daylight: thread close up, a hammock between two trees, hands."), guess("words", "Names of threads and knots, no selling words.")],
        ),
        screens=[
            screen(1, "Hanging now", buyer, ["FTR-001"], [
                line("purpose", "Which one is mine?"),
                said("shows", "Every piece with a large photo; one sees the pattern of the knots.", "WRD-002"),
                line("shows", "Width in people: for one, for two, for a family."),
                line("shows", "The family who made it and the price."),
                line("action", "Opens the piece.", case="Look closer", to="SCR-002"),
                line("action", "Shows only pieces of this width or thread.", case="Choose width and thread", to="SCR-001"),
                line("special", "The photo stays, with “This one hangs somewhere already.”", case="somebody bought it meanwhile"),
                line("special", "“Nothing this wide hangs here now. Two families are knotting.”", case="no piece fits the choice"),
            ], place=1, start="first opening"),
            screen(2, "One piece", buyer, ["FTR-001", "FTR-002"], [
                line("purpose", "How is it made, and does it fit?"),
                line("shows", "Photos, measures, thread, weeks of work, the family."),
                line("action", "Leads to paying.", case="I take it", to="SCR-003"),
                line("action", "Opens the family.", case="Who made it", to="SCR-004"),
            ]),
            screen(3, "Send it to me", buyer, ["FTR-003"], [
                line("purpose", "Where does it go, and what do I pay?"),
                line("shows", "The piece, the address, the price with sending."),
                line("action", "Pays and keeps the piece.", case="Pay", to="SCR-005"),
            ]),
            screen(4, "The family", buyer, ["FTR-002"], [
                line("purpose", "Whose hands are these?"),
                line("shows", "The village, since when they knot, their other pieces."),
            ]),
            screen(5, "On its way", buyer, ["FTR-003"], [line("purpose", "When does it come?"), line("shows", "Where it is, and the day it arrives.")], place=2),
        ],
        path=[("SCR-001", "Touches Look closer"), ("SCR-002", "Touches I take it"), ("SCR-003", "Touches Pay"), ("SCR-005", "Reads it")],
        words=[
            ("What is your idea?", "I sell hammocks from eight families in Yucatán, each one exists only once"),
            ("Why an app?", "on the markets they look all the same and nobody says who made them. you must see the knots"),
            ("Which phones?", "iPhone first"),
            ("How should it look?", "you decide, I only know hammocks"),
        ],
    )  # fmt: skip


# --------------------------------------------------- 3 meeting people, young adults on Android, Nigeria: a colour that cannot be read
def same_song() -> dict[str, Any]:
    me = ["ROL-001"]
    return build(
        name="Same Song",
        language="en",
        app=[
            said("sentence", "Young adults in Lagos meet over the song they both play again and again.", "WRD-001"),
            said("place", "Lagos, Nigeria.", "WRD-001"),
            said("devices", "Android, many cheap phones with little storage and dear data.", "WRD-003"),
            guess("languages", "English, with words of the street."),
        ],
        who=[
            said("who", "People from 18 to 26; the age is checked before the first look.", "WRD-002"),
            guess("situation", "In the bus, in the queue, at night with one earphone; for fun, many times a day, for two minutes."),
            guess("wrong_today", "Photos decide in half a second and the talk dies after “hey”."),
        ],
        people=[("Listener", [line("wants", "Wants a reason to write to somebody that is not a photo."), line("never_sees", "Never sees where exactly somebody is.")])],
        features=[
            ("Today's song", "One shares the one song of today, thirty seconds of it."),
            ("Same song", "Who plays the same one is shown; both say yes, then they can write."),
            ("Write", "The first line of the talk is a line of the song."),
        ],
        refused=[("Swiping faces", "no swiping, this is not a market", ["swipe left", "swipe right", "swiping"])],
        rules=[
            ("Nobody below 18.", "all"),
            ("At most 5 people a day.", "SCR-001 SCR-002"),
            ("Writing is possible only when both said yes.", "SCR-002 SCR-004"),
        ],
        things=[
            ("Song of today", ["title and singer", "the thirty seconds", "the line one likes"], []),
            ("Pair", ["the two people", "their song"], [("asked", "One touches “I hear you”."), ("both", "The other one touches it too."), ("over", "A day passed without a yes.")]),
        ],
        look=_look(
            pick("Loud wall", "Posters on a wall, big letters, nothing tidy", words=("WRD-004",), not_chosen=("Soft pink", "Clean white")),
            pick("Danfo yellow", "yellow words on white, like the bus", words=("WRD-005",)),
            _palette("Danfo yellow", "#FFFFFF", "#141414", "#FFC800", "#141414", "#0B5FFF", "#FFFFFF"),
            pick("The song is the picture", "The line of the song fills the screen, the person comes after it", words=("WRD-004",)),
            [guess("pictures", "Small photos only after the yes; before that letters and colour."), said("must_not_look_like", "a dating app", "WRD-004"), guess("words", "Short, cheeky, never sweet.")],
            layout="cards", round_=0, density="full",
        ),
        screens=[
            screen(1, "Who plays it too", me, ["FTR-001", "FTR-002"], [
                line("purpose", "Who has my song in the ear?"),
                said("shows", "The line of the song that this person likes; it is the first thing one sees.", "WRD-004"),
                line("shows", "First name, age, the part of the city, the song, thirty seconds of it to hear."),
                line("shows", "How many people are left today."),
                line("action", "Says yes to this person.", case="I hear you", to="SCR-001"),
                line("action", "Shows the next person; the one before does not come back today.", case="Next song", to="SCR-001"),
                line("action", "Opens the report.", case="Something is wrong here", to="SCR-005"),
                line("special", "Both see it at the same moment: “Same song.” The way to the talk opens.", case="the other one said yes too", to="SCR-004"),
                line("special", "“That was today. New people come with your next song.”", case="all five were shown"),
                guess("special", "The line stands there, the sound waits for a touch.", case="little data"),
            ], place=1, start="after the first song"),
            screen(2, "Both", me, ["FTR-002"], [line("purpose", "Who said yes?"), line("shows", "The pairs with their song, the newest first."), line("action", "Opens the talk.", case="Write", to="SCR-004")], place=2),
            screen(3, "My song today", me, ["FTR-001"], [line("purpose", "What do I play today?"), line("shows", "The song and the line one likes."), line("action", "Shares it.", case="This one", to="SCR-001")], place=3),
            screen(4, "The talk", me, ["FTR-003"], [line("purpose", "What do we say?"), line("shows", "Their song on top, then the talk."), line("action", "Sends the words.", case="Send")]),
            screen(5, "Report", me, ["FTR-002"], [line("purpose", "How do I get rid of this?"), line("shows", "Four reasons."), line("action", "Sends it and hides the person at once.", case="Report and hide", to="SCR-001")]),
        ],
        path=[("SCR-003", "Touches This one"), ("SCR-001", "Touches I hear you"), ("SCR-004", "Writes")],
        words=[
            ("What is your idea?", "in Lagos, you meet the person who plays the same song on repeat"),
            ("For whom?", "18 to 26, not older, and nobody under 18"),
            ("Which phones?", "Android, the cheap ones, data is expensive here"),
            ("How should it look?", "loud, like posters on a wall, the words of the song huge. it should not look like a dating app"),
            ("Colours?", "yellow words on white like the danfo buses"),
        ],
    )  # fmt: skip


# --------------------------------------------------------------------------------------------- 4 a tool for a crew, Norway
def rope_crew() -> dict[str, Any]:
    climber, lead = ["ROL-001"], ["ROL-002"]
    return build(
        name="Taulag",
        language="nb",
        app=[
            said("sentence", "A crew that works on ropes checks its gear before anybody goes over the edge.", "WRD-001"),
            said("place", "Bergen, Norway: bridges, dams, wind turbines.", "WRD-001"),
            guess("languages", "Norwegian."),
            guess("devices", "Company phones of both kinds, in a strong case."),
        ],
        who=[
            said("who", "Fourteen people who hang on ropes, two of them lead.", "WRD-002"),
            said("situation", "With gloves, in rain and wind, in low sun, with one hand; the other one holds.", "WRD-003"),
            guess("wrong_today", "Paper gets wet; a sling that was thrown out comes back out of a bag."),
        ],
        people=[
            ("Climber", [line("wants", "Wants to know in ten seconds whether this piece may be used.")]),
            ("Lead", [line("wants", "Wants to see that everybody has checked before the first one goes over.")]),
        ],
        features=[
            ("Check my gear", "Each piece has a number; good or out, before every job."),
            ("Take a piece out", "A piece that is out stays out for everybody."),
            ("Ready to go", "The lead sees who has checked, and gives the job free."),
        ],
        refused=[("Points for the fastest", "no game, somebody could die", ["ranking", "badges", "points", "leaderboard"])],
        rules=[
            ("Nobody goes over the edge before both slings, harness, helmet and both devices are checked.", "SCR-001 SCR-004"),
            ("A piece that was taken out never comes back.", "SCR-001 SCR-002 SCR-003"),
            ("Everything works without a net and is sent later.", "all"),
        ],
        things=[
            ("Piece", ["number on it", "what it is", "first day of use", "last check"], [("good", "A climber touches “Good”."), ("out", "A climber touches “Out”.")]),
            ("Job", ["place", "day", "who is on it"], [("checking", "The lead opens it."), ("free", "The lead touches “Go”.")]),
        ],
        look=_look(
            pick("Paint on steel", "Like numbers sprayed on gear", words=("WRD-004",), not_chosen=("Office blue",)),
            pick("Signal", "orange like our helmets", words=("WRD-005",)),
            _palette("Signal", "#F2F3F1", "#101312", "#C2410C", "#FFFFFF", "#22313A", "#FFFFFF", quiet="#4B5653"),
            pick("One piece at a time", "The piece fills the screen, two answers"),
            [said("must_work_for", "Thick gloves, rain on the glass, low sun.", "WRD-003"), guess("must_not_look_like", "an office form"), guess("pictures", "None but a photo of a damage.")],
            layout="focus", round_=0, density="calm",
        ),
        screens=[
            screen(1, "My gear today", climber, ["FTR-001"], [
                line("purpose", "May I hang on this?"),
                said("shows", "The number of the piece, so large that one can read it at arm's length in rain.", "WRD-003"),
                line("shows", "What it is, its age, the last check."),
                line("shows", "How many pieces are left."),
                line("action", "Marks it as good and shows the next piece.", case="Good", to="SCR-001"),
                line("action", "Asks why, then the piece is out for everybody.", case="Out", to="SCR-002"),
                line("action", "Reads the number with the camera.", case="Read the number", to="SCR-001"),
                line("special", "“This one was taken out on 3 May by Ingrid. Lay it aside.” Good is not there.", case="a piece that is out"),
                line("special", "“All 7 checked. Wait for the lead.”", case="the last piece"),
                line("special", "Everything works; “sent later” stands there.", case="no net"),
            ], place=1, start="first opening on a job"),
            screen(2, "Why is it out", climber, ["FTR-002"], [line("purpose", "What is broken?"), line("shows", "Five reasons and a photo."), line("action", "Takes it out for good.", case="Take it out", to="SCR-001")]),
            screen(3, "All pieces", climber, ["FTR-001", "FTR-002"], [line("purpose", "Where is number 214?"), line("shows", "Every piece by number, with good or out.")], place=2),
            screen(4, "Ready to go", lead, ["FTR-003"], [line("purpose", "Is everybody safe?"), line("shows", "Each person with checked or not checked."), line("action", "Gives the job free; it works only when all have checked.", case="Go", to="SCR-004")], place=1),
        ],
        path=[("SCR-001", "Touches Good"), ("SCR-001", "Touches Out"), ("SCR-002", "Touches Take it out")],
        words=[
            ("What is your idea?", "we do rope work in Bergen, bridges and dams. gear check before each job, on the phone not on wet paper"),
            ("Who uses it?", "fourteen of us, two leads"),
            ("Where?", "outside, gloves on, rain, one hand"),
            ("How should it look?", "like the numbers we spray on the gear"),
            ("Colours?", "orange like the helmets"),
        ],
    )  # fmt: skip


# ------------------------------------------------------------------- 5 something quiet for learning, Egypt: right to left
def one_verse() -> dict[str, Any]:
    reader = ["ROL-001"]
    return build(
        name="بيت الليلة",
        language="ar",
        app=[
            said("sentence", "Each night one old verse to learn by heart, before one sleeps.", "WRD-001"),
            said("place", "Alexandria, Egypt; for anybody who reads Arabic.", "WRD-001"),
            said("languages", "Arabic, written from right to left.", "WRD-001"),
            guess("money", "Nothing is paid."),
        ],
        who=[
            said("who", "People who loved poems at school and want them back.", "WRD-002"),
            guess("situation", "In bed, the lamp is off or low, both hands free, slowly, once a day for five minutes."),
            guess("wrong_today", "Poems stand in heavy books or between adverts on loud pages."),
        ],
        people=[("Reader", [line("wants", "Wants to fall asleep with one line in the head."), line("signs_in", "Nobody signs in; everything stays on this phone.")])],
        features=[
            ("Tonight's verse", "One verse, its words explained, read aloud slowly."),
            ("By heart", "Words go away one after the other until one says it alone."),
            ("What I know", "The verses one keeps, by poet."),
        ],
        refused=[("Counting days", "no streaks, no fire, sleep is not a race", ["streak", "daily goal", "days in a row"])],
        rules=[
            ("One verse a night; the next one comes the next evening at 20:00.", "SCR-001"),
            ("The verse always stands with all its vowel signs.", "SCR-001 SCR-002 SCR-003"),
        ],
        things=[("Verse", ["both halves with vowel signs", "poet and century", "words that need a note", "the voice"], [("new", "The evening comes."), ("known", "The reader touches “I know it”.")])],
        look=_look(
            pick("Paper by night", "A page beside a lamp, much empty space", words=("WRD-004",), not_chosen=("Golden ornament",)),
            pick("Ink and lamp", "no green and gold, everybody does that", words=("WRD-005",)),
            _palette("Ink and lamp", "#14161C", "#EDE6D8", "#E0A458", "#1A1204", "#3B4A6B", "#F2F2F2", card="#1B1E26", quiet="#A9A596"),
            pick("Only the verse", "Two lines and nothing else"),
            [said("must_not_look_like", "a religious app with ornaments", "WRD-005"), guess("pictures", "None. The letters are the picture."), guess("words", "Few and soft; it never praises.")],
            layout="focus", density="calm", dark=True,
        ),
        screens=[
            screen(1, "Tonight", reader, ["FTR-001"], [
                line("purpose", "What is the line of tonight?"),
                said("shows", "The verse, both halves, with all vowel signs, large.", "WRD-003"),
                line("shows", "Poet and century, small."),
                line("shows", "Words that need a note can be touched; the note stands at the word."),
                line("action", "A voice reads it slowly; the words light up as they are read.", case="Listen"),
                line("action", "Leads to learning.", case="Learn it", to="SCR-002"),
                line("special", "“The next one comes this evening.” Yesterday's verse stands there.", case="before 20:00"),
                line("special", "Everything but the voice works.", case="no internet"),
            ], place=1, start="first opening"),
            screen(2, "By heart", reader, ["FTR-002"], [line("purpose", "Can I say it alone?"), line("shows", "The verse with empty places, more each time."), line("action", "Shows the missing word.", case="Help me"), line("action", "Keeps it.", case="I know it", to="SCR-003")]),
            screen(3, "What I know", reader, ["FTR-003"], [line("purpose", "Which lines are mine?"), line("shows", "The verses by poet."), line("special", "“Your first verse waits.”", case="nothing yet")], place=2),
            screen(4, "The poet", reader, ["FTR-003"], [line("purpose", "Who wrote this?"), line("shows", "Name, century, city, three sentences.")]),
        ],
        path=[("SCR-001", "Touches Learn it"), ("SCR-002", "Touches I know it"), ("SCR-003", "Reads it")],
        words=[
            ("What is your idea?", "every night one verse of old Arabic poetry to learn before sleeping. I am from Alexandria"),
            ("For whom?", "for people like my mother, she knew hundreds"),
            ("What must be right?", "the tashkeel, all of it, and big letters"),
            ("How should it look?", "like a page beside a lamp, very empty"),
            ("Colours?", "not green and gold, everybody does that, it is not a mosque app"),
        ],
    )  # fmt: skip


FIVE = {
    "cellar-table": cellar_table,
    "loom-shop": loom_shop,
    "same-song": same_song,
    "rope-crew": rope_crew,
    "one-verse": one_verse,
}


def main(folder: str) -> int:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    for name, make in FIVE.items():
        path = out / f"{name}.json"
        path.write_text(json.dumps(make(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        sys.stdout.write(f"{path}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1]))
