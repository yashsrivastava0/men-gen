#!/usr/bin/env python3
"""Cuts the sign-in out of the gym book: a STAND-IN book (spec.book.v1) of two screens, to try sign-in by code alone.

Welcome (ask for a code, type it, come in) and Profile (who is signed in, sign out), with the calls requestCode, signIn and
getProfile. Run from anywhere: python3 make_book.py. It writes book/records.json and book/START.md next to this file.
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
GYM = HERE.parents[1] / "stand-in-2026-12-31" / "gym-classes" / "book" / "records.json"
SCREENS = {"SCR-001", "SCR-007"}
CALLS = {"requestCode", "signIn", "getProfile"}
GONE_OUTS = {"used_this_month", "allowance_left", "reminder_evening", "waiting_alert"}
GONE_FIELDS = {"reminder_evening", "waiting_alert"}
GONE_PARTS = {"SCR-007.used", "SCR-007.rule", "SCR-007.example", "SCR-007.open_settings"}
START = """# Build book: Sign in by code

**STAND-IN:** cut out of the hand-written gym book for a test, not written by the Spec agent.

This book says what to build: two screens, one kind of data, three server calls, one rule and two journeys.
The foundation gives every screen these: the text fields, the buttons, the banners for loading and errors.
Every name a screen needs is written in records.json; nothing here names a runtime call.
"""


def main():
    book = json.loads(GYM.read_text(encoding="utf-8"))

    def keep(key, ok):
        book[key] = [x for x in book[key] if ok(x)]

    for key in ("routes", "works", "briefs", "screen_looks"):
        keep(key, lambda x: x["id"] in SCREENS)
    keep("operations", lambda o: o["name"] in CALLS)
    keep("things", lambda t: t["name"] == "Member")
    keep("pretend", lambda p: p["thing"] == "Member")
    keep("recipes", lambda p: p["thing"] == "Member")
    keep("rules", lambda r: r["id"] == "RUL-007")
    book["phone"], book["messages"], book["patterns"] = [], [], []
    keep("words", lambda w: w["where"][:7] in SCREENS and w["where"] not in GONE_PARTS)

    book["meta"]["name"] = "Sign in by code"
    book["app"] = [
        {"id": "APP.name", "text": "Sign in by code", "topic": "name"},
        {"id": "APP.sentence", "text": "Come in with a code from your email.", "topic": "sentence"},
    ]
    book["page"]["in_short"] = (
        "Two screens: come in with a code sent by email, and see who is signed in."
    )
    book["page"]["will_be_built"] = [
        "Sign in with an email code.",
        "See your own profile and sign out.",
    ]
    book["character"]["in_short"] = (
        "A calm, plain app that lets a member in with a code from their email."
    )
    book["character"]["must_hold"] = ["Words are plain and short."]
    for word in book["words"]:
        word["text"] = word["text"].replace("Welcome to Gym Classes", "Welcome")
        word["text"] = word["text"].replace(
            "Book your place in this week's gym classes in a few taps.",
            "Come in with a code from your email.",
        )

    book["people"][0]["main_places"] = []
    for thing in book["things"]:
        thing["screens"] = sorted(SCREENS)
        thing["fields"] = [f for f in thing["fields"] if f["name"] not in GONE_FIELDS]
    for row in book["pretend"]:
        row["values"] = {k: v for k, v in row["values"].items() if k not in GONE_FIELDS}
    for call in book["operations"]:
        call["outs"] = [o for o in call["outs"] if o["name"] not in GONE_OUTS]
        call["screens"] = [s for s in call["screens"] if s in SCREENS]
        if call["name"] == "getProfile":
            call["does"] = "Gives the member's name, email and monthly allowance."
    for shared in book["shared"]:
        shared["read_by"] = [s for s in shared["read_by"] if s in SCREENS]
    for rule in book["rules"]:
        rule["screens"] = [s for s in rule["screens"] if s in SCREENS]
    for route in book["routes"]:
        route["main_place"], route["main_for"] = 0, []
        route["opened_from"] = [s for s in route["opened_from"] if s in SCREENS]
        if route["id"] == "SCR-007":
            route["opened_from"] = ["SCR-001"]

    for brief in book["briefs"]:
        brief["rules"] = [r for r in brief["rules"] if r == "RUL-007"]
    for work in book["works"]:
        work["rules"] = [r for r in work["rules"] if r == "RUL-007"]
        work["parts"] = [p for p in work["parts"] if p["id"] not in GONE_PARTS]
        for part in work["parts"]:
            part["rules"] = []
            part["says"] = (
                part["says"]
                .replace("Welcome to Gym Classes", "Welcome")
                .replace(
                    "Book your place in this week's gym classes in a few taps.",
                    "Come in with a code from your email.",
                )
            )
        work["reader_order"] = [p for p in work["reader_order"] if p not in GONE_PARTS]
        work["actions"] = [a for a in work["actions"] if a["id"] not in GONE_PARTS]
        for action in work["actions"]:
            action["answer_lost"] = "The screen asks again; nothing is done twice."
            if action["leads_to"] == "SCR-002":
                action["leads_to"] = "SCR-007"
        for moment in work["moments"]:
            moment["says"] = moment["says"].replace("Welcome to Gym Classes", "Welcome")
        if work["id"] == "SCR-007":
            work["job"] = (
                "A member sees their name, address and monthly allowance, and can sign out."
            )
            work["first_question"] = "Am I signed in, and as whom?"
            work["tests"] = [
                {
                    "id": "SCR-007.test.1",
                    "given": "Jordan Lee is signed in",
                    "when": "the screen opens",
                    "then": "it says Jordan Lee and 8 classes a month",
                    "rules": [],
                }
            ]
            work["handover"] = [
                {"id": "SCR-007.handover.1", "text": "Shows the member.", "topic": "screen"}
            ]
    jobs = {w["id"]: w["job"] for w in book["works"]}
    used = set()
    for look in book["screen_looks"]:
        look["came_for"] = jobs[look["id"]]
        for layout in look["layouts"]:
            layout["bar"] = "none"
            layout["remembered_for"] = "It is plain and short."
            for zone in layout["zones"]:
                zone["parts"] = [
                    p
                    for p in zone["parts"]
                    if p["component"] != "PlaceBar" and p["part"] not in GONE_PARTS
                ]
                used |= {p["component"] for p in zone["parts"]}
    # a second layout, so that switching the layout of a screen can be tried here too
    first = next(x for x in book["screen_looks"] if x["id"] == "SCR-007")["layouts"]
    zones = {z["name"]: z["parts"] for z in first[0]["zones"]}
    first.append(
        {
            **first[0],
            "id": "SCR-007.layout.B",
            "name": "Sign out first",
            "idea": "The button stands right under the title, the facts below it in one wide card.",
            "recommended": False,
            "leads": "Sign out is at the top, beside the title.",
            "grouping": "Title and button, then all facts in one card.",
            "action_place": "top",
            "thumb": "The button is high on the screen: it is rarely needed.",
            "zones": [
                zone_of(
                    "top", 0, 30, [{**p, "place": "top"} for p in zones["top"] + zones["bottom"]]
                ),
                zone_of("middle", 30, 100, zones["middle"]),
            ],
        }
    )
    for part in book["components"]:
        part["used_on"] = [s for s in part["used_on"] if s in SCREENS]
    keep("components", lambda c: c["name"] in used)

    book["paths"] = [
        {
            "id": "FLW-001",
            "name": "Come in",
            "who": ["ROL-001"],
            "starts": "SCR-001",
            "left_half_way": "The code is typed but not checked: the member can come back and type it.",
            "others_see": "Nothing.",
            "done_when": [
                {
                    "id": "FLW-001.done.1",
                    "text": "The member sees their own profile.",
                    "topic": "done",
                }
            ],
            "steps": [
                step(
                    "SCR-001",
                    "SCR-001.send_code",
                    "Types the email and asks for a code.",
                    "No code arrives.",
                ),
                step(
                    "SCR-001",
                    "SCR-001.come_in",
                    "Types the code and comes in.",
                    "The code is wrong.",
                ),
                step("SCR-007", "", "Sees their name and address."),
            ],
            "branches": [],
        },
        {
            "id": "FLW-002",
            "name": "Sign out",
            "who": ["ROL-001"],
            "starts": "SCR-007",
            "left_half_way": "Nothing is lost.",
            "others_see": "Nothing.",
            "done_when": [
                {"id": "FLW-002.done.1", "text": "The welcome screen is back.", "topic": "done"}
            ],
            "steps": [
                step("SCR-007", "SCR-007.sign_out", "Signs out."),
                step("SCR-001", "", "Sees the welcome screen."),
            ],
            "branches": [],
        },
    ]
    out = HERE / "book"
    out.mkdir(exist_ok=True)
    (out / "records.json").write_text(
        json.dumps(book, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (out / "START.md").write_text(START, encoding="utf-8")
    sys.stdout.write(f"wrote {out} screens={len(book['works'])} calls={len(book['operations'])}\n")


def zone_of(name, start, end, parts):
    return {"name": name, "from_percent": start, "to_percent": end, "stays": True, "parts": parts}


def step(screen, action, does, worries=""):
    return {"screen": screen, "action": action, "does": does, "hands_over": "", "worries": worries}


if __name__ == "__main__":
    main()
