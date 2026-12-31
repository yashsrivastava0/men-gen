#!/usr/bin/env python3
"""Writes book/records.json for the gym-classes STAND-IN build book (spec.book.v1).

Hand-written compact definitions below expand into the full records. Run:
    python3 make_book.py
It writes book/records.json next to this file. Nothing else is read or written.
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "book" / "records.json"
LANG = "en"
SCREENS = ["SCR-001", "SCR-002", "SCR-003", "SCR-004", "SCR-005", "SCR-006", "SCR-007", "SCR-008"]
MEMBER = ["ROL-001"]


# ---------- small builders (every key the schema asks for is always present) ----------


def line(i, text, topic=""):
    return {"id": i, "text": text, "topic": topic}


def rule(i, text, exceptions="", figures=(), screens=(), operations=(), example=None):
    ex = example or {"formula": "", "inputs": [], "expected": "", "text": ""}
    return {
        "id": i,
        "text": text,
        "exceptions": exceptions,
        "figures": list(figures),
        "screens": list(screens),
        "operations": list(operations),
        "people": list(MEMBER),
        "example": ex,
    }


def thing_field(
    owner, name, type_, means, required=True, many=False, choices=(), refers_to="", limits=""
):
    return {
        "id": f"{owner}.{name}",
        "name": name,
        "type": type_,
        "means": means,
        "required": required,
        "many": many,
        "choices": list(choices),
        "refers_to": refers_to,
        "unit": "",
        "limits": limits,
        "written_by": "",
        "seen_by": "",
        "formula": "",
        "example": "",
    }


def thing(i, name, label, means, how_many, whose, screens, fields, states=()):
    return {
        "id": i,
        "name": name,
        "label": label,
        "means": means,
        "how_many": how_many,
        "whose": whose,
        "screens": list(screens),
        "fields": fields,
        "states": list(states),
        "moves": [],
    }


def state(i, name, label, means, start=False, final=False):
    return {"id": i, "name": name, "label": label, "means": means, "start": start, "final": final}


def value(name, type_, required=True, ref="", means="", many=False, with_error=""):
    return {
        "name": name,
        "type": type_,
        "many": many,
        "required": required,
        "ref": ref,
        "means": means,
        "of": "",
        "with_error": with_error,
    }


def err(code, when, status):
    return {"code": code, "when": when, "status": status}


def op(i, name, method, path, does, sign_in, ins, outs, errors, screens, reloads=()):
    return {
        "id": i,
        "name": name,
        "method": method,
        "path": path,
        "does": does,
        "sign_in": sign_in,
        "who": list(MEMBER),
        "whose": "the member",
        "ins": ins,
        "outs": outs,
        "errors": errors,
        "second_call": "",
        "all_or_nothing": "",
        "paging": "none",
        "live": "",
        "reloads": list(reloads),
        "screens": list(screens),
    }


def snd(name, comes_from):
    return {"name": name, "comes_from": comes_from}


def fail(action_id, code, says, nxt, leads, kept="The screen stays as it is."):
    # "mode" names a mode of the screen; empty means every mode
    return {
        "id": f"{action_id}.{code}",
        "code": code,
        "mode": "",
        "kept": kept,
        "says": says,
        "next": nxt,
        "leads_to": leads,
    }


def act(
    i,
    label,
    does,
    leads,
    op_name="",
    sends=(),
    hands=(),
    fails=(),
    when=(),
    stands="",
    says="",
    reloads=(),
    empties=(),
    no_net="",
    back="",
    others=(),
):
    return {
        "id": i,
        "label": label,
        "does": does,
        "stands": stands,
        "works_when": [{"condition": c, "says_otherwise": s} for c, s in when],
        "operation": op_name,
        "sends": list(sends),
        "never": [],
        "second_press": "Pressing it again does nothing while it works.",
        "locked": "The button is grey while the call runs.",
        "danger": "",
        "changes": "",
        "says": says,
        "leads_to": leads,
        "hands_over": list(hands),
        "back_from_there": back,
        "reloads": list(reloads),
        "empties": list(empties),
        "failures": list(fails),
        "no_internet": no_net,
        "answer_lost": "The screen asks again; nothing is booked twice.",
        "others_see": "",
        "other_ways": list(others),
    }


def part(sid, key, what, says, sources=(), modes=(), missing="", longest="", rules=()):
    return {
        "id": f"{sid}.{key}",
        "what": what,
        "says": says,
        "sources": list(sources),
        "format": "text",
        "missing": missing,
        "longest": longest,
        "modes": list(modes),
        "in_place_of": "",
        "rules": list(rules),
    }


def inp(sid, key, label, type_, required, limits, starts, wrong):
    return {
        "id": f"{sid}.{key}",
        "label": label,
        "what": label,
        "type": type_,
        "required": required,
        "limits": limits,
        "starts_as": starts,
        "when_wrong": wrong,
        "kept": "The typed value stays until the screen is left.",
        "writes": "",
    }


def moment(sid, key, text, happens, says, can_do, question, leads):
    return {
        "id": f"{sid}.moment.{key}",
        "moment": text,
        "happens": happens,
        "says": says,
        "can_do": can_do,
        "question": question,
        "leads_to": leads,
    }


def book_test(sid, n, given, when, then, rules=()):
    return {
        "id": f"{sid}.test.{n}",
        "given": given,
        "when": when,
        "then": then,
        "rules": list(rules),
    }


def work(
    sid,
    job,
    first_question,
    kind,
    main,
    modes,
    parts,
    inputs,
    actions,
    moments,
    rules,
    tests,
    handover,
):
    return {
        "id": sid,
        "job": job,
        "first_question": first_question,
        "kind": kind,
        "main": main,
        "modes": [{"name": n, "when": w} for n, w in modes],
        "parts": parts,
        "inputs": inputs,
        "actions": actions,
        "moments": moments,
        "rules": list(rules),
        "handover": [line(f"{sid}.handover.{k}", t, "screen") for k, t in enumerate(handover, 1)],
        "reader_order": [p["id"] for p in parts],
        "for_everybody": [],
        "tests": tests,
        "still_open": [],
    }


def route(
    sid,
    name,
    path,
    needs,
    works_on,
    sign_in,
    opened_from,
    main_place=0,
    main_for=(),
    from_outside=(),
    not_allowed="",
    when_missing="",
    back="",
    after_leaving="",
):
    return {
        "id": sid,
        "name": name,
        "path": path,
        "needs": needs,
        "works_on": list(works_on),
        "who": list(MEMBER),
        "sign_in": sign_in,
        "not_allowed": not_allowed,
        "when_missing": when_missing,
        "back": back,
        "after_leaving": after_leaving,
        "opened_from": list(opened_from),
        "from_outside": list(from_outside),
        "main_place": main_place,
        "main_for": list(main_for),
    }


def need(name, type_, means, required=True):
    return {"name": name, "type": type_, "means": means, "required": required}


def zone(name, lo, hi, items):
    return {
        "name": name,
        "from_percent": lo,
        "to_percent": hi,
        "stays": True,
        "parts": [{"part": p, "component": c, "place": w} for p, c, w in items],
    }


def layout(sid, zones, bar, idea):
    return {
        "id": f"{sid}.layout.A",
        "name": "One column",
        "idea": idea,
        "recommended": True,
        "leads": "The screen's main button sits at the bottom, where the thumb reaches.",
        "grouping": "Title, then the facts, then the buttons.",
        "action_place": "bottom",
        "bar": bar,
        "thumb": "The main button is low on the screen.",
        "zones": zones,
        "moves": [],
        "moments": [],
        "small_phone": "The text wraps; the buttons keep their full width.",
        "large_text": "Lines grow and the buttons move down; nothing is cut.",
        "remembered_for": "The last filter stays until the app is closed.",
    }


BAR = "The four places at the bottom edge"
NOBAR = "none"

# ---------- things (data types) ----------

GYM = thing(
    "ENT-001",
    "GymClass",
    "Gym class",
    "One class at the gym: a day, a start time, a room and a number of places.",
    "14 in the week",
    "the gym",
    ["SCR-002", "SCR-003", "SCR-004"],
    [
        thing_field("ENT-001", "id", "id", "Unique code of the class.", refers_to=""),
        thing_field(
            "ENT-001",
            "name",
            "text",
            "The name of the class, like Morning Flow.",
            limits="2 to 40 letters",
        ),
        thing_field(
            "ENT-001",
            "kind",
            "choice",
            "What sort of class it is.",
            choices=["yoga", "strength", "cardio", "dance", "pilates"],
        ),
        thing_field(
            "ENT-001", "teacher_name", "text", "The name of the person who teaches the class."
        ),
        thing_field("ENT-001", "day", "date", "The day of the class."),
        thing_field("ENT-001", "starts_at", "time", "The start time, 24 hour clock, local time."),
        thing_field(
            "ENT-001", "length_minutes", "whole_number", "How long the class lasts, in minutes."
        ),
        thing_field("ENT-001", "room", "text", "The room the class is in."),
        thing_field("ENT-001", "capacity", "whole_number", "How many members the class holds."),
        thing_field("ENT-001", "booked_count", "whole_number", "How many places are booked now."),
        thing_field(
            "ENT-001", "waiting_count", "whole_number", "How many members are on the waiting list."
        ),
    ],
)

BOOKING = thing(
    "ENT-002",
    "Booking",
    "Booking",
    "One member's place in one class, or a place on that class's waiting list.",
    "one per member per class",
    "the member",
    ["SCR-004", "SCR-005", "SCR-006"],
    [
        thing_field("ENT-002", "id", "id", "Unique code of the booking."),
        thing_field(
            "ENT-002",
            "gym_class",
            "reference",
            "The class this booking is for.",
            refers_to="GymClass",
        ),
        thing_field("ENT-002", "member", "reference", "The member who booked.", refers_to="Member"),
        thing_field(
            "ENT-002",
            "state",
            "choice",
            "Whether the place is booked, waiting or cancelled.",
            choices=["booked", "waiting", "cancelled"],
        ),
        thing_field(
            "ENT-002",
            "waiting_place",
            "whole_number",
            "The place in the waiting list. Empty when booked.",
            required=False,
        ),
        thing_field("ENT-002", "booked_at", "moment", "When the member booked, in UTC."),
        thing_field(
            "ENT-002",
            "cancelled_at",
            "moment",
            "When the booking was cancelled. Empty while it stands.",
            required=False,
        ),
    ],
    [
        state("STA-001", "booked", "Booked", "The member has a place.", start=True),
        state("STA-002", "waiting", "Waiting", "The member is on the waiting list."),
        state("STA-003", "cancelled", "Cancelled", "The booking is cancelled.", final=True),
    ],
)

MEMBERT = thing(
    "ENT-003",
    "Member",
    "Member",
    "A person who signs in with an email address and books classes.",
    "one per account",
    "the member",
    ["SCR-001", "SCR-007", "SCR-008"],
    [
        thing_field("ENT-003", "id", "id", "Unique code of the member."),
        thing_field("ENT-003", "name", "text", "The name the member gave."),
        thing_field("ENT-003", "email", "email", "The address the member signs in with."),
        thing_field(
            "ENT-003",
            "plan_allowance",
            "whole_number",
            "Classes the member may book each calendar month.",
        ),
        thing_field("ENT-003", "joined_on", "date", "The day the member joined."),
        thing_field(
            "ENT-003",
            "reminder_evening",
            "yes_no",
            "Whether the evening reminder is on.",
            required=False,
        ),
        thing_field(
            "ENT-003",
            "waiting_alert",
            "yes_no",
            "Whether to be told when a waiting place opens.",
            required=False,
        ),
    ],
)

THINGS = [GYM, BOOKING, MEMBERT]

SHARED = [
    {
        "id": "SHD-01",
        "name": "me",
        "means": "The member who is signed in on this phone.",
        "kept": "until the member signs out",
        "written_by": ["SCR-001"],
        "read_by": ["SCR-002", "SCR-005", "SCR-007", "SCR-008"],
        "emptied_when": ["after “Sign out”: all of me"],
        "reload_after": ["after “Come in”: all of me, before the next screen is chosen"],
        "fields": [
            {
                "name": "member_id",
                "type": "id",
                "many": False,
                "means": "The member's code.",
                "refers_to": "Member",
                "choices": [],
            },
            {
                "name": "name",
                "type": "text",
                "many": False,
                "means": "The member's name.",
                "refers_to": "",
                "choices": [],
            },
            {
                "name": "plan_allowance",
                "type": "whole_number",
                "many": False,
                "means": "Classes a month.",
                "refers_to": "",
                "choices": [],
            },
        ],
    }
]

# ---------- calls (server operations) ----------

OPS = [
    op(
        "OP-001",
        "requestCode",
        "POST",
        "/sign-in/codes",
        "Sends a 6-digit sign-in code to the email address.",
        False,
        [value("email", "email", ref="Member.email")],
        [value("sent_to", "text")],
        [
            err("invalid_email", "the address is not a real address form", 400),
            err("too_many_codes", "more than 5 codes in 10 minutes", 429),
            err("server", "the server failed", 500),
        ],
        ["SCR-001"],
    ),
    op(
        "OP-002",
        "signIn",
        "POST",
        "/sign-in",
        "Checks the code and signs the member in on this phone.",
        False,
        [value("email", "email", ref="Member.email"), value("code", "text")],
        [
            value("member_id", "id", ref="Member.id"),
            value("name", "text"),
            value("plan_allowance", "whole_number"),
        ],
        [
            err("wrong_code", "the code is not the one sent", 401),
            err("code_expired", "the code is older than 10 minutes", 410),
            err("server", "the server failed", 500),
        ],
        ["SCR-001"],
    ),
    op(
        "OP-003",
        "listClasses",
        "GET",
        "/classes",
        "Gives the classes of the week, in time order, filtered by kind and day.",
        True,
        [
            value("week_start", "date", ref="GymClass.day"),
            value("kind", "choice", required=False),
            value("day", "choice", required=False),
        ],
        [value("classes", "GymClass", many=True, ref="GymClass.id")],
        [err("server", "the server failed", 500)],
        ["SCR-002"],
    ),
    op(
        "OP-004",
        "getClass",
        "GET",
        "/classes/{class_id}",
        "Gives one class, with the places left and the member's allowance left.",
        True,
        [value("class_id", "id", ref="GymClass.id")],
        [
            value("id", "id"),
            value("name", "text"),
            value("kind", "choice"),
            value("teacher_name", "text"),
            value("day", "date"),
            value("starts_at", "time"),
            value("length_minutes", "whole_number"),
            value("room", "text"),
            value("capacity", "whole_number"),
            value("booked_count", "whole_number"),
            value("waiting_count", "whole_number"),
            value("seats_left", "whole_number"),
            value("allowance_left", "whole_number"),
        ],
        [
            err("class_not_found", "no class has this code", 404),
            err("server", "the server failed", 500),
        ],
        ["SCR-003"],
    ),
    op(
        "OP-005",
        "bookClass",
        "POST",
        "/classes/{class_id}/bookings",
        "Books one place in a class, or a place on its waiting list when it is full.",
        True,
        [value("class_id", "id", ref="GymClass.id")],
        [
            value("booking_id", "id", ref="Booking.id"),
            value("state", "choice"),
            value("waiting_place", "whole_number", required=False),
        ],
        [
            err("no_allowance", "the member has used the classes of the month", 409),
            err("already_booked", "the member already has this class", 409),
            err("class_started", "the class has started", 409),
            err("server", "the server failed", 500),
        ],
        ["SCR-003", "SCR-004"],
    ),
    op(
        "OP-006",
        "getBooking",
        "GET",
        "/bookings/{booking_id}",
        "Gives one booking with its class.",
        True,
        [value("booking_id", "id", ref="Booking.id")],
        [
            value("state", "choice"),
            value("waiting_place", "whole_number", required=False),
            value("name", "text"),
            value("day", "date"),
            value("starts_at", "time"),
            value("room", "text"),
            value("teacher_name", "text"),
        ],
        [
            err("booking_not_found", "no booking has this code", 404),
            err("server", "the server failed", 500),
        ],
        ["SCR-004", "SCR-006"],
    ),
    op(
        "OP-007",
        "cancelBooking",
        "DELETE",
        "/bookings/{booking_id}",
        "Cancels a booking. A place on the waiting list is given to the next person.",
        True,
        [value("booking_id", "id", ref="Booking.id")],
        [value("state", "choice")],
        [
            err("booking_not_found", "no booking has this code", 404),
            err("already_cancelled", "the booking was cancelled before", 409),
            err("server", "the server failed", 500),
        ],
        ["SCR-006"],
    ),
    op(
        "OP-008",
        "listMyBookings",
        "GET",
        "/me/bookings",
        "Gives the member's bookings, booked ones first, then waiting ones, soonest first.",
        True,
        [],
        [value("bookings", "Booking", many=True, ref="Booking.id")],
        [err("server", "the server failed", 500)],
        ["SCR-005"],
    ),
    op(
        "OP-009",
        "getProfile",
        "GET",
        "/me",
        "Gives the member's name, email, allowance, classes booked this month and the settings.",
        True,
        [],
        [
            value("name", "text"),
            value("email", "email"),
            value("plan_allowance", "whole_number"),
            value("used_this_month", "whole_number"),
            value("allowance_left", "whole_number"),
            value("reminder_evening", "yes_no"),
            value("waiting_alert", "yes_no"),
        ],
        [err("server", "the server failed", 500)],
        ["SCR-007", "SCR-008"],
    ),
    op(
        "OP-010",
        "updateSettings",
        "PUT",
        "/me/settings",
        "Saves the two switches of the settings.",
        True,
        [
            value("reminder_evening", "yes_no", required=False),
            value("waiting_alert", "yes_no", required=False),
        ],
        [value("saved", "yes_no")],
        [err("server", "the server failed", 500)],
        ["SCR-008"],
    ),
]

# ---------- the eight screens ----------

S1, S2, S3, S4, S5, S6, S7, S8 = SCREENS

# SCR-001 Welcome: email, code, come in
s = S1
W_PARTS = [
    part(s, "title", "The app name and a short welcome.", "Welcome to Gym Classes"),
    part(
        s,
        "intro",
        "One line on what the app does.",
        "Book your place in this week's gym classes in a few taps.",
    ),
    part(s, "email_label", "The label of the email field.", "Your email address"),
    part(
        s,
        "code_note",
        "Shown once a code is sent.",
        "We sent a 6-digit code to this address. It is valid for 10 minutes.",
        modes=["code_sent"],
    ),
    part(
        s,
        "loading",
        "Shown while the code is sent or checked.",
        "Sending your code...",
        modes=["loading"],
    ),
    part(
        s,
        "error",
        "Shown when sending or checking fails for a reason that is not the code.",
        "Something went wrong. Check your connection and try again.",
        modes=["error"],
    ),
]
W_INPUTS = [
    inp(
        s,
        "email",
        "Email address",
        "email",
        True,
        "Up to 120 letters, with one @",
        "empty",
        "Says: Please type a valid email address, like name@example.com.",
    ),
    inp(
        s,
        "code",
        "6-digit code",
        "text",
        True,
        "Exactly 6 digits",
        "empty",
        "Says: That code is not right. Check the email and try again.",
    ),
]
W_ACTIONS = [
    act(
        f"{s}.send_code",
        "Send me a code",
        "Asks the server to send a sign-in code to the typed address.",
        s,
        op_name="requestCode",
        sends=[snd("email", "typed.email")],
        says="Code sent. Type it below.",
        when=[
            ("the email address is typed", "The button stays grey. Type your email address first.")
        ],
        fails=[
            fail(
                f"{s}.send_code",
                "invalid_email",
                "That email address does not look right.",
                "Type it again.",
                s,
            ),
            fail(
                f"{s}.send_code",
                "too_many_codes",
                "Too many codes were sent. Wait 10 minutes and try again.",
                "Wait, then try again.",
                s,
            ),
        ],
        no_net="Says: No internet. Try again when you are online.",
    ),
    act(
        f"{s}.come_in",
        "Come in",
        "Checks the code and signs the member in on this phone.",
        "SCR-002",
        op_name="signIn",
        sends=[snd("email", "typed.email"), snd("code", "typed.code")],
        when=[("six digits are typed", "The button stays grey until six digits are typed.")],
        fails=[
            fail(
                f"{s}.come_in",
                "wrong_code",
                "That code is not right. Check it and try again.",
                "Type the code again.",
                s,
            ),
            fail(
                f"{s}.come_in",
                "code_expired",
                "That code has run out. Send a new one.",
                "Press Send me a code.",
                s,
            ),
        ],
        reloads=["getProfile"],
    ),
]
W_MOMENTS = [
    moment(
        s,
        "new_phone",
        "the app opens on a phone that was never signed in",
        "The welcome screen shows with both fields empty.",
        "Welcome to Gym Classes",
        "Type the email address",
        "How do I come in?",
        s,
    )
]
W_TESTS = [
    book_test(
        s,
        1,
        "a phone that was never signed in",
        "the email address is typed and Send me a code is pressed",
        "the code field shows, and Come in works once six digits are typed",
        ["RUL-007"],
    )
]
WORKS = [
    work(
        s,
        "A new member learns what the app does, gives an email address and comes in.",
        "What is this, and how do I come in?",
        "start",
        True,
        [
            ("loading", "while the code is sent or checked"),
            ("code_sent", "a code was sent to the address"),
            ("error", "the code could not be sent or checked"),
        ],
        W_PARTS,
        W_INPUTS,
        W_ACTIONS,
        W_MOMENTS,
        ["RUL-007"],
        W_TESTS,
        ["The first screen a new member sees.", "Two steps: the email, then the code."],
    )
]
ROUTES = [
    route(
        s,
        "welcome",
        "/welcome",
        [],
        ["requestCode", "signIn"],
        "not_needed",
        ["SCR-005"],
        from_outside=["the app is opened while signed out"],
        after_leaving="The address stays on this phone until the member signs in.",
    )
]

# SCR-002 Week list
s = S2
WORKS.append(
    work(
        s,
        "A member sees this week's classes, filters them by kind and day, and opens one.",
        "Which classes are on this week, and which can I still get?",
        "list",
        True,
        [
            ("loading", "while the classes load"),
            ("empty", "no class matches the filters"),
            ("error", "the classes could not be loaded"),
        ],
        [
            part(s, "title", "The screen title.", "Classes this week"),
            part(
                s, "week", "The week the list shows.", "Week of {monday}", sources=["fixed.monday"]
            ),
            part(s, "kind_label", "The label of the kind filter.", "Kind"),
            part(s, "day_label", "The label of the day filter.", "Day"),
            part(
                s,
                "list",
                "The classes in time order. Each row: name, day and start time, room, and places left or Full.",
                "Each row shows the class name, the day and start time, the room, and the places left or Full.",
                sources=["listClasses.classes"],
            ),
            part(
                s,
                "loading",
                "Shown while the classes load.",
                "Loading the week...",
                modes=["loading"],
            ),
            part(
                s,
                "empty",
                "Shown when no class matches.",
                "No classes match. Try another kind or day.",
                modes=["empty"],
            ),
            part(
                s,
                "error",
                "Shown when the classes do not load.",
                "The classes did not load. Check your connection and try again.",
                modes=["error"],
            ),
        ],
        [
            inp(
                s,
                "kind",
                "Kind",
                "choice",
                False,
                "One of yoga, strength, cardio, dance, pilates, or All",
                "All",
                "Says: Pick one kind from the list.",
            ),
            inp(
                s,
                "day",
                "Day",
                "choice",
                False,
                "One of the seven days, or All",
                "All",
                "Says: Pick one day from the list.",
            ),
        ],
        [
            act(
                f"{s}.open_class",
                "Open class",
                "Opens the class the member taps.",
                "SCR-003",
                hands=["class_id"],
                stands="a row of the list",
            ),
            act(
                f"{s}.apply_filter",
                "Show these classes",
                "Asks for the classes that match the kind and day chosen.",
                s,
                op_name="listClasses",
                sends=[
                    snd("week_start", "fixed.monday"),
                    snd("kind", "typed.kind"),
                    snd("day", "typed.day"),
                ],
                says="Classes shown.",
            ),
        ],
        [
            moment(
                s,
                "full",
                "a class fills up while the list is open",
                "The row changes from places left to Full.",
                "Full",
                "Join the waiting list",
                "Is there still a place?",
                "SCR-003",
            )
        ],
        ["RUL-002"],
        [
            book_test(
                s,
                1,
                "fourteen classes this week",
                "Kind is set to yoga",
                "only the yoga classes show, in time order",
                ["RUL-002"],
            )
        ],
        ["Lists the week's classes.", "Filters keep their choice until the app closes."],
    )
)
ROUTES.append(
    route(
        s,
        "week",
        "/week",
        [],
        ["listClasses"],
        "needed",
        ["SCR-001"],
        main_place=1,
        main_for=MEMBER,
    )
)

# SCR-003 Class details
s = S3
WORKS.append(
    work(
        s,
        "A member reads one class, sees whether a place is left, and books it or joins the waiting list.",
        "Can I book this class, and what does it cost me?",
        "detail",
        False,
        [
            ("loading", "while the class loads"),
            ("full", "no place is left"),
            ("error", "the class could not be found"),
        ],
        [
            part(s, "title", "The class name.", "{name}", sources=["getClass.name"]),
            part(
                s,
                "when",
                "Day, start time and length.",
                "{day} at {starts_at}, {length_minutes} minutes",
                sources=["getClass.day", "getClass.starts_at", "getClass.length_minutes"],
            ),
            part(
                s,
                "where",
                "Room and teacher.",
                "{room} with {teacher_name}",
                sources=["getClass.room", "getClass.teacher_name"],
            ),
            part(
                s,
                "seats",
                "Places left.",
                "{seats_left} places left of {capacity}",
                sources=["getClass.seats_left", "getClass.capacity"],
            ),
            part(
                s,
                "waiting",
                "How many are waiting.",
                "{waiting_count} people on the waiting list",
                sources=["getClass.waiting_count"],
            ),
            part(
                s,
                "allowance",
                "The member's allowance left this month.",
                "You have {allowance_left} classes left this month.",
                sources=["getClass.allowance_left"],
                rules=["RUL-001"],
            ),
            part(
                s,
                "full_note",
                "Shown when the class is full.",
                "This class is full. Join the waiting list and you get the place if one opens.",
                modes=["full"],
            ),
            part(
                s,
                "loading",
                "Shown while the class loads.",
                "Loading the class...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the class is not found.",
                "This class could not be found. Go back and pick another.",
                modes=["error"],
            ),
        ],
        [],
        [
            act(
                f"{s}.book",
                "Book this class",
                "Books one place in this class for the member.",
                "SCR-004",
                op_name="bookClass",
                sends=[snd("class_id", "route.class_id")],
                hands=["booking_id"],
                stands="a full-width button at the bottom",
                when=[
                    (
                        "the class has a free place",
                        "Hidden. The Join the waiting list button shows instead.",
                    )
                ],
                fails=[
                    fail(
                        f"{s}.book",
                        "no_allowance",
                        "You have used all your classes for this month. Cancel one to book again.",
                        "See My bookings.",
                        "SCR-005",
                    ),
                    fail(
                        f"{s}.book",
                        "already_booked",
                        "You already have a place in this class.",
                        "See it in My bookings.",
                        "SCR-005",
                    ),
                    fail(
                        f"{s}.book",
                        "class_started",
                        "This class has already started.",
                        "Go back to the list.",
                        "SCR-002",
                    ),
                ],
            ),
            act(
                f"{s}.join_waiting",
                "Join the waiting list",
                "Puts the member on the waiting list of a full class.",
                "SCR-004",
                op_name="bookClass",
                sends=[snd("class_id", "route.class_id")],
                hands=["booking_id"],
                when=[("the class is full", "Hidden while places are free.")],
                fails=[
                    fail(
                        f"{s}.join_waiting",
                        "no_allowance",
                        "You have used all your classes for this month.",
                        "See My bookings.",
                        "SCR-005",
                    ),
                    fail(
                        f"{s}.join_waiting",
                        "already_booked",
                        "You already have a place in this class.",
                        "See it in My bookings.",
                        "SCR-005",
                    ),
                    fail(
                        f"{s}.join_waiting",
                        "class_started",
                        "This class has already started.",
                        "Go back to the list.",
                        "SCR-002",
                    ),
                ],
            ),
            act(f"{s}.back_to_list", "Back to classes", "Goes back to the week's list.", "SCR-002"),
        ],
        [
            moment(
                s,
                "last_place",
                "the last place goes while the member reads",
                "The places line shows 0 places left.",
                "This class is full now.",
                "Join the waiting list",
                "",
                s,
            )
        ],
        ["RUL-001", "RUL-002", "RUL-003", "RUL-005"],
        [
            book_test(
                s,
                1,
                "a class with four places left",
                "Book this class is pressed",
                "the booking confirmed screen opens",
                ["RUL-002"],
            )
        ],
        ["Shows one class and its places.", "The button depends on whether a place is left."],
    )
)
ROUTES.append(
    route(
        s,
        "class_details",
        "/classes/:class_id",
        [need("class_id", "id", "The class the member opened.")],
        ["getClass"],
        "needed",
        ["SCR-002"],
        not_allowed="A class that has started cannot be booked.",
        back="Back to the week's list.",
    )
)

# SCR-004 Booking confirmed
s = S4
WORKS.append(
    work(
        s,
        "A member sees that the place is booked, or that it is on the waiting list, and what to do next.",
        "Am I in, and what happens now?",
        "confirm",
        False,
        [
            ("loading", "while the booking loads"),
            ("booked", "the member has a place"),
            ("waiting", "the member is on the waiting list"),
            ("error", "the booking could not be found"),
        ],
        [
            part(
                s,
                "title_booked",
                "Title when the place is booked.",
                "You are booked in",
                modes=["booked"],
            ),
            part(
                s,
                "title_waiting",
                "Title when the member is on the waiting list.",
                "You are on the waiting list",
                modes=["waiting"],
            ),
            part(
                s,
                "class",
                "The class name and time.",
                "{name}, {day} at {starts_at}",
                sources=["getBooking.name", "getBooking.day", "getBooking.starts_at"],
            ),
            part(
                s,
                "where",
                "Room and teacher.",
                "{room} with {teacher_name}",
                sources=["getBooking.room", "getBooking.teacher_name"],
            ),
            part(
                s,
                "place",
                "The place on the waiting list.",
                "You are place {waiting_place} on the waiting list. We tell you if a place opens.",
                sources=["getBooking.waiting_place"],
                modes=["waiting"],
            ),
            part(
                s,
                "note",
                "The cancel rule in short.",
                "Cancel 2 hours or more before the class to get the class back in your allowance.",
            ),
            part(
                s,
                "loading",
                "Shown while the booking loads.",
                "Loading your booking...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the booking is not found.",
                "This booking could not be found. See My bookings for your classes.",
                modes=["error"],
            ),
        ],
        [],
        [
            act(
                f"{s}.see_bookings",
                "See my bookings",
                "Opens the list of the member's bookings.",
                "SCR-005",
                stands="a full-width button",
            ),
            act(
                f"{s}.back_to_classes",
                "Back to classes",
                "Goes back to the week's list.",
                "SCR-002",
            ),
        ],
        [],
        ["RUL-003", "RUL-004"],
        [
            book_test(
                s,
                1,
                "a booking that was just made",
                "the screen opens",
                "the class, the day and the time are shown",
                ["RUL-004"],
            )
        ],
        ["Confirms the booking or the waiting place."],
    )
)
ROUTES.append(
    route(
        s,
        "booking_confirmed",
        "/bookings/:booking_id/confirmed",
        [need("booking_id", "id", "The booking just made.")],
        ["getBooking"],
        "needed",
        ["SCR-003"],
        back="Back to the class.",
    )
)

# SCR-005 My bookings
s = S5
WORKS.append(
    work(
        s,
        "A member sees the classes they have booked and the ones they wait for, and opens one.",
        "Which classes am I in, and which am I waiting for?",
        "list",
        True,
        [
            ("loading", "while the bookings load"),
            ("empty", "the member has no bookings"),
            ("error", "the bookings could not be loaded"),
        ],
        [
            part(s, "title", "The screen title.", "My bookings"),
            part(
                s,
                "list",
                "Each row: class name, day and start time, and Booked or Waiting place number.",
                "Each row shows the class name, the day and start time, and Booked or Waiting place number.",
                sources=["listMyBookings.bookings"],
            ),
            part(
                s,
                "empty",
                "Shown when there is no booking.",
                "You have no bookings yet. Find a class for this week.",
                modes=["empty"],
            ),
            part(
                s,
                "loading",
                "Shown while the bookings load.",
                "Loading your bookings...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the bookings do not load.",
                "Your bookings did not load. Try again.",
                modes=["error"],
            ),
        ],
        [],
        [
            act(
                f"{s}.open_booking",
                "Open",
                "Opens the booking the member taps.",
                "SCR-006",
                hands=["booking_id"],
                stands="a row of the list",
            ),
            act(f"{s}.find_class", "Find a class", "Goes to this week's classes.", "SCR-002"),
        ],
        [],
        ["RUL-003"],
        [
            book_test(
                s,
                1,
                "two bookings and one waiting place",
                "the screen opens",
                "booked classes come first, then the waiting one",
                ["RUL-003"],
            )
        ],
        ["Lists the member's bookings."],
    )
)
ROUTES.append(
    route(
        s,
        "my_bookings",
        "/bookings",
        [],
        ["listMyBookings"],
        "needed",
        ["SCR-004", "SCR-006"],
        main_place=2,
        main_for=MEMBER,
    )
)

# SCR-006 Booking details and cancel
s = S6
WORKS.append(
    work(
        s,
        "A member sees one booking and can cancel it after a confirmation.",
        "Can I cancel this, and what do I lose?",
        "form",
        False,
        [
            ("loading", "while the booking loads"),
            ("waiting", "the member is on the waiting list"),
            ("confirm", "the cancel dialog is open"),
            ("error", "the booking could not be found"),
        ],
        [
            part(s, "title", "The class name.", "{name}", sources=["getBooking.name"]),
            part(
                s,
                "when",
                "Day, start time and room.",
                "{day} at {starts_at}, {room}",
                sources=["getBooking.day", "getBooking.starts_at", "getBooking.room"],
            ),
            part(
                s,
                "state",
                "The state of the booking.",
                "Status: {state}",
                sources=["getBooking.state"],
            ),
            part(
                s,
                "place",
                "The waiting place, when on the waiting list.",
                "You are place {waiting_place} on the waiting list.",
                sources=["getBooking.waiting_place"],
                modes=["waiting"],
            ),
            part(
                s,
                "late_note",
                "Warns about late cancelling.",
                "Cancelling less than 2 hours before the class does not give the class back to your allowance.",
                rules=["RUL-004"],
            ),
            part(s, "confirm_title", "Dialog title.", "Cancel this booking?", modes=["confirm"]),
            part(
                s,
                "confirm_text",
                "Dialog text.",
                "You can book the class again if a place is free.",
                modes=["confirm"],
            ),
            part(
                s,
                "loading",
                "Shown while the booking loads.",
                "Loading your booking...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the booking is not found.",
                "This booking could not be found.",
                modes=["error"],
            ),
        ],
        [],
        [
            act(
                f"{s}.ask_cancel",
                "Cancel booking",
                "Opens the confirm dialog.",
                s,
                hands=["booking_id"],
                stands="a button under the details",
            ),
            act(
                f"{s}.keep",
                "Keep booking",
                "Closes the dialog and keeps the booking.",
                s,
                hands=["booking_id"],
            ),
            act(
                f"{s}.confirm_cancel",
                "Yes, cancel",
                "Cancels the booking on the server.",
                "SCR-005",
                op_name="cancelBooking",
                sends=[snd("booking_id", "route.booking_id")],
                fails=[
                    fail(
                        f"{s}.confirm_cancel",
                        "booking_not_found",
                        "This booking could not be found. It may be gone already.",
                        "Go to My bookings.",
                        "SCR-005",
                    ),
                    fail(
                        f"{s}.confirm_cancel",
                        "already_cancelled",
                        "This booking was cancelled before.",
                        "Go to My bookings.",
                        "SCR-005",
                    ),
                ],
                says="Booking cancelled.",
            ),
            act(f"{s}.back", "Back to my bookings", "Goes back to the list.", "SCR-005"),
        ],
        [
            moment(
                s,
                "class_started",
                "the class starts while the dialog is open",
                "Cancel is no longer possible.",
                "This class has started. You cannot cancel it now.",
                "Close the dialog",
                "",
                s,
            )
        ],
        ["RUL-003", "RUL-004"],
        [
            book_test(
                s,
                1,
                "a booked class six hours away",
                "Yes, cancel is pressed",
                "the booking goes and the list shows again",
                ["RUL-004"],
            )
        ],
        ["Shows one booking and the cancel step."],
    )
)
ROUTES.append(
    route(
        s,
        "booking_details",
        "/bookings/:booking_id",
        [need("booking_id", "id", "The booking the member opened.")],
        ["getBooking", "cancelBooking"],
        "needed",
        ["SCR-005"],
        back="Back to my bookings.",
    )
)

# SCR-007 Profile
s = S7
WORKS.append(
    work(
        s,
        "A member sees their name, their monthly allowance and how many classes are left.",
        "How many classes can I still book this month?",
        "profile",
        True,
        [("loading", "while the profile loads"), ("error", "the profile could not be loaded")],
        [
            part(s, "title", "The screen title.", "Profile"),
            part(s, "name", "The member's name.", "{name}", sources=["getProfile.name"]),
            part(
                s, "email", "The member's email address.", "{email}", sources=["getProfile.email"]
            ),
            part(s, "plan_title", "Heading of the membership.", "Your membership"),
            part(
                s,
                "plan",
                "The monthly allowance.",
                "{plan_allowance} classes a month",
                sources=["getProfile.plan_allowance"],
            ),
            part(
                s,
                "used",
                "What is used and left.",
                "Used this month: {used_this_month}. Left: {allowance_left}.",
                sources=["getProfile.used_this_month", "getProfile.allowance_left"],
                rules=["RUL-001"],
            ),
            part(
                s,
                "rule",
                "The allowance rule in plain words.",
                "Classes left = your monthly classes minus the classes you booked this month. Waiting places do not count.",
                rules=["RUL-001"],
            ),
            part(
                s,
                "example",
                "A worked example.",
                "For example: 8 classes a month and 5 booked leaves 3.",
            ),
            part(
                s,
                "loading",
                "Shown while the profile loads.",
                "Loading your profile...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the profile does not load.",
                "Your profile did not load. Try again.",
                modes=["error"],
            ),
        ],
        [],
        [
            act(
                f"{s}.open_settings",
                "Settings",
                "Opens the settings.",
                "SCR-008",
                stands="a row under the membership",
            ),
            act(
                f"{s}.sign_out",
                "Sign out",
                "Clears the sign-in on this phone.",
                "SCR-001",
                empties=["me"],
            ),
        ],
        [],
        ["RUL-001"],
        [
            book_test(
                s,
                1,
                "eight a month and two booked",
                "the screen opens",
                "it says six classes left",
                ["RUL-001"],
            )
        ],
        ["Shows the member and the allowance."],
    )
)
ROUTES.append(
    route(
        s,
        "profile",
        "/profile",
        [],
        ["getProfile"],
        "needed",
        ["SCR-008"],
        main_place=3,
        main_for=MEMBER,
    )
)

# SCR-008 Settings
s = S8
WORKS.append(
    work(
        s,
        "A member turns two reminders on or off.",
        "Which reminders do I want?",
        "settings",
        True,
        [
            ("loading", "while the settings load"),
            ("saved", "the switches are saved"),
            ("error", "the switches did not save"),
        ],
        [
            part(s, "title", "The screen title.", "Settings"),
            part(
                s,
                "language",
                "Says the app has no language choice.",
                "The app is in English only. There is no language choice.",
            ),
            part(
                s,
                "reminder_label",
                "The label of the first switch.",
                "Remind me the evening before a class",
            ),
            part(
                s,
                "waiting_label",
                "The label of the second switch.",
                "Tell me when a place opens on my waiting list",
            ),
            part(s, "saved", "Shown after the switches save.", "Saved.", modes=["saved"]),
            part(
                s,
                "loading",
                "Shown while the settings load.",
                "Loading your settings...",
                modes=["loading"],
            ),
            part(
                s,
                "error",
                "Shown when the switches do not save.",
                "Your settings did not save. Try again.",
                modes=["error"],
            ),
        ],
        [
            inp(
                s,
                "reminder",
                "Evening reminder",
                "yes_no",
                True,
                "On or off",
                "the saved setting",
                "",
            ),
            inp(
                s,
                "waiting_alert",
                "Waiting list alert",
                "yes_no",
                True,
                "On or off",
                "the saved setting",
                "",
            ),
        ],
        [
            act(
                f"{s}.save_settings",
                "Save settings",
                "Saves both switches on the server.",
                s,
                op_name="updateSettings",
                sends=[
                    snd("reminder_evening", "typed.reminder"),
                    snd("waiting_alert", "typed.waiting_alert"),
                ],
                says="Saved.",
            ),
            act(f"{s}.back_to_profile", "Back to profile", "Goes back to the profile.", "SCR-007"),
        ],
        [],
        ["RUL-006"],
        [
            book_test(
                s,
                1,
                "reminder is on",
                "the switch is turned off and saved",
                "the saved message shows",
                ["RUL-006"],
            )
        ],
        ["Two switches. No language choice."],
    )
)
ROUTES.append(
    route(
        s,
        "settings",
        "/settings",
        [],
        ["getProfile", "updateSettings"],
        "needed",
        ["SCR-007"],
        main_place=4,
        main_for=MEMBER,
    )
)

# the welcome screen is reached from signing out on the profile
ROUTES[0]["opened_from"] = ["SCR-007"]

# ---------- rules ----------

RULES = [
    rule(
        "RUL-001",
        "Each member has a monthly class allowance. Classes left = the allowance minus the classes booked in that calendar month. Waiting places do not count.",
        "A cancelled class does not count.",
        ["classes left this month"],
        ["SCR-003", "SCR-007"],
        ["getClass", "getProfile", "bookClass"],
        {
            "formula": "allowance - booked",
            "inputs": ["allowance=8", "booked=5"],
            "expected": "3",
            "text": "8 classes a month and 5 booked leaves 3.",
        },
    ),
    rule(
        "RUL-002",
        "A class holds up to its capacity. A place is free while the booked count is below the capacity. When no place is free, the class offers the waiting list.",
        "",
        ["places left"],
        ["SCR-002", "SCR-003"],
        ["listClasses", "getClass"],
        {
            "formula": "capacity - booked",
            "inputs": ["capacity=12", "booked=12"],
            "expected": "0",
            "text": "12 places and 12 booked leaves no place, so the waiting list is offered.",
        },
    ),
    rule(
        "RUL-003",
        "A full class has a waiting list in the order of joining. When a booked member cancels, the first person on the waiting list gets the place and a message.",
        "A member cannot wait for a class they already have a place in.",
        [],
        ["SCR-003", "SCR-004", "SCR-005", "SCR-006"],
        ["bookClass", "cancelBooking"],
    ),
    rule(
        "RUL-004",
        "A member can cancel up to the start of the class. Cancelling 2 hours or more before the start gives the class back to the allowance. Later cancelling is allowed, but the class is not given back.",
        "",
        ["2 hours"],
        ["SCR-004", "SCR-006"],
        ["cancelBooking"],
    ),
    rule(
        "RUL-005",
        "A class cannot be booked once it has started.",
        "",
        [],
        ["SCR-003"],
        ["bookClass"],
    ),
    rule(
        "RUL-006",
        "Each member has two switches in Settings: the evening reminder and the waiting list alert. Nothing else is set there.",
        "",
        [],
        ["SCR-008"],
        ["updateSettings"],
    ),
    rule(
        "RUL-007",
        "A sign-in code is valid for 10 minutes. At most 5 codes are sent in 10 minutes to one address.",
        "",
        ["10 minutes"],
        ["SCR-001"],
        ["requestCode", "signIn"],
    ),
]

# ---------- messages, phone, journeys, everywhere ----------

MESSAGES = [
    {
        "id": "MSG-001",
        "when": "a place on the waiting list opens and the member is moved into the class",
        "to": ["ROL-001"],
        "to_whom": "the member who was waiting",
        "channel": "push",
        "text_key": "message.msg_001",
        "text": "A place opened in {class_name}. You are booked in.",
        "opens": "SCR-005",
        "with_values": ["getBooking.name"],
        "switch": "The alert switch in Settings must be on.",
        "if_refused": "The booking still stands; the member sees it in My bookings.",
    },
    {
        "id": "MSG-002",
        "when": "the evening before a booked class, when the reminder is on",
        "to": ["ROL-001"],
        "to_whom": "the booked member",
        "channel": "push",
        "text_key": "message.msg_002",
        "text": "{class_name} is tomorrow at {starts_at}. Your place is booked.",
        "opens": "SCR-006",
        "with_values": ["booking_id"],
        "switch": "The evening reminder must be on.",
        "if_refused": "Nothing is sent. The class still stands.",
    },
]

PHONE = [
    {
        "id": "PHN-01",
        "ability": "push_remote",
        "asked_when": "after the first booking, when the member turns a reminder on",
        "asks_with": "the phone's own question about notifications",
        "if_refused": "The reminders stay off. The app still works.",
        "iphone": "The usual notification question.",
        "android": "The usual notification question.",
        "expo_part": "expo-notifications",
        "screens": ["SCR-008"],
    }
]

EVERYWHERE = [
    line("EVW.failed", "Something went wrong on our side. Try again in a minute.", "server"),
    line("EVW.no_internet", "No internet. Try again when you are online.", "network"),
]

PATHS = [
    {
        "id": "FLW-001",
        "name": "First booking",
        "who": MEMBER,
        "starts": "SCR-001",
        "left_half_way": "The code is typed but not checked: the member can come back and type it.",
        "others_see": "Nothing: the app is for one member on one phone.",
        "done_when": [
            line(
                "FLW-001.done.1",
                "The member has a booking or a waiting place, and sees it in My bookings.",
                "done",
            )
        ],
        "steps": [
            {
                "screen": "SCR-001",
                "action": "SCR-001.send_code",
                "does": "Types the email and asks for a code.",
                "hands_over": "email",
                "worries": "No code arrives.",
            },
            {
                "screen": "SCR-001",
                "action": "SCR-001.come_in",
                "does": "Types the code and comes in.",
                "hands_over": "",
                "worries": "The code is wrong.",
            },
            {
                "screen": "SCR-002",
                "action": "SCR-002.open_class",
                "does": "Taps a class.",
                "hands_over": "class_id",
                "worries": "Full classes.",
            },
            {
                "screen": "SCR-003",
                "action": "SCR-003.book",
                "does": "Books the class.",
                "hands_over": "booking_id",
                "worries": "No allowance left.",
            },
            {
                "screen": "SCR-004",
                "action": "SCR-004.see_bookings",
                "does": "Sees the booking and goes to My bookings.",
                "hands_over": "",
                "worries": "",
            },
            {
                "screen": "SCR-005",
                "action": "",
                "does": "Sees the booking in the list.",
                "hands_over": "",
                "worries": "",
            },
        ],
        "branches": [
            {
                "id": "FLW-001.branch.1",
                "at": 3,
                "case": "The class is full.",
                "way_out": "The member joins the waiting list.",
                "leads_to": "SCR-004",
            }
        ],
    },
    {
        "id": "FLW-002",
        "name": "Cancel a booking",
        "who": MEMBER,
        "starts": "SCR-005",
        "left_half_way": "The dialog is open: nothing is cancelled until Yes, cancel.",
        "others_see": "Nothing.",
        "done_when": [line("FLW-002.done.1", "The booking is gone from My bookings.", "done")],
        "steps": [
            {
                "screen": "SCR-005",
                "action": "SCR-005.open_booking",
                "does": "Taps a booking.",
                "hands_over": "booking_id",
                "worries": "",
            },
            {
                "screen": "SCR-006",
                "action": "SCR-006.ask_cancel",
                "does": "Presses Cancel booking.",
                "hands_over": "",
                "worries": "Late cancelling.",
            },
            {
                "screen": "SCR-006",
                "action": "SCR-006.confirm_cancel",
                "does": "Presses Yes, cancel.",
                "hands_over": "",
                "worries": "",
            },
            {
                "screen": "SCR-005",
                "action": "",
                "does": "Sees the list without the booking.",
                "hands_over": "",
                "worries": "",
            },
        ],
        "branches": [
            {
                "id": "FLW-002.branch.1",
                "at": 2,
                "case": "The member changes their mind.",
                "way_out": "Keep booking closes the dialog.",
                "leads_to": "SCR-006",
            }
        ],
    },
]

# ---------- people, app, briefs, look, components, layouts ----------

PEOPLE = [
    {
        "id": "ROL-001",
        "name": "member",
        "first_screen": "SCR-001",
        "main_places": ["SCR-002", "SCR-005", "SCR-007", "SCR-008"],
        "lines": [],
    }
]

APP = [
    line("APP.name", "Gym Classes", "name"),
    line("APP.sentence", "Book your place in this week's gym classes.", "sentence"),
]

LOOK = {
    "number": 1,
    "name": "Clear bench",
    "idea": "A plain gym notice board: pale grey ground, white paper cards, one strong blue for the main button.",
    "recommended": True,
    "colours": [
        {
            "role": "ground",
            "light": "#F4F6F8",
            "dark": "#15181D",
            "used_for": "The screen behind everything.",
        },
        {
            "role": "card",
            "light": "#FFFFFF",
            "dark": "#1F242C",
            "used_for": "Cards, rows and dialogs.",
        },
        {"role": "text", "light": "#1B2230", "dark": "#EEF2F7", "used_for": "Main text."},
        {
            "role": "quiet_text",
            "light": "#4B5566",
            "dark": "#AEB7C6",
            "used_for": "Small notes and labels.",
        },
        {"role": "line", "light": "#D5DBE3", "dark": "#353C48", "used_for": "Thin dividers."},
        {"role": "main", "light": "#1A5FB4", "dark": "#7FB2FF", "used_for": "The main button."},
        {
            "role": "text_on_main",
            "light": "#FFFFFF",
            "dark": "#0B1220",
            "used_for": "Words on the main button.",
        },
        {"role": "second", "light": "#6B3FA0", "dark": "#C4A7FF", "used_for": "Waiting list tags."},
        {
            "role": "text_on_second",
            "light": "#FFFFFF",
            "dark": "#1A0F33",
            "used_for": "Words on a waiting list tag.",
        },
        {"role": "success", "light": "#1E7A3C", "dark": "#5FD08A", "used_for": "Booked and saved."},
        {
            "role": "text_on_success",
            "light": "#FFFFFF",
            "dark": "#0B1F12",
            "used_for": "Words on a booked tag.",
        },
        {"role": "warning", "light": "#8A5A00", "dark": "#F2B84B", "used_for": "Few places left."},
        {
            "role": "text_on_warning",
            "light": "#FFFFFF",
            "dark": "#241700",
            "used_for": "Words on a warning tag.",
        },
        {"role": "error", "light": "#B42318", "dark": "#FF8A80", "used_for": "Errors."},
        {
            "role": "text_on_error",
            "light": "#FFFFFF",
            "dark": "#2A0B09",
            "used_for": "Words on an error banner.",
        },
    ],
    "own_colours": [],
    "other_colours": [],
    "other_name": "",
    "shares": "",
    "mend": "",
    "first_sight": "Phone of 390 x 844.",
    "fonts": [
        {
            "name": "System text",
            "why": "The phone's own font: no font file needed.",
            "uses": [
                {
                    "role": "display",
                    "family": "Georgia",
                    "points": 28,
                    "weight": 700,
                    "line_height": 1.2,
                    "note": "The screen title.",
                },
                {
                    "role": "body",
                    "family": "system-ui",
                    "points": 17,
                    "weight": 400,
                    "line_height": 1.4,
                    "note": "Rows and sentences.",
                },
                {
                    "role": "label",
                    "family": "system-ui",
                    "points": 14,
                    "weight": 600,
                    "line_height": 1.3,
                    "note": "Labels and tags.",
                },
            ],
        }
    ],
    "shapes": "Rounded cards, 12 points",
    "corner_points": 12,
    "spacing": "8 point grid",
    "spacing_points": 8,
    "depth": "Flat, with a thin line",
    "icons": "The system's outline icons",
    "pictures": "None",
    "touch_feedback": "A light press shade",
    "sound": "None",
    "motion": [
        {
            "what": "A new list appears",
            "why": "Shows the list changed",
            "how_fast": "150 ms",
            "without_motion": "It appears at once.",
        }
    ],
    "parts": [
        {
            "component": "PrimaryButton",
            "looks": "Full width, main colour, words in white.",
            "states": "normal, pressed, grey",
        }
    ],
    "spoilers": [],
    "patterns": [],
}

COMPONENTS = [
    (
        "TitleBlock",
        "Shows the screen title and one line under it.",
        "A title in Georgia and an optional line.",
    ),
    ("TextField", "Takes one typed value.", "A label, the typed text and a message under it."),
    (
        "PrimaryButton",
        "Runs the main action of a screen.",
        "One label in white on the main colour.",
    ),
    (
        "SecondaryButton",
        "Runs a smaller action.",
        "One label in the main colour on the card colour.",
    ),
    ("ClassRow", "One class or booking in a list.", "Name, day and time, room, and a tag."),
    ("FilterChips", "Chooses a kind or a day.", "Small chips in a row; one is chosen."),
    ("StatusTag", "Shows Booked, Waiting, Full or a count of places.", "A small coloured tag."),
    (
        "PlaceBar",
        "Leads to the four places of the app.",
        "Four places in a fixed order, each with a sign and a word.",
    ),
    ("Toggle", "An on and off switch.", "A label and a switch."),
    (
        "Banner",
        "Shows a message about loading, saving or an error.",
        "One line of text on a coloured strip.",
    ),
    ("InfoCard", "A card with facts or one rule.", "Label and value pairs on the card colour."),
    ("ConfirmDialog", "Asks one yes or no question.", "A question, a short line and two buttons."),
    (
        "KeyFacts",
        "Shows label and value pairs in a column.",
        "Labels in the quiet colour, values in the text colour.",
    ),
    ("EmptyNote", "Explains that a list is empty and what to do.", "One sentence and one button."),
]
COMPONENT_NAMES = [c[0] for c in COMPONENTS]

# ---------- layouts, components, briefs, look per screen (generated from the works above) ----------

TOP_KEYS = ("title",)
BAR_SCREENS = {S2, S5, S7, S8}
MODE_KEYS = ("loading", "error", "empty")


def part_component(p):
    key = p["id"].split(".", 1)[1]
    if key.startswith(TOP_KEYS):
        return "TitleBlock"
    if key == "list":
        return "ClassRow"
    if key == "empty":
        return "EmptyNote"
    if any(m in p["modes"] for m in MODE_KEYS):
        return "Banner"
    if key in ("saved",):
        return "Banner"
    return "InfoCard"


def action_component(a, index):
    if not a["operation"] and index > 0:
        return "SecondaryButton"
    return "PrimaryButton" if index == 0 else "SecondaryButton"


SCREEN_LOOKS = []
USED = {c: [] for c in COMPONENT_NAMES}
for w in WORKS:
    sid = w["id"]
    top, middle, bottom = [], [], []
    for p in w["parts"]:
        target = top if part_component(p) == "TitleBlock" else middle
        target.append((p["id"], part_component(p), "top" if target is top else "middle"))
    for i in w["inputs"]:
        comp = (
            "Toggle"
            if i["type"] == "yes_no"
            else "FilterChips"
            if i["type"] == "choice"
            else "TextField"
        )
        middle.append((i["id"], comp, "middle"))
    for n, a in enumerate(w["actions"]):
        bottom.append((a["id"], action_component(a, n), "bottom"))
    zones = [
        zone("top", 0, 18, top),
        zone("middle", 18, 82, middle),
        zone("bottom", 82, 100, bottom),
    ]
    if sid in BAR_SCREENS:
        zones[2]["parts"].append({"part": "", "component": "PlaceBar", "place": "bottom edge"})
    used = sorted({c for z in zones for p in z["parts"] for c in [p["component"]]})
    for c in used:
        if sid not in USED[c]:
            USED[c].append(sid)
    bar = BAR if sid in BAR_SCREENS else NOBAR
    SCREEN_LOOKS.append(
        {
            "id": sid,
            "came_for": w["job"],
            "layouts": [
                layout(
                    sid, zones, bar, "Title at the top, facts in the middle, buttons at the bottom."
                )
            ],
            "same_in_all": [],
        }
    )

COMPONENT_RECS = []
for k, (name, job, holds) in enumerate(COMPONENTS, 1):
    COMPONENT_RECS.append(
        {
            "id": f"CMP-{k:02d}",
            "name": name,
            "job": job,
            "holds": holds,
            "states": ["normal"],
            "used_on": USED[name],
            "reader": "Looks the same on every screen where it is used.",
        }
    )

BRIEFS = []
FAMILY = {
    S1: ("Welcome", "start", "auth"),
    S2: ("Classes this week", "list", "list"),
    S3: ("Class details", "detail", "detail"),
    S4: ("Booking confirmed", "confirm", "confirm"),
    S5: ("My bookings", "list", "list"),
    S6: ("Booking details", "form", "form"),
    S7: ("Profile", "profile", "profile"),
    S8: ("Settings", "settings", "settings"),
}
for w in WORKS:
    name, kind, family = FAMILY[w["id"]]
    BRIEFS.append(
        {
            "id": w["id"],
            "name": name,
            "main": w["main"],
            "kind": kind,
            "family": family,
            "rules": w["rules"],
        }
    )

PATTERNS = [
    {
        "id": "PAT-01",
        "topic": "bar",
        "name": "Four places",
        "how": "The bottom edge shows Classes, My bookings, Profile and Settings, in this order, each with a sign and a word.",
        "for_looks": [1],
    }
]

WORDS = []
ROUTE_NAMES = {r["id"]: r["name"] for r in ROUTES}


def word(where, text, suffix=""):
    sid, rest = where.split(".", 1)
    WORDS.append(
        {
            "key": f"{ROUTE_NAMES[sid]}.{rest}{suffix}",
            "language": LANG,
            "text": text,
            "where": where,
        }
    )


for w in WORKS:
    for p in w["parts"]:
        word(p["id"], p["says"])
    for i in w["inputs"]:
        word(i["id"], i["label"], ".label")
    for a in w["actions"]:
        word(a["id"], a["label"])
        for f in a["failures"]:
            word(f["id"], f["says"])

# ---------- demo rows (pretend data) ----------

CLASSES = [
    # id, name, kind, teacher, day, start, minutes, room, capacity, booked, waiting
    (
        "CLS-01",
        "Morning Flow",
        "yoga",
        "Priya Nair",
        "2027-01-04",
        "07:00",
        45,
        "Studio A",
        12,
        9,
        0,
    ),
    (
        "CLS-02",
        "Lunch Lift",
        "strength",
        "Tom Becker",
        "2027-01-04",
        "12:15",
        40,
        "Weights Room",
        10,
        10,
        2,
    ),
    (
        "CLS-03",
        "Evening Spin",
        "cardio",
        "Maya Ross",
        "2027-01-05",
        "18:30",
        45,
        "Bike Room",
        14,
        12,
        0,
    ),
    (
        "CLS-04",
        "Core and Stretch",
        "pilates",
        "Elena Ruiz",
        "2027-01-05",
        "07:30",
        50,
        "Studio B",
        10,
        4,
        0,
    ),
    (
        "CLS-05",
        "Dance Party",
        "dance",
        "Leo Park",
        "2027-01-06",
        "19:00",
        60,
        "Studio A",
        20,
        15,
        0,
    ),
    (
        "CLS-06",
        "Strength Basics",
        "strength",
        "Tom Becker",
        "2027-01-06",
        "06:45",
        45,
        "Weights Room",
        10,
        6,
        0,
    ),
    (
        "CLS-07",
        "Power Yoga",
        "yoga",
        "Priya Nair",
        "2027-01-07",
        "18:00",
        60,
        "Studio A",
        12,
        11,
        0,
    ),
    (
        "CLS-08",
        "Interval Run",
        "cardio",
        "Maya Ross",
        "2027-01-07",
        "07:00",
        30,
        "Bike Room",
        14,
        8,
        0,
    ),
    (
        "CLS-09",
        "Pilates Plus",
        "pilates",
        "Elena Ruiz",
        "2027-01-08",
        "12:00",
        50,
        "Studio B",
        10,
        7,
        0,
    ),
    (
        "CLS-10",
        "Friday Dance",
        "dance",
        "Leo Park",
        "2027-01-08",
        "18:45",
        60,
        "Studio A",
        20,
        18,
        0,
    ),
    ("CLS-11", "Long Yoga", "yoga", "Priya Nair", "2027-01-09", "09:00", 75, "Studio A", 12, 3, 0),
    (
        "CLS-12",
        "Kettlebell Saturday",
        "strength",
        "Tom Becker",
        "2027-01-09",
        "11:00",
        45,
        "Weights Room",
        10,
        10,
        1,
    ),
    (
        "CLS-13",
        "Sunday Stretch",
        "pilates",
        "Elena Ruiz",
        "2027-01-10",
        "10:00",
        45,
        "Studio B",
        10,
        2,
        0,
    ),
    (
        "CLS-14",
        "Sunday Cycle",
        "cardio",
        "Maya Ross",
        "2027-01-10",
        "16:00",
        45,
        "Bike Room",
        14,
        13,
        0,
    ),
]
PRETEND = []
for cid, name, kind, teacher, day, start, minutes, room, cap, booked, wait in CLASSES:
    PRETEND.append(
        {
            "thing": "GymClass",
            "set": "typical",
            "values": {
                "id": cid,
                "name": name,
                "kind": kind,
                "teacher_name": teacher,
                "day": day,
                "starts_at": start,
                "length_minutes": minutes,
                "room": room,
                "capacity": cap,
                "booked_count": booked,
                "waiting_count": wait,
            },
        }
    )
PRETEND.append(
    {
        "thing": "Member",
        "set": "typical",
        "values": {
            "id": "MEM-001",
            "name": "Jordan Lee",
            "email": "jordan.lee@example.com",
            "plan_allowance": 8,
            "joined_on": "2026-11-02",
            "reminder_evening": True,
            "waiting_alert": True,
        },
    }
)
BOOKINGS = [
    ("BKG-001", "CLS-01", "booked", None, "2026-12-28T18:20:00Z"),
    ("BKG-002", "CLS-03", "booked", None, "2026-12-29T09:05:00Z"),
    ("BKG-003", "CLS-02", "waiting", 2, "2026-12-30T07:40:00Z"),
]
for bid, cid, state_, place, booked_at in BOOKINGS:
    PRETEND.append(
        {
            "thing": "Booking",
            "set": "typical",
            "values": {
                "id": bid,
                "gym_class": cid,
                "member": "MEM-001",
                "state": state_,
                "waiting_place": place,
                "booked_at": booked_at,
                "cancelled_at": None,
            },
        }
    )

RECIPES = [
    {
        "thing": "GymClass",
        "more": "Add a class of the week: a new id, a day from the seven days, a start time, a room and a teacher.",
        "empty": "The week shows No classes match.",
    },
    {
        "thing": "Booking",
        "more": "Add a booking for MEM-001: a class with places left, state booked, or a class that is full with a waiting place.",
        "empty": "My bookings shows You have no bookings yet.",
    },
    {
        "thing": "Member",
        "more": "Add a member with a name, an address and a monthly allowance.",
        "empty": "Profile shows Loading your profile first, then the name.",
    },
]

CHARACTER = {
    "in_short": "Gym Classes is a calm, plain booking app. It shows this week's classes and lets a member book one place or join a waiting list.",
    "answers": [],
    "world": "A gym's own timetable, on a phone.",
    "must_hold": [
        "Words are plain and short.",
        "Every number of places is shown as a count.",
        "Cancelling is always one confirm away.",
    ],
    "must_not": [
        "No payment, no coach role, no language choice.",
        "No words that blame the member.",
    ],
}

PAGE = {
    "in_short": "A booking app for gym classes: see the week, book a place, join a waiting list, cancel, and see the monthly allowance.",
    "will_be_built": [
        "Sign in with an email code.",
        "See this week's classes, filter them, open one, book or join the waiting list.",
        "See My bookings, open one and cancel it after a confirmation.",
        "See the profile with the monthly allowance and a short settings screen.",
    ],
    "differs": [],
    "looks": ["A clear bench look: pale grey, white cards, one blue main button."],
    "research_note": "Written by hand as a stand-in. Not written by the Spec agent.",
}

for m in MESSAGES:
    WORDS.append({"key": m["text_key"], "language": LANG, "text": m["text"], "where": m["id"]})

START = """# Build book: Gym Classes

**STAND-IN:** the texts of this book were written by hand for a test, not by the Spec agent.

This book says what to build: eight screens, three kinds of data, ten server calls, seven rules and two journeys.
The foundation gives every screen these: the bar at the bottom, the text fields, the buttons, the banners for loading and errors.
Every name a screen needs is written in records.json; nothing here names a runtime call.
"""


# ---------- write ----------

BOOK = {
    "schema": "spec.book.v1",
    "meta": {
        "name": "Gym Classes",
        "language": LANG,
        "languages": [LANG],
        "size": "small",
        "research": "none",
        "only": [],
        "label": "STAND-IN",
        "chosen_look": 1,
        "look_chosen_by": "recommended",
    },
    "lines": [],
    "not_needed": [],
    "refused": [],
    "decisions": [],
    "names": [],
    "name_requests": [],
    "ideas": [],
    "research": [],
    "page": PAGE,
    "app": APP,
    "people": PEOPLE,
    "open_points": [],
    "offers": [],
    "things": THINGS,
    "routes": ROUTES,
    "shared": SHARED,
    "operations": OPS,
    "rules": RULES,
    "everywhere": EVERYWHERE,
    "phone": PHONE,
    "messages": MESSAGES,
    "paths": PATHS,
    "briefs": BRIEFS,
    "works": WORKS,
    "pretend": PRETEND,
    "recipes": RECIPES,
    "character": CHARACTER,
    "looks": [LOOK],
    "patterns": PATTERNS,
    "components": COMPONENT_RECS,
    "screen_looks": SCREEN_LOOKS,
    "words": WORDS,
    "flags": [],
}


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(BOOK, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (OUT.parent / "START.md").write_text(START, encoding="utf-8")
    sys.stdout.write(
        f"wrote {OUT} screens={len(WORKS)} things={len(THINGS)} calls={len(OPS)} rules={len(RULES)} "
        f"pretend={len(PRETEND)} words={len(WORDS)}\n"
    )


if __name__ == "__main__":
    main()
