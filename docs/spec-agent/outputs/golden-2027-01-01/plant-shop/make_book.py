#!/usr/bin/env python3
"""Writes the plant-shop golden input, a STAND-IN build book (spec.book.v1).

Compact definitions below expand into the full records. Run from anywhere:
    python3 make_book.py
It writes book/records.json and book/START.md next to this file. Nothing else is read or written.
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "book" / "records.json"
LANG = "en"
CUSTOMER, STAFF = "ROL-001", "ROL-002"
BUYER = [CUSTOMER]
SHOPKEEPER = [STAFF]
ANYONE = [CUSTOMER, STAFF]
S1, S2, S3, S4, S5, S6, S7, S8, S9, S10 = [f"SCR-{n:03d}" for n in range(1, 11)]


# ---------- small builders (every key the schema asks for is always present) ----------


def line(i, text, topic=""):
    return {"id": i, "text": text, "topic": topic}


def thing_field(owner, name, type_, means, required=True, choices=(), refers_to="", limits=""):
    return {
        "id": f"{owner}.{name}",
        "name": name,
        "type": type_,
        "means": means,
        "required": required,
        "many": False,
        "choices": list(choices),
        "refers_to": refers_to,
        "unit": "",
        "limits": limits,
        "written_by": "",
        "seen_by": "",
        "formula": "",
        "example": "",
    }


def thing(i, name, label, means, how_many, whose, screens, fields, states=(), moves=()):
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
        "moves": list(moves),
    }


def state(i, name, label, means, start=False, final=False):
    return {"id": i, "name": name, "label": label, "means": means, "start": start, "final": final}


def move(i, frm, to, others_see, message=""):
    return {
        "id": i,
        "frm": frm,
        "to": to,
        "who": "staff",
        "by": "moveOrder",
        "others_see": others_see,
        "message": message,
    }


def value(name, type_, required=True, ref="", means="", many=False, of=""):
    return {
        "name": name,
        "type": type_,
        "many": many,
        "required": required,
        "ref": ref,
        "means": means,
        "of": of,
        "with_error": "",
    }


def err(code, when, status):
    return {"code": code, "when": when, "status": status}


SERVER = err("server", "the server failed", 500)


def op(
    i,
    name,
    method,
    path,
    does,
    ins,
    outs,
    errors,
    screens,
    who=BUYER,
    whose="the customer who is signed in",
    sign_in=True,
    reloads=(),
    live="",
):
    return {
        "id": i,
        "name": name,
        "method": method,
        "path": path,
        "does": does,
        "sign_in": sign_in,
        "who": list(who),
        "whose": whose,
        "ins": ins,
        "outs": outs,
        "errors": [*errors, SERVER],
        "second_call": "",
        "all_or_nothing": "",
        "paging": "none",
        "live": live,
        "reloads": list(reloads),
        "screens": list(screens),
    }


def part(sid, key, what, says, sources=(), modes=(), missing="", rules=(), fmt="text"):
    return {
        "id": f"{sid}.{key}",
        "what": what,
        "says": says,
        "sources": list(sources),
        "format": fmt,
        "missing": missing,
        "longest": "",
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
        "kept": "What was typed stays until the screen is left.",
        "writes": "",
    }


def snd(name, comes_from):
    return {"name": name, "comes_from": comes_from}


def fail(code, says, nxt, leads="", kept="The screen stays as it is."):
    # the ID gets the button's ID in front in act(); no leads_to means the screen stays
    return {
        "id": "",
        "code": code,
        "mode": "",
        "kept": kept,
        "says": says,
        "next": nxt,
        "leads_to": leads,
    }


def act(
    sid,
    key,
    label,
    does,
    leads,
    call="",
    sends=(),
    hands=(),
    fails=(),
    when=(),
    stands="",
    says="",
    reloads=(),
    empties=(),
    back="",
    others=(),
    danger="",
):
    i = f"{sid}.{key}"
    return {
        "id": i,
        "label": label,
        "does": does,
        "stands": stands,
        "works_when": [{"condition": c, "says_otherwise": s} for c, s in when],
        "operation": call,
        "sends": list(sends),
        "never": [],
        "second_press": "Pressing it again does nothing while it works.",
        "locked": "The button is grey while the call runs.",
        "danger": danger,
        "changes": "",
        "says": says,
        "leads_to": leads,
        "hands_over": list(hands),
        "back_from_there": back,
        "reloads": list(reloads),
        "empties": list(empties),
        "failures": [{**f, "id": f"{i}.{f['code']}"} for f in fails],
        "no_internet": "Says: No internet. Try again when you are online." if call else "",
        "answer_lost": "The screen asks the server again; nothing is done twice." if call else "",
        "others_see": "",
        "other_ways": [
            {"leads_to": to, "when": cond, "hands_over": list(h)} for to, cond, h in others
        ],
    }


def moment(sid, key, text, happens, says, can_do, leads="", question=""):
    return {
        "id": f"{sid}.moment.{key}",
        "moment": text,
        "happens": happens,
        "says": says,
        "can_do": can_do,
        "question": question,
        "leads_to": leads or sid,
    }


def tests(sid, *cases):
    return [
        {"id": f"{sid}.test.{n}", "given": g, "when": w, "then": t, "rules": list(r)}
        for n, (g, w, t, r) in enumerate(cases, 1)
    ]


WORKS, ROUTES, BRIEFS, EXTRA_WORDS = [], [], [], []


def screen(
    sid,
    name,
    title,
    path,
    job,
    question,
    kind,
    modes,
    parts,
    inputs,
    actions,
    moments,
    rules,
    cases,
    handover,
    who=BUYER,
    sign_in="needed",
    needs=(),
    works_on=(),
    opened_from=(),
    from_outside=(),
    place=0,
    back="",
    not_allowed="",
    when_missing="",
):
    WORKS.append(
        {
            "id": sid,
            "job": job,
            "first_question": question,
            "kind": kind,
            "main": place > 0,
            "modes": [{"name": n, "when": w} for n, w in modes],
            "parts": parts,
            "inputs": inputs,
            "actions": actions,
            "moments": moments,
            "rules": list(rules),
            "handover": [
                line(f"{sid}.handover.{k}", t, "screen") for k, t in enumerate(handover, 1)
            ],
            "reader_order": [p["id"] for p in parts],
            "for_everybody": [],
            "tests": cases,
            "still_open": [],
        }
    )
    ROUTES.append(
        {
            "id": sid,
            "name": name,
            "path": path,
            "needs": [{"name": n, "type": "id", "means": m, "required": True} for n, m in needs],
            "works_on": list(works_on),
            "who": list(who),
            "sign_in": sign_in,
            "not_allowed": not_allowed,
            "when_missing": when_missing,
            "back": back,
            "after_leaving": "",
            "opened_from": list(opened_from),
            "from_outside": list(from_outside),
            "main_place": place,
            "main_for": list(who) if place else [],
        }
    )
    BRIEFS.append(
        {
            "id": sid,
            "name": title,
            "main": place > 0,
            "kind": kind,
            "family": kind,
            "rules": list(rules),
        }
    )


def loading(sid, what="Loading..."):
    return part(sid, "loading", "Shown while the screen loads.", what, modes=["loading"])


def error(sid, says="This did not load. Check your connection and try again."):
    return part(sid, "error", "Shown when the screen did not load.", says, modes=["error"])


LOAD = [("loading", "while the screen loads"), ("error", "the screen could not be loaded")]


# ---------- things ----------

ORDER_STATES = ["placed", "packing", "packed", "on_the_way", "delivered", "cancelled"]
KINDS = ["foliage", "flowering", "succulent"]
LIGHTS = ["low", "medium", "bright"]

PERSON = thing(
    "ENT-001",
    "Person",
    "Account",
    "A person who signs in with an email address: a customer or a member of the shop's staff.",
    "one per account",
    "the person",
    [S2, S9, S10],
    [
        thing_field("ENT-001", "id", "id", "Unique code of the account."),
        thing_field("ENT-001", "name", "text", "The person's name.", limits="2 to 60 letters"),
        thing_field("ENT-001", "email", "email", "The address the person signs in with."),
        thing_field(
            "ENT-001",
            "role",
            "choice",
            "Whether the person buys plants or works in the shop.",
            choices=["customer", "staff"],
        ),
        thing_field("ENT-001", "joined_on", "date", "The day the account was made."),
    ],
)

PLANT = thing(
    "ENT-002",
    "Plant",
    "Plant",
    "One kind of plant the shop sells.",
    "12 plants",
    "the shop",
    [S3, S4],
    [
        thing_field("ENT-002", "id", "id", "Unique code of the plant."),
        thing_field("ENT-002", "name", "text", "The everyday name.", limits="2 to 40 letters"),
        thing_field("ENT-002", "latin_name", "text", "The botanical name."),
        thing_field("ENT-002", "kind", "choice", "What sort of plant it is.", choices=KINDS),
        thing_field("ENT-002", "light", "choice", "How much light it likes.", choices=LIGHTS),
        thing_field(
            "ENT-002", "about", "text", "Two or three plain sentences.", limits="up to 400 letters"
        ),
        thing_field("ENT-002", "price", "money", "The price of one plant."),
        thing_field("ENT-002", "stock", "whole_number", "How many are left to sell."),
        thing_field("ENT-002", "water_every_days", "whole_number", "Days between two waterings."),
        thing_field(
            "ENT-002",
            "picture",
            "picture",
            "A photo of this plant in its pot on a plain light ground. Empty shows a leaf drawing.",
            required=False,
        ),
    ],
)

CART = thing(
    "ENT-003",
    "CartLine",
    "Cart line",
    "A plant a customer has put into the cart, with how many. One line for each plant.",
    "a handful for each customer",
    "the customer",
    [S5],
    [
        thing_field("ENT-003", "id", "id", "Unique code of the line."),
        thing_field("ENT-003", "owner", "reference", "Whose cart.", refers_to="Person"),
        thing_field("ENT-003", "plant", "reference", "Which plant.", refers_to="Plant"),
        thing_field("ENT-003", "quantity", "whole_number", "How many of it, 1 or more."),
    ],
)

ORDER = thing(
    "ENT-004",
    "Order",
    "Order",
    "What a customer bought and where it goes. The shop staff pack it and send it.",
    "a handful for each customer",
    "the customer who ordered",
    [S6, S7, S9, S10],
    [
        thing_field("ENT-004", "id", "id", "Unique code of the order."),
        thing_field("ENT-004", "owner", "reference", "Who ordered.", refers_to="Person"),
        thing_field("ENT-004", "number", "text", "The number people say, like GC-1042."),
        thing_field("ENT-004", "state", "choice", "How far the order is.", choices=ORDER_STATES),
        thing_field("ENT-004", "total", "money", "What it cost in all."),
        thing_field("ENT-004", "item_count", "whole_number", "How many plants are in it."),
        thing_field("ENT-004", "delivery_name", "text", "Who gets it.", limits="2 to 60 letters"),
        thing_field(
            "ENT-004",
            "delivery_address",
            "text",
            "Where it goes.",
            limits="10 to 200 characters",
        ),
        thing_field("ENT-004", "door_latitude", "decimal", "The door on the map, north."),
        thing_field("ENT-004", "door_longitude", "decimal", "The door on the map, east."),
        thing_field("ENT-004", "placed_at", "moment", "When the order was placed."),
        thing_field("ENT-004", "packed_at", "moment", "When it was packed.", required=False),
        thing_field("ENT-004", "sent_at", "moment", "When it left the shop.", required=False),
        thing_field("ENT-004", "delivered_at", "moment", "When it arrived.", required=False),
    ],
    [
        state("STA-001", "placed", "Placed", "The shop has the order.", start=True),
        state("STA-002", "packing", "Being packed", "Staff are packing it."),
        state("STA-003", "packed", "Packed", "It is ready to leave."),
        state("STA-004", "on_the_way", "On the way", "It is on the road."),
        state("STA-005", "delivered", "Delivered", "It has arrived.", final=True),
        state("STA-006", "cancelled", "Cancelled", "The shop cancelled it.", final=True),
    ],
    [
        move("MOV-001", "placed", "packing", "The customer sees that it is being packed."),
        move("MOV-002", "packing", "packed", "The customer sees that it is packed."),
        move("MOV-003", "packed", "on_the_way", "The customer gets a message.", "MSG-001"),
        move("MOV-004", "on_the_way", "delivered", "The plants appear in My plants."),
        move("MOV-005", "placed", "cancelled", "The customer sees that it was cancelled."),
        move("MOV-006", "packing", "cancelled", "The customer sees that it was cancelled."),
    ],
)

ORDER_LINE = thing(
    "ENT-005",
    "OrderLine",
    "Order line",
    "One plant of an order, with the name and price at the time of buying.",
    "one to five for each order",
    "the customer who ordered",
    [S7],
    [
        thing_field("ENT-005", "id", "id", "Unique code of the line."),
        thing_field("ENT-005", "of_order", "reference", "Which order.", refers_to="Order"),
        thing_field("ENT-005", "plant", "reference", "Which plant.", refers_to="Plant"),
        thing_field("ENT-005", "plant_name", "text", "The plant's name at the time."),
        thing_field("ENT-005", "quantity", "whole_number", "How many."),
        thing_field("ENT-005", "price", "money", "The price of one at the time."),
    ],
)

MY_PLANT = thing(
    "ENT-006",
    "MyPlant",
    "My plant",
    "A plant the customer owns and looks after.",
    "a handful for each customer",
    "the customer",
    [S8],
    [
        thing_field("ENT-006", "id", "id", "Unique code."),
        thing_field("ENT-006", "owner", "reference", "Whose plant.", refers_to="Person"),
        thing_field("ENT-006", "plant", "reference", "What plant it is.", refers_to="Plant"),
        thing_field("ENT-006", "nickname", "text", "What the customer calls it."),
        thing_field("ENT-006", "last_watered_on", "date", "The day of the last watering."),
        thing_field("ENT-006", "reminder_on", "yes_no", "Whether to be reminded to water."),
    ],
)

WATERING = thing(
    "ENT-007",
    "Watering",
    "Watering",
    "One time a plant was watered.",
    "many for each plant",
    "the customer",
    [S8],
    [
        thing_field("ENT-007", "id", "id", "Unique code."),
        thing_field("ENT-007", "my_plant", "reference", "Which plant.", refers_to="MyPlant"),
        thing_field("ENT-007", "watered_on", "date", "The day."),
    ],
)

THINGS = [PERSON, PLANT, CART, ORDER, ORDER_LINE, MY_PLANT, WATERING]


def shared_field(name, type_, means, refers_to="", choices=()):
    return {
        "name": name,
        "type": type_,
        "many": False,
        "means": means,
        "refers_to": refers_to,
        "choices": list(choices),
    }


SHARED = [
    {
        "id": "SHD-01",
        "name": "me",
        "means": "The person who is signed in on this phone.",
        "kept": "until the person signs out or deletes the account",
        "written_by": [S2],
        "read_by": [S1, S3, S9, S10],
        "emptied_when": [
            "after “Sign out”: all of me",
            "after “Yes, delete my account”: all of me",
        ],
        "reload_after": ["after “Come in”: all of me, before the next screen is chosen"],
        "fields": [
            shared_field("user_id", "id", "The account's code.", refers_to="Person"),
            shared_field("name", "text", "The person's name."),
            shared_field("role", "choice", "Customer or staff.", choices=["customer", "staff"]),
        ],
    }
]

# ---------- server calls ----------

OPS = [
    op(
        "OP-001",
        "requestCode",
        "POST",
        "/sign-in/codes",
        "Sends a 6-digit sign-in code to the email address.",
        [value("email", "email", ref="Person.email")],
        [value("sent_to", "text")],
        [
            err("invalid_email", "the address is not a real address form", 400),
            err("too_many_codes", "more than 5 codes in 10 minutes to this address", 429),
        ],
        [S2],
        who=ANYONE,
        whose="anyone",
        sign_in=False,
    ),
    op(
        "OP-002",
        "signIn",
        "POST",
        "/sign-in",
        "Checks the newest code of the address and signs the person in on this phone. An address "
        "the shop does not know makes a new customer account.",
        [value("email", "email", ref="Person.email"), value("code", "text")],
        [
            value("user_id", "id", ref="Person.id"),
            value("name", "text", ref="Person.name"),
            value("role", "choice", ref="Person.role"),
        ],
        [
            err("wrong_code", "the code is not the one sent", 401),
            err("code_expired", "the code is older than 10 minutes", 410),
        ],
        [S2],
        who=ANYONE,
        whose="anyone",
        sign_in=False,
    ),
    op(
        "OP-003",
        "listPlants",
        "GET",
        "/plants",
        "Gives the plants, by name, filtered by kind and by whether they are in stock, and how many "
        "plants are in the customer's cart.",
        [
            value("kind", "choice", required=False, ref="Plant.kind"),
            value("in_stock_only", "yes_no", required=False),
        ],
        [
            value("plants", "Plant", many=True, ref="Plant.id"),
            value("cart_count", "whole_number"),
        ],
        [],
        [S3],
    ),
    op(
        "OP-004",
        "getPlant",
        "GET",
        "/plants/{plant_id}",
        "Gives one plant and how many of it are already in the customer's cart.",
        [value("plant_id", "id", ref="Plant.id")],
        [
            value("id", "id", ref="Plant.id"),
            value("name", "text", ref="Plant.name"),
            value("latin_name", "text", ref="Plant.latin_name"),
            value("about", "text", ref="Plant.about"),
            value("kind", "choice", ref="Plant.kind"),
            value("light", "choice", ref="Plant.light"),
            value("price", "money", ref="Plant.price"),
            value("stock", "whole_number", ref="Plant.stock"),
            value("water_every_days", "whole_number", ref="Plant.water_every_days"),
            value("picture", "picture", required=False, ref="Plant.picture"),
            value("in_cart", "whole_number"),
        ],
        [err("plant_not_found", "no plant has this code", 404)],
        [S4],
    ),
    op(
        "OP-005",
        "addToCart",
        "POST",
        "/cart/lines",
        "Puts a plant into the cart, or adds to its line when it is there already.",
        [value("plant_id", "id", ref="Plant.id"), value("quantity", "whole_number")],
        [value("cart_count", "whole_number")],
        [
            err("out_of_stock", "none of this plant is left", 409),
            err("not_enough", "the cart would hold more than the shop has", 409),
            err("plant_not_found", "no plant has this code", 404),
        ],
        [S4],
        reloads=["getPlant", "getCart", "listPlants"],
    ),
    op(
        "OP-006",
        "getCart",
        "GET",
        "/cart",
        "Gives the customer's cart lines with the plant of each, the total and the number of plants.",
        [],
        [
            value("lines", "record", many=True),
            value("line_id", "id", ref="CartLine.id", of="lines"),
            value("plant_id", "id", ref="Plant.id", of="lines"),
            value("name", "text", ref="Plant.name", of="lines"),
            value("picture", "picture", required=False, ref="Plant.picture", of="lines"),
            value("quantity", "whole_number", ref="CartLine.quantity", of="lines"),
            value("price", "money", ref="Plant.price", of="lines"),
            value("line_total", "money", of="lines"),
            value("total", "money"),
            value("count", "whole_number"),
        ],
        [],
        [S5, S6],
    ),
    op(
        "OP-007",
        "changeCartLine",
        "PUT",
        "/cart/lines/{line_id}",
        "Sets how many of a plant are in the cart. Zero takes the line out.",
        [value("line_id", "id", ref="CartLine.id"), value("quantity", "whole_number")],
        [value("count", "whole_number")],
        [
            err("not_enough", "the shop has fewer than asked", 409),
            err("line_not_found", "the line is gone or belongs to somebody else", 404),
        ],
        [S5],
        reloads=["getCart"],
    ),
    op(
        "OP-008",
        "placeOrder",
        "POST",
        "/orders",
        "Takes the pretend payment and, when it is accepted, makes the order from the cart, lowers "
        "the stock and empties the cart. When the payment is refused nothing changes.",
        [
            value("delivery_name", "text", ref="Order.delivery_name"),
            value("delivery_address", "text", ref="Order.delivery_address"),
            value("card", "choice", means="works or refused: which pretend card pays"),
        ],
        [value("order_id", "id", ref="Order.id"), value("total", "money", ref="Order.total")],
        [
            err("payment_refused", "the pretend card is the refused one", 402),
            err("cart_empty", "the cart has no line", 409),
            err("not_enough_stock", "a plant sold out since it went into the cart", 409),
        ],
        [S6],
        reloads=["getCart", "listPlants", "getMe"],
    ),
    op(
        "OP-009",
        "getOrder",
        "GET",
        "/orders/{order_id}",
        "Gives one of the customer's orders with its lines and the places of the shop and the door.",
        [value("order_id", "id", ref="Order.id")],
        [
            value("id", "id", ref="Order.id"),
            value("number", "text", ref="Order.number"),
            value("state", "choice", ref="Order.state"),
            value("total", "money", ref="Order.total"),
            value("delivery_name", "text", ref="Order.delivery_name"),
            value("delivery_address", "text", ref="Order.delivery_address"),
            value("placed_at", "moment", ref="Order.placed_at"),
            value("packed_at", "moment", required=False, ref="Order.packed_at"),
            value("sent_at", "moment", required=False, ref="Order.sent_at"),
            value("delivered_at", "moment", required=False, ref="Order.delivered_at"),
            value("shop_latitude", "decimal"),
            value("shop_longitude", "decimal"),
            value("door_latitude", "decimal", ref="Order.door_latitude"),
            value("door_longitude", "decimal", ref="Order.door_longitude"),
            value("lines", "record", many=True),
            value("plant_name", "text", ref="OrderLine.plant_name", of="lines"),
            value("quantity", "whole_number", ref="OrderLine.quantity", of="lines"),
            value("price", "money", ref="OrderLine.price", of="lines"),
        ],
        [err("order_not_found", "no such order of this customer", 404)],
        [S7],
        live="again every 15 seconds while the order is not delivered or cancelled",
    ),
    op(
        "OP-010",
        "listMyPlants",
        "GET",
        "/me/plants",
        "Gives the customer's plants with their care numbers, and how many waterings each of the last "
        "six weeks had.",
        [],
        [
            value("my_plants", "record", many=True),
            value("my_plant_id", "id", ref="MyPlant.id", of="my_plants"),
            value("nickname", "text", ref="MyPlant.nickname", of="my_plants"),
            value("plant_name", "text", ref="Plant.name", of="my_plants"),
            value("picture", "picture", required=False, ref="Plant.picture", of="my_plants"),
            value("water_every_days", "whole_number", ref="Plant.water_every_days", of="my_plants"),
            value("last_watered_on", "date", ref="MyPlant.last_watered_on", of="my_plants"),
            value("days_since", "whole_number", of="my_plants"),
            value("due_in_days", "whole_number", of="my_plants"),
            value("reminder_on", "yes_no", ref="MyPlant.reminder_on", of="my_plants"),
            value("weeks", "record", many=True),
            value("week_start", "date", of="weeks"),
            value("waterings", "whole_number", of="weeks"),
        ],
        [],
        [S8],
    ),
    op(
        "OP-011",
        "waterPlant",
        "POST",
        "/me/plants/{my_plant_id}/waterings",
        "Notes that the plant was watered today.",
        [value("my_plant_id", "id", ref="MyPlant.id")],
        [value("last_watered_on", "date", ref="MyPlant.last_watered_on")],
        [
            err("already_watered", "the plant was watered today already", 409),
            err("plant_not_found", "no such plant of this customer", 404),
        ],
        [S8],
        reloads=["listMyPlants"],
    ),
    op(
        "OP-012",
        "setReminder",
        "PUT",
        "/me/plants/{my_plant_id}/reminder",
        "Turns the watering reminder of one plant on or off.",
        [
            value("my_plant_id", "id", ref="MyPlant.id"),
            value("reminder_on", "yes_no", ref="MyPlant.reminder_on"),
        ],
        [value("reminder_on", "yes_no", ref="MyPlant.reminder_on")],
        [err("plant_not_found", "no such plant of this customer", 404)],
        [S8],
        reloads=["listMyPlants"],
    ),
    op(
        "OP-013",
        "getMe",
        "GET",
        "/me",
        "Gives the customer's name, email and orders, newest first.",
        [],
        [
            value("name", "text", ref="Person.name"),
            value("email", "email", ref="Person.email"),
            value("joined_on", "date", ref="Person.joined_on"),
            value("orders", "Order", many=True, ref="Order.id"),
        ],
        [],
        [S9],
    ),
    op(
        "OP-014",
        "deleteAccount",
        "DELETE",
        "/me",
        "Removes the account with its cart, orders and plants. Refused while an order is still open.",
        [],
        [value("deleted", "yes_no")],
        [err("order_open", "an order is placed, being packed, packed or on the way", 409)],
        [S9],
    ),
    op(
        "OP-015",
        "listOpenOrders",
        "GET",
        "/staff/orders",
        "Gives every order that is not yet delivered or cancelled, oldest first.",
        [],
        [
            value("orders", "record", many=True),
            value("order_id", "id", ref="Order.id", of="orders"),
            value("number", "text", ref="Order.number", of="orders"),
            value("state", "choice", ref="Order.state", of="orders"),
            value("placed_at", "moment", ref="Order.placed_at", of="orders"),
            value("delivery_name", "text", ref="Order.delivery_name", of="orders"),
            value("item_count", "whole_number", ref="Order.item_count", of="orders"),
            value("contents", "text", of="orders", means="like 2 Jade plant, 1 Pothos"),
        ],
        [],
        [S10],
        who=SHOPKEEPER,
        whose="every customer's open orders",
        live="again every 15 seconds",
    ),
    op(
        "OP-016",
        "moveOrder",
        "PUT",
        "/staff/orders/{order_id}/state",
        "Moves an order one step forward, or cancels one that is placed or being packed. Cancelling "
        "puts the plants back in stock. Delivered puts them into the customer's My plants.",
        [
            value("order_id", "id", ref="Order.id"),
            value("to", "choice", ref="Order.state"),
        ],
        [value("state", "choice", ref="Order.state")],
        [
            err("wrong_step", "the order cannot go to that step from where it is", 409),
            err("order_not_found", "no such order", 404),
        ],
        [S10],
        who=SHOPKEEPER,
        whose="any open order",
        reloads=["listOpenOrders"],
    ),
]

# ---------- the ten screens ----------

screen(
    S1,
    "welcome",
    "Welcome",
    "/welcome",
    "A visitor learns what the shop does and goes to sign in.",
    "What is this, and how do I start?",
    "start",
    [],
    [
        part(S1, "title", "The shop's name.", "Green Corner"),
        part(
            S1,
            "intro",
            "What the app does.",
            "Buy house plants, follow your order, and get help keeping them alive.",
        ),
        part(S1, "pretend", "Says that nothing is real.", "A practice shop: no money moves."),
    ],
    [],
    [
        act(S1, "start", "Sign in", "Opens the sign-in screen.", S2, stands="a full-width button"),
    ],
    [
        moment(
            S1,
            "signed_in",
            "the app opens while somebody is signed in",
            "The person goes straight to their first screen.",
            "",
            "Nothing",
            S3,
        )
    ],
    [],
    tests(
        S1,
        ("a phone that was never signed in", "the app opens", "the welcome screen shows", ()),
        ("the welcome screen", "Sign in is pressed", "the sign-in screen opens", ()),
    ),
    ["The first screen of a visitor."],
    who=ANYONE,
    sign_in="not_needed",
    opened_from=[S9, S10],
    from_outside=["the app is opened while signed out"],
)

screen(
    S2,
    "sign_in",
    "Sign in",
    "/sign-in",
    "A person signs in with a code sent to their email address.",
    "How do I get in?",
    "form",
    [
        ("loading", "while the code is sent or checked"),
        ("code_sent", "a code was sent to the address"),
        ("error", "the code could not be sent or checked"),
    ],
    [
        part(S2, "title", "The screen title.", "Sign in"),
        part(S2, "email_label", "The label above the email field.", "Your email address"),
        part(
            S2,
            "code_note",
            "Shown once a code is sent.",
            "We sent a 6-digit code to this address. It is valid for 10 minutes.",
            modes=["code_sent"],
            rules=["RUL-008"],
        ),
        loading(S2, "One moment..."),
        error(S2, "Something went wrong. Check your connection and try again."),
    ],
    [
        inp(
            S2,
            "email",
            "Email address",
            "email",
            True,
            "Up to 120 letters, with one @",
            "empty",
            "Says: Please type a valid email address, like name@example.com.",
        ),
        inp(
            S2,
            "code",
            "6-digit code",
            "text",
            True,
            "Exactly 6 digits",
            "empty",
            "Says: That code is not right. Check the email and try again.",
        ),
    ],
    [
        act(
            S2,
            "send_code",
            "Send me a code",
            "Asks the server to send a sign-in code to the typed address.",
            S2,
            call="requestCode",
            sends=[snd("email", "typed.email")],
            says="Code sent. Type it below.",
            when=[("an email address is typed", "Type your email address first.")],
            fails=[
                fail("invalid_email", "That email address does not look right.", "Type it again."),
                fail(
                    "too_many_codes",
                    "Too many codes were sent. Wait 10 minutes and try again.",
                    "Wait, then try again.",
                ),
            ],
        ),
        act(
            S2,
            "come_in",
            "Come in",
            "Checks the code and signs the person in. A customer goes to the shop, staff to the orders.",
            S3,
            call="signIn",
            sends=[snd("email", "typed.email"), snd("code", "typed.code")],
            when=[("six digits are typed", "Type the six digits of the code first.")],
            fails=[
                fail(
                    "wrong_code",
                    "That code is not right. Check it and try again.",
                    "Type it again.",
                ),
                fail(
                    "code_expired",
                    "That code has run out. Send a new one.",
                    "Press Send me a code.",
                ),
            ],
            others=[(S10, "the account is shop staff", [])],
        ),
        act(S2, "back", "Back", "Goes back to the welcome screen.", S1),
    ],
    [],
    ["RUL-008"],
    tests(
        S2,
        (
            "the customer asha.verma@example.com",
            "the email is typed, Send me a code pressed, the code typed and Come in pressed",
            "the shop opens",
            ("RUL-008",),
        ),
        (
            "a code was sent",
            "a wrong code is typed and Come in pressed",
            "the wrong-code line shows",
            (),
        ),
        (
            "the staff account meera.iyer@example.com",
            "she signs in",
            "the orders to pack screen opens, not the shop",
            (),
        ),
    ),
    ["Two steps: the email, then the code."],
    who=ANYONE,
    sign_in="not_needed",
    works_on=["requestCode", "signIn"],
    opened_from=[S1],
    back="Back to the welcome screen.",
)

screen(
    S3,
    "shop",
    "Shop",
    "/shop",
    "A customer looks through the plants, filters them and opens one.",
    "What can I buy?",
    "list",
    [*LOAD, ("empty", "no plant matches the filter")],
    [
        part(S3, "title", "The screen title.", "Plants"),
        part(S3, "hello", "Greets the customer.", "Hello, {name}", sources=["me.name"]),
        part(
            S3,
            "cart_count",
            "How many plants are in the cart.",
            "{cart_count} in your cart",
            sources=["listPlants.cart_count"],
        ),
        part(
            S3,
            "list",
            "The plants, two side by side: photo, name, price, and Out of stock when none is left.",
            "Each card shows the photo, the name and the price, or Out of stock.",
            sources=["listPlants.plants"],
            rules=["RUL-002"],
        ),
        part(
            S3,
            "empty",
            "Shown when nothing matches.",
            "No plants match. Try another filter.",
            modes=["empty"],
        ),
        loading(S3, "Loading the plants..."),
        error(S3, "The plants did not load. Check your connection and try again."),
    ],
    [
        inp(
            S3,
            "kind",
            "Kind",
            "choice",
            False,
            "All, foliage, flowering or succulent",
            "All",
            "Says: Pick one kind.",
        ),
        inp(S3, "in_stock_only", "Only in stock", "yes_no", False, "On or off", "off", ""),
    ],
    [
        act(
            S3,
            "open_plant",
            "Open plant",
            "Opens the plant the customer taps.",
            S4,
            hands=["plant_id"],
            stands="a card of the list",
        ),
        act(
            S3,
            "apply_filter",
            "Show these plants",
            "Loads the plants again with the chosen kind and stock filter.",
            S3,
            call="listPlants",
            sends=[snd("kind", "typed.kind"), snd("in_stock_only", "typed.in_stock_only")],
        ),
        act(S3, "open_cart", "Go to cart", "Opens the cart.", S5),
    ],
    [
        moment(
            S3,
            "sold_out",
            "a plant sells out while the list is open",
            "Its card shows Out of stock when the list loads again.",
            "Out of stock",
            "Open another plant",
        )
    ],
    ["RUL-002"],
    tests(
        S3,
        (
            "the twelve plants of the shop",
            "the shop opens",
            "all twelve show with their names and prices",
            (),
        ),
        (
            "the Kind filter set to succulent",
            "Show these plants is pressed",
            "only succulents show",
            (),
        ),
        ("a plant with no stock", "the shop opens", "its card says Out of stock", ("RUL-002",)),
    ),
    ["The main page of a customer."],
    works_on=["listPlants"],
    opened_from=[S2, S4, S5, S7, S8],
    place=1,
)

screen(
    S4,
    "plant",
    "Plant",
    "/plants/:plant_id",
    "A customer reads about one plant and puts it into the cart.",
    "Is this the plant for me?",
    "detail",
    [*LOAD, ("out_of_stock", "none of this plant is left")],
    [
        part(S4, "picture", "The plant's photo, large.", "", sources=["getPlant.picture"]),
        part(S4, "name", "The plant's name.", "{name}", sources=["getPlant.name"]),
        part(
            S4, "latin_name", "The botanical name.", "{latin_name}", sources=["getPlant.latin_name"]
        ),
        part(S4, "price", "The price.", "{price}", sources=["getPlant.price"], fmt="money"),
        part(
            S4,
            "care",
            "Light and watering.",
            "Light: {light}. Water every {water_every_days} days.",
            sources=["getPlant.light", "getPlant.water_every_days"],
        ),
        part(S4, "about", "A few words on the plant.", "{about}", sources=["getPlant.about"]),
        part(
            S4,
            "stock",
            "How many are left.",
            "{stock} left",
            sources=["getPlant.stock"],
            rules=["RUL-002"],
        ),
        part(
            S4,
            "in_cart",
            "How many are in the cart already. Hidden when none.",
            "{in_cart} already in your cart",
            sources=["getPlant.in_cart"],
        ),
        part(
            S4,
            "sold_out",
            "Shown when none is left.",
            "Out of stock. We are growing more.",
            modes=["out_of_stock"],
        ),
        loading(S4, "Loading the plant..."),
        error(S4, "This plant could not be found. Go back to the shop."),
    ],
    [
        inp(
            S4,
            "quantity",
            "How many",
            "whole_number",
            True,
            "1 up to the number left",
            "1",
            "Says: Choose at least one, and no more than are left.",
        )
    ],
    [
        act(
            S4,
            "add_to_cart",
            "Add to cart",
            "Puts the chosen number of this plant into the cart.",
            S4,
            call="addToCart",
            sends=[snd("plant_id", "route.plant_id"), snd("quantity", "typed.quantity")],
            says="Added to your cart.",
            hands=["plant_id"],
            when=[("the plant is in stock", "Out of stock. We are growing more.")],
            fails=[
                fail("out_of_stock", "This plant just sold out.", "Pick another plant."),
                fail("not_enough", "There are not that many left.", "Choose fewer."),
                fail(
                    "plant_not_found", "This plant is not sold any more.", "Back to the shop.", S3
                ),
            ],
        ),
        act(S4, "see_cart", "See cart", "Opens the cart.", S5),
        act(S4, "to_shop", "Back to the shop", "Goes back to the plants.", S3),
    ],
    [],
    ["RUL-002"],
    tests(
        S4,
        (
            "a plant with stock and an empty cart",
            "2 is chosen and Add to cart is pressed",
            "it says 2 already in your cart",
            ("RUL-002",),
        ),
        (
            "a plant with no stock",
            "its screen opens",
            "the Add to cart button cannot be used and it says Out of stock",
            ("RUL-002",),
        ),
    ),
    ["One plant, with the Add to cart button at the bottom."],
    works_on=["getPlant", "addToCart"],
    needs=[("plant_id", "The plant the customer tapped.")],
    opened_from=[S3],
    back="Back to the shop.",
    when_missing="Opens the shop.",
)

screen(
    S5,
    "cart",
    "Cart",
    "/cart",
    "A customer checks what is in the cart, changes numbers and goes on to pay.",
    "What am I about to buy, and what does it cost?",
    "list",
    [*LOAD, ("empty", "the cart has no line")],
    [
        part(S5, "title", "The screen title.", "Your cart"),
        part(
            S5,
            "list",
            "One row for each plant: photo, name, price of one, number, line total.",
            "Each row shows the photo, the name, how many, and the line total.",
            sources=["getCart.lines"],
        ),
        part(
            S5,
            "total",
            "The total of the cart.",
            "Total: {total}",
            sources=["getCart.total"],
            rules=["RUL-001"],
            fmt="money",
        ),
        part(
            S5,
            "empty",
            "Shown when the cart is empty.",
            "Your cart is empty. Find a plant in the shop.",
            modes=["empty"],
        ),
        loading(S5, "Loading your cart..."),
        error(S5, "Your cart did not load. Try again."),
    ],
    [],
    [
        act(
            S5,
            "checkout",
            "Go to checkout",
            "Opens the checkout.",
            S6,
            when=[("the cart has a plant", "Your cart is empty.")],
        ),
        act(
            S5,
            "more",
            "One more",
            "Sets the number of the row's plant one higher.",
            S5,
            call="changeCartLine",
            sends=[
                snd("line_id", "getCart.lines.line_id"),
                snd("quantity", "getCart.lines.quantity"),
            ],
            stands="plus button of a row",
            fails=[
                fail("not_enough", "There are no more of this plant.", "Keep the number."),
                fail(
                    "line_not_found",
                    "That plant is no longer in your cart.",
                    "The cart loads again.",
                ),
            ],
        ),
        act(
            S5,
            "fewer",
            "One fewer",
            "Sets the number of the row's plant one lower. At zero the row goes.",
            S5,
            call="changeCartLine",
            sends=[
                snd("line_id", "getCart.lines.line_id"),
                snd("quantity", "getCart.lines.quantity"),
            ],
            stands="minus button of a row",
            fails=[
                fail("not_enough", "There are no more of this plant.", "Keep the number."),
                fail(
                    "line_not_found",
                    "That plant is no longer in your cart.",
                    "The cart loads again.",
                ),
            ],
        ),
        act(
            S5,
            "remove",
            "Remove",
            "Takes the row's plant out of the cart: the number becomes zero.",
            S5,
            call="changeCartLine",
            sends=[snd("line_id", "getCart.lines.line_id"), snd("quantity", "fixed.0")],
            stands="a link on a row",
            fails=[
                fail("not_enough", "There are no more of this plant.", "Keep the number."),
                fail(
                    "line_not_found",
                    "That plant is no longer in your cart.",
                    "The cart loads again.",
                ),
            ],
        ),
        act(S5, "browse", "Find a plant", "Opens the shop.", S3),
    ],
    [],
    ["RUL-001", "RUL-002"],
    tests(
        S5,
        (
            "1 Pothos and 2 Jade plants in the cart",
            "the cart opens",
            "the total is the sum of the line totals",
            ("RUL-001",),
        ),
        ("one line of 1", "One fewer is pressed", "the row goes and the cart says it is empty", ()),
    ),
    ["The cart, with the total and the checkout button."],
    works_on=["getCart", "changeCartLine"],
    opened_from=[S3, S4, S6],
    place=2,
)

screen(
    S6,
    "checkout",
    "Checkout",
    "/checkout",
    "A customer says where the plants go and pays with a pretend card.",
    "Where does it go, and how do I pay?",
    "form",
    [*LOAD, ("refused", "the pretend card was refused")],
    [
        part(S6, "title", "The screen title.", "Checkout"),
        part(
            S6,
            "summary",
            "What is being bought.",
            "Plants: {count}. Total: {total}",
            sources=["getCart.count", "getCart.total"],
            rules=["RUL-001"],
        ),
        part(
            S6,
            "practice",
            "Says no money moves.",
            "Practice payment: no money moves and no card number is asked.",
            rules=["RUL-003"],
        ),
        part(
            S6,
            "refused",
            "Shown after the pretend card was refused.",
            "The payment was refused. Nothing was ordered and your cart is as before.",
            modes=["refused"],
            rules=["RUL-003"],
        ),
        loading(S6, "Loading your checkout..."),
        error(S6, "The checkout did not load. Try again."),
    ],
    [
        inp(
            S6,
            "name",
            "Name",
            "text",
            True,
            "2 to 60 letters",
            "the signed-in person's name",
            "Says: Type the name of the person who gets the plants.",
        ),
        inp(
            S6,
            "address",
            "Address",
            "long_text",
            True,
            "10 to 200 characters",
            "empty",
            "Says: Type the full address, at least 10 characters.",
        ),
        inp(
            S6,
            "card",
            "Pretend card",
            "choice",
            True,
            "Card that works, or card that is refused",
            "Card that works",
            "Says: Pick a card.",
        ),
    ],
    [
        act(
            S6,
            "pay",
            "Pay and order",
            "Pays with the pretend card and makes the order.",
            S7,
            call="placeOrder",
            sends=[
                snd("delivery_name", "typed.name"),
                snd("delivery_address", "typed.address"),
                snd("card", "typed.card"),
            ],
            hands=["order_id"],
            says="Order placed.",
            when=[("name and address are filled", "Fill in the name and the address first.")],
            fails=[
                fail(
                    "payment_refused",
                    "Your card was refused. Nothing was ordered.",
                    "Pick the other card and try again.",
                ),
                fail("cart_empty", "Your cart is empty.", "Find a plant.", S3),
                fail(
                    "not_enough_stock",
                    "Some plants sold out just now. Check your cart.",
                    "Back to the cart.",
                    S5,
                ),
            ],
        ),
        act(S6, "to_cart", "Back to cart", "Goes back to the cart.", S5),
    ],
    [],
    ["RUL-001", "RUL-003"],
    tests(
        S6,
        (
            "a cart with plants, the refused card chosen",
            "Pay and order is pressed",
            "the refused line shows, no order is made and the cart is unchanged",
            ("RUL-003",),
        ),
        (
            "a cart with plants, the working card chosen",
            "Pay and order is pressed",
            "the order status opens with state Placed and the cart is empty",
            ("RUL-003", "RUL-002"),
        ),
    ),
    ["Name, address, pretend card, Pay and order."],
    works_on=["getCart", "placeOrder"],
    opened_from=[S5],
    back="Back to the cart.",
)

screen(
    S7,
    "order_status",
    "Your order",
    "/orders/:order_id",
    "A customer follows an order step by step and sees it on a map.",
    "Where is my order?",
    "detail",
    [*LOAD, ("cancelled", "the order was cancelled")],
    [
        part(S7, "number", "The order number.", "Order {number}", sources=["getOrder.number"]),
        part(
            S7,
            "steps",
            "The five steps in a column, done ones ticked and the current one marked: Placed, Being "
            "packed, Packed, On the way, Delivered.",
            "{state}",
            sources=["getOrder.state"],
            rules=["RUL-004"],
        ),
        part(
            S7,
            "map",
            "A map with a pin for the shop and one for the door. While the order is on the way, a "
            "third pin for the van half way between them.",
            "Shop and your door",
            sources=[
                "getOrder.shop_latitude",
                "getOrder.shop_longitude",
                "getOrder.door_latitude",
                "getOrder.door_longitude",
            ],
        ),
        part(
            S7,
            "address",
            "Where it goes.",
            "To {delivery_name}, {delivery_address}",
            sources=["getOrder.delivery_name", "getOrder.delivery_address"],
        ),
        part(
            S7,
            "lines",
            "Each plant with how many and its price.",
            "Each row shows the plant, how many and the price.",
            sources=["getOrder.lines"],
        ),
        part(
            S7,
            "total",
            "What was paid.",
            "Paid: {total}",
            sources=["getOrder.total"],
            fmt="money",
        ),
        part(
            S7,
            "cancelled",
            "Shown for a cancelled order, in place of the steps and the map.",
            "This order was cancelled. Nothing was charged.",
            modes=["cancelled"],
        ),
        loading(S7, "Loading your order..."),
        error(S7, "This order could not be found. See your orders."),
    ],
    [],
    [
        act(S7, "my_orders", "My orders", "Opens the list of orders on Me.", S9),
        act(S7, "to_shop", "Back to the shop", "Goes back to the plants.", S3),
    ],
    [
        moment(
            S7,
            "staff_moved",
            "staff move the order while the screen is open",
            "The steps move on by themselves within 15 seconds.",
            "",
            "Nothing to do",
        )
    ],
    ["RUL-004"],
    tests(
        S7,
        (
            "an order that is on the way",
            "its screen opens",
            "On the way is the current step and the map shows three pins",
            ("RUL-004",),
        ),
        (
            "a cancelled order",
            "its screen opens",
            "it says the order was cancelled and shows no steps",
            (),
        ),
    ),
    ["Steps, map, address, plants and total."],
    works_on=["getOrder"],
    needs=[("order_id", "The order to show.")],
    opened_from=[S6, S9],
    from_outside=["a message about the order is tapped"],
    back="Back to where it was opened from.",
    when_missing="Opens Me.",
)

screen(
    S8,
    "my_plants",
    "My plants",
    "/my-plants",
    "A customer sees which plants need water, notes watering and turns reminders on.",
    "Which plant needs water today?",
    "list",
    [*LOAD, ("empty", "the customer has no plants yet")],
    [
        part(S8, "title", "The screen title.", "My plants"),
        part(
            S8,
            "list",
            "One card for each plant: photo, nickname, a care ring that fills as watering comes due, "
            "and the words Water now or how many days are left.",
            "Each card shows the photo, the nickname and a care ring.",
            sources=["listMyPlants.my_plants"],
            rules=["RUL-006"],
        ),
        part(
            S8,
            "due_now",
            "On a card that is due.",
            "Water now",
            rules=["RUL-006"],
        ),
        part(
            S8,
            "due_later",
            "On a card that is not due.",
            "Days until the next water: {due_in_days}",
            sources=["listMyPlants.my_plants.due_in_days"],
            rules=["RUL-006"],
        ),
        part(
            S8,
            "chart",
            "A bar chart: waterings in each of the last six weeks.",
            "Waterings in the last six weeks",
            sources=["listMyPlants.weeks"],
            rules=["RUL-007"],
        ),
        part(
            S8,
            "empty",
            "Shown when there are no plants.",
            "No plants yet. Plants from a delivered order appear here.",
            modes=["empty"],
            rules=["RUL-005"],
        ),
        loading(S8, "Loading your plants..."),
        error(S8, "Your plants did not load. Try again."),
    ],
    [
        inp(
            S8,
            "reminder",
            "Remind me to water",
            "yes_no",
            False,
            "On or off",
            "the saved value",
            "",
        ),
    ],
    [
        act(
            S8,
            "water",
            "I watered it",
            "Notes today as the last watering of the card's plant.",
            S8,
            call="waterPlant",
            sends=[snd("my_plant_id", "listMyPlants.my_plants.my_plant_id")],
            stands="a button on each card",
            says="Noted. The ring starts again.",
            fails=[
                fail("already_watered", "Already watered today.", "Nothing to do."),
                fail(
                    "plant_not_found",
                    "This plant is not in your list any more.",
                    "The list loads again.",
                ),
            ],
        ),
        act(
            S8,
            "remind",
            "Save reminder",
            "Saves the reminder switch of a card. Turning it on asks for notifications and sets a "
            "reminder on this phone for the day the plant is due.",
            S8,
            call="setReminder",
            sends=[
                snd("my_plant_id", "listMyPlants.my_plants.my_plant_id"),
                snd("reminder_on", "typed.reminder"),
            ],
            stands="the switch of each card saves as soon as it is turned",
            says="Reminder saved.",
            fails=[
                fail(
                    "plant_not_found",
                    "This plant is not in your list any more.",
                    "The list loads again.",
                )
            ],
        ),
        act(S8, "to_shop", "Buy a plant", "Opens the shop.", S3),
    ],
    [
        moment(
            S8,
            "refused_notifications",
            "the phone says no to notifications",
            "The switch goes back to off.",
            "Notifications are off for this app. Turn them on in the phone's settings.",
            "Open settings",
        )
    ],
    ["RUL-005", "RUL-006", "RUL-007"],
    tests(
        S8,
        (
            "a plant watered 3 days ago that wants water every 4",
            "the screen opens",
            "its ring is three quarters full and it says Days until the next water: 1",
            ("RUL-006",),
        ),
        (
            "a plant that is due",
            "I watered it is pressed",
            "the ring empties and the chart's last bar grows",
            ("RUL-006", "RUL-007"),
        ),
        (
            "a customer with no plants",
            "the screen opens",
            "it says there are no plants yet",
            ("RUL-005",),
        ),
    ),
    ["Care cards with a ring, a reminder switch and the weekly chart."],
    works_on=["listMyPlants", "waterPlant", "setReminder"],
    opened_from=[S9],
    from_outside=["a watering reminder is tapped"],
    place=3,
)

screen(
    S9,
    "me",
    "Me",
    "/me",
    "A customer sees their orders, signs out or deletes the account.",
    "Where are my orders, and how do I leave?",
    "profile",
    [*LOAD, ("empty", "no order yet"), ("confirm", "the delete dialog is open")],
    [
        part(S9, "title", "The screen title.", "Me"),
        part(S9, "name", "The customer's name.", "{name}", sources=["getMe.name"]),
        part(S9, "email", "The email address.", "{email}", sources=["getMe.email"]),
        part(S9, "orders_title", "Heading of the orders.", "My orders"),
        part(
            S9,
            "orders",
            "Each row: order number, state and total, newest first.",
            "Each row shows the order number, its state and the total.",
            sources=["getMe.orders"],
        ),
        part(S9, "no_orders", "Shown when there is no order.", "No orders yet.", modes=["empty"]),
        part(
            S9,
            "confirm_title",
            "Dialog title.",
            "Delete your account?",
            modes=["confirm"],
            rules=["RUL-009"],
        ),
        part(
            S9,
            "confirm_text",
            "Dialog text.",
            "Your orders and plants are removed. This cannot be undone.",
            modes=["confirm"],
        ),
        loading(S9, "Loading your account..."),
        error(S9, "Your account did not load. Try again."),
    ],
    [],
    [
        act(
            S9,
            "open_order",
            "Open order",
            "Opens the order the customer taps.",
            S7,
            hands=["order_id"],
            stands="a row of My orders",
        ),
        act(S9, "sign_out", "Sign out", "Signs out on this phone.", S1, empties=["me"]),
        act(
            S9,
            "delete",
            "Delete account",
            "Opens the confirm dialog.",
            S9,
            danger="Removes everything.",
        ),
        act(S9, "keep", "Keep my account", "Closes the dialog.", S9),
        act(
            S9,
            "confirm_delete",
            "Yes, delete my account",
            "Removes the account on the server and signs out.",
            S1,
            call="deleteAccount",
            empties=["me"],
            says="Your account was deleted.",
            danger="Removes everything.",
            fails=[
                fail(
                    "order_open",
                    "An order is still on its way. You can delete your account after it arrives.",
                    "Keep the account for now.",
                )
            ],
        ),
    ],
    [],
    ["RUL-009"],
    tests(
        S9,
        (
            "a signed-in customer with six orders",
            "Me opens",
            "all six orders show with their states",
            (),
        ),
        (
            "a customer with an open order",
            "Yes, delete my account is pressed",
            "it refuses and says why",
            ("RUL-009",),
        ),
        (
            "a customer with no order",
            "the account is deleted",
            "the welcome screen opens",
            ("RUL-009",),
        ),
        ("a signed-in customer", "Sign out is pressed", "the welcome screen opens", ()),
    ),
    ["Orders, sign out, delete account."],
    works_on=["getMe", "deleteAccount"],
    opened_from=[S7],
    place=4,
)

screen(
    S10,
    "orders_to_pack",
    "Orders to pack",
    "/staff/orders",
    "Shop staff see the open orders and move each one forward.",
    "What do I pack next?",
    "list",
    [*LOAD, ("empty", "no order is open"), ("confirm", "the cancel dialog is open")],
    [
        part(S10, "title", "The screen title.", "Orders to pack"),
        part(S10, "signed_in", "Who is working.", "Signed in as {name}", sources=["me.name"]),
        part(
            S10,
            "list",
            "One card for each open order, oldest first: number, who gets it, what is in it, and its "
            "step, with the button for the next step.",
            "Each card shows the number, the name, the plants and the step.",
            sources=["listOpenOrders.orders"],
            rules=["RUL-004"],
        ),
        part(
            S10,
            "empty",
            "Shown when nothing is open.",
            "Nothing to pack. Well done.",
            modes=["empty"],
        ),
        part(S10, "confirm_title", "Dialog title.", "Cancel this order?", modes=["confirm"]),
        part(
            S10,
            "confirm_text",
            "Dialog text.",
            "The customer sees it as cancelled and the plants go back in stock.",
            modes=["confirm"],
        ),
        loading(S10, "Loading the orders..."),
        error(S10, "The orders did not load. Try again."),
    ],
    [],
    [
        act(
            S10,
            key,
            label,
            does,
            S10,
            call="moveOrder",
            sends=[snd("order_id", "listOpenOrders.orders.order_id"), snd("to", f"fixed.{to}")],
            stands="a button on an order card",
            says=said,
            when=[(cond, "")],
            fails=[
                fail("wrong_step", "This order moved on already.", "The list loads again."),
                fail("order_not_found", "This order is gone.", "The list loads again."),
            ],
        )
        for key, label, does, to, said, cond in [
            (
                "start_packing",
                "Start packing",
                "Moves a placed order to Being packed.",
                "packing",
                "Packing started.",
                "the order is Placed",
            ),
            (
                "mark_packed",
                "Packed",
                "Moves an order that is being packed to Packed.",
                "packed",
                "Marked as packed.",
                "the order is Being packed",
            ),
            (
                "mark_sent",
                "Send out",
                "Moves a packed order to On the way; the customer is told.",
                "on_the_way",
                "On its way.",
                "the order is Packed",
            ),
            (
                "mark_delivered",
                "Delivered",
                "Moves an order on the way to Delivered.",
                "delivered",
                "Marked as delivered.",
                "the order is On the way",
            ),
        ]
    ]
    + [
        act(
            S10,
            "ask_cancel",
            "Cancel order",
            "Opens the confirm dialog for this order.",
            S10,
            when=[("the order is Placed or Being packed", "")],
        ),
        act(S10, "keep_order", "Keep order", "Closes the dialog.", S10),
        act(
            S10,
            "confirm_cancel",
            "Yes, cancel it",
            "Cancels the order; its plants go back in stock.",
            S10,
            call="moveOrder",
            sends=[snd("order_id", "listOpenOrders.orders.order_id"), snd("to", "fixed.cancelled")],
            says="Order cancelled.",
            danger="The customer's order is cancelled.",
            fails=[
                fail("wrong_step", "This order moved on already.", "The list loads again."),
                fail("order_not_found", "This order is gone.", "The list loads again."),
            ],
        ),
        act(S10, "sign_out", "Sign out", "Signs out on this phone.", S1, empties=["me"]),
    ],
    [],
    ["RUL-004", "RUL-005"],
    tests(
        S10,
        (
            "a placed order",
            "Start packing is pressed",
            "the order shows Being packed and its customer sees the same",
            ("RUL-004",),
        ),
        (
            "an order on the way",
            "Delivered is pressed",
            "it leaves the list and its plants are in the customer's My plants",
            ("RUL-005",),
        ),
        (
            "a placed order",
            "Cancel order and then Yes, cancel it are pressed",
            "it leaves the list and the stock rises",
            ("RUL-004",),
        ),
    ),
    ["The staff's only screen."],
    who=SHOPKEEPER,
    works_on=["listOpenOrders", "moveOrder"],
    opened_from=[S2],
    place=1,
    not_allowed="Customers see their own first screen instead.",
)


def rule(
    i, text, screens, calls, exceptions="", figures=(), formula="", inputs=(), expected="", said=""
):
    return {
        "id": i,
        "text": text,
        "exceptions": exceptions,
        "figures": list(figures),
        "screens": list(screens),
        "operations": list(calls),
        "people": [CUSTOMER, STAFF] if S10 in screens else [CUSTOMER],
        "example": {"formula": formula, "inputs": list(inputs), "expected": expected, "text": said},
    }


RULES = [
    rule(
        "RUL-001",
        "The total of a cart and of an order is the sum of price times number of each line. "
        "Delivery is free.",
        [S5, S6, S7],
        ["getCart", "placeOrder"],
        formula="sum(quantity * price)",
        inputs=["quantity=1, 2", "price=24900, 19900"],
        expected="64700",
        said="One plant at 249 and two at 199 make 647.",
    ),
    rule(
        "RUL-002",
        "A plant with no stock is out of stock and cannot be added. A cart never holds more of a "
        "plant than the shop has. Placing an order lowers the stock; cancelling an order raises it.",
        [S3, S4, S5],
        ["addToCart", "changeCartLine", "placeOrder", "moveOrder"],
        formula="stock - ordered",
        inputs=["stock=5", "ordered=2"],
        expected="3",
        said="5 in stock and 2 ordered leaves 3.",
    ),
    rule(
        "RUL-003",
        "Payment is practice only: no money moves. The card that is refused is always refused; then "
        "no order is made, the stock stays and the cart stays. The card that works is always accepted.",
        [S6],
        ["placeOrder"],
    ),
    rule(
        "RUL-004",
        "An order goes Placed, Being packed, Packed, On the way, Delivered, one step at a time, and "
        "only staff move it. Staff may cancel it while it is Placed or Being packed.",
        [S7, S10],
        ["moveOrder", "getOrder", "listOpenOrders"],
    ),
    rule(
        "RUL-005",
        "When an order is delivered, each plant of it appears once in the customer's My plants, named "
        "after the plant, watered today and with the reminder off. A plant already there stays as it is.",
        [S8, S10],
        ["moveOrder", "listMyPlants"],
    ),
    rule(
        "RUL-006",
        "The care ring is the days since the last watering as a share of the days between waterings, "
        "never more than full. A full ring means Water now.",
        [S8],
        ["listMyPlants"],
        formula="min(100, round(days * 100 / every))",
        inputs=["days=3", "every=4"],
        expected="75",
        said="Watered 3 days ago, wants water every 4 days: the ring is 75 percent full.",
    ),
    rule(
        "RUL-007",
        "The chart counts the waterings of all the customer's plants in each of the last six weeks, "
        "the week of today last.",
        [S8],
        ["listMyPlants"],
    ),
    rule(
        "RUL-008",
        "A sign-in code is valid for 10 minutes. At most 5 codes are sent in 10 minutes to one address.",
        [S2],
        ["requestCode", "signIn"],
        figures=["10 minutes"],
    ),
    rule(
        "RUL-009",
        "An account can be deleted only when no order is placed, being packed, packed or on the way. "
        "Deleting removes the account, its cart, orders, plants and waterings.",
        [S9],
        ["deleteAccount"],
    ),
]

MESSAGES = [
    {
        "id": "MSG-001",
        "when": "staff send an order out",
        "to": [CUSTOMER],
        "to_whom": "the customer who ordered",
        "channel": "push",
        "text_key": "message.msg_001",
        "text": "Your order {number} is on the way.",
        "opens": S7,
        "with_values": ["order_id"],
        "switch": "",
        "if_refused": "The customer still sees the step on the order screen.",
    },
    {
        "id": "MSG-002",
        "when": "a plant with the reminder on is due for water",
        "to": [CUSTOMER],
        "to_whom": "the owner of the plant",
        "channel": "push",
        "text_key": "message.msg_002",
        "text": "Time to water {nickname}.",
        "opens": S8,
        "with_values": [],
        "switch": "The plant's reminder must be on.",
        "if_refused": "Nothing is sent; the ring still shows Water now.",
    },
]

PHONE = [
    {
        "id": "PHN-01",
        "ability": "push_local",
        "asked_when": "when the customer turns on a watering reminder",
        "asks_with": "the phone's own question about notifications",
        "if_refused": "The reminder switch goes back to off and a line says how to turn it on.",
        "iphone": "The usual notification question.",
        "android": "The usual notification question.",
        "expo_part": "expo-notifications",
        "screens": [S8],
    }
]

EVERYWHERE = [
    line("EVW.failed", "Something went wrong on our side. Try again in a minute.", "server"),
    line("EVW.no_internet", "No internet. Try again when you are online.", "network"),
]


def step(screen_id, action, does, hands="", worries=""):
    return {
        "screen": screen_id,
        "action": f"{screen_id}.{action}" if action else "",
        "does": does,
        "hands_over": hands,
        "worries": worries,
    }


def path(i, name, who, starts, done, half, others, steps, branches=()):
    return {
        "id": i,
        "name": name,
        "who": list(who),
        "starts": starts,
        "left_half_way": half,
        "others_see": others,
        "done_when": [line(f"{i}.done.1", done, "done")],
        "steps": steps,
        "branches": [
            {"id": f"{i}.branch.{n}", "at": at, "case": case, "way_out": way, "leads_to": to}
            for n, (at, case, way, to) in enumerate(branches, 1)
        ],
    }


PATHS = [
    path(
        "FLW-001",
        "First order",
        BUYER,
        S1,
        "The order shows as Placed and the cart is empty.",
        "The cart is kept on the server.",
        "Staff see the new order in Orders to pack.",
        [
            step(S1, "start", "Presses Sign in."),
            step(S2, "send_code", "Types the email and asks for a code."),
            step(S2, "come_in", "Types the code and comes in.", worries="The code is wrong."),
            step(S3, "open_plant", "Taps a plant.", "plant_id"),
            step(S4, "add_to_cart", "Adds it.", worries="Out of stock."),
            step(S4, "see_cart", "Opens the cart."),
            step(S5, "checkout", "Goes to checkout."),
            step(S6, "pay", "Pays and orders.", "order_id", "The card is refused."),
            step(S7, "", "Sees the order as Placed."),
        ],
        [(8, "The card is refused.", "Pick the card that works and pay again.", S6)],
    ),
    path(
        "FLW-002",
        "The shop packs and the customer watches",
        SHOPKEEPER,
        S10,
        "The order is Delivered and its plants are in the customer's My plants.",
        "The order stays at its step.",
        "The customer sees each step on the order screen.",
        [
            step(S10, "start_packing", "Starts packing."),
            step(S10, "mark_packed", "Marks it packed."),
            step(S10, "mark_sent", "Sends it out.", worries="The wrong order."),
            step(S10, "mark_delivered", "Marks it delivered."),
        ],
        [(1, "A plant is damaged.", "Cancel order.", S10)],
    ),
    path(
        "FLW-003",
        "Care for a plant",
        BUYER,
        S8,
        "The ring starts again and the reminder is saved.",
        "Nothing is lost.",
        "Nobody else sees it.",
        [
            step(S8, "water", "Notes that the plant was watered."),
            step(S8, "remind", "Turns the reminder on.", worries="The phone says no."),
        ],
    ),
    path(
        "FLW-004",
        "Leave",
        BUYER,
        S9,
        "The welcome screen shows and the account is gone.",
        "Nothing is deleted until Yes, delete my account.",
        "Staff no longer see the customer's orders.",
        [
            step(S9, "delete", "Presses Delete account."),
            step(S9, "confirm_delete", "Confirms.", worries="An order is still open."),
            step(S1, "", "Sees the welcome screen."),
        ],
        [(1, "Only signing out.", "Sign out.", S1)],
    ),
]

PEOPLE = [
    {
        "id": CUSTOMER,
        "name": "customer",
        "first_screen": S3,
        "main_places": [S3, S5, S8, S9],
        "lines": [],
    },
    {
        "id": STAFF,
        "name": "staff",
        "first_screen": S10,
        "main_places": [S10],
        "lines": [],
    },
]

APP = [
    line("APP.name", "Green Corner", "name"),
    line("APP.sentence", "Buy house plants and keep them alive.", "sentence"),
]

COLOURS = [
    ("ground", "#F5F6F1", "#131712", "The screen behind everything."),
    ("card", "#FFFFFF", "#1D231C", "Cards, rows and dialogs."),
    ("text", "#1C2419", "#EDF2EA", "Main text."),
    ("quiet_text", "#4C5947", "#AFBBA9", "Small notes and labels."),
    ("line", "#D9DFD3", "#343D32", "Thin dividers."),
    ("main", "#2C6A3F", "#8ED39F", "The main button."),
    ("text_on_main", "#FFFFFF", "#0A1C0F", "Words on the main button."),
    ("second", "#8A4B24", "#F0B48C", "Terracotta tags and the care ring."),
    ("text_on_second", "#FFFFFF", "#2A1306", "Words on a terracotta tag."),
    ("success", "#1E6E45", "#6CD39A", "Delivered and saved."),
    ("text_on_success", "#FFFFFF", "#07200F", "Words on a success tag."),
    ("warning", "#7A5300", "#F2C15A", "Water now and few left."),
    ("text_on_warning", "#FFFFFF", "#241800", "Words on a warning tag."),
    ("error", "#A8261C", "#FF9488", "Errors and refusals."),
    ("text_on_error", "#FFFFFF", "#2B0906", "Words on an error banner."),
]


def use(role, family, points, weight, height, note):
    return {
        "role": role,
        "family": family,
        "points": points,
        "weight": weight,
        "line_height": height,
        "note": note,
    }


LOOK = {
    "number": 1,
    "name": "Potting bench",
    "idea": "A calm plant shop: warm off-white ground, white cards, leaf green for actions and "
    "terracotta for care.",
    "recommended": True,
    "colours": [
        {"role": r, "light": light, "dark": dark, "used_for": u} for r, light, dark, u in COLOURS
    ],
    "own_colours": [],
    "other_colours": [],
    "other_name": "",
    "shares": "",
    "mend": "",
    "first_sight": "Phone of 390 x 844.",
    "fonts": [
        {
            "name": "Georgia titles, system text",
            "why": "The phone's own fonts: no font file needed.",
            "uses": [
                use("display", "Georgia", 28, 700, 1.2, "The screen title."),
                use("body", "system-ui", 17, 400, 1.4, "Cards and sentences."),
                use("label", "system-ui", 14, 600, 1.3, "Labels and tags."),
            ],
        }
    ],
    "shapes": "Rounded cards, 14 points",
    "corner_points": 14,
    "spacing": "8 point grid",
    "spacing_points": 8,
    "depth": "Soft: a thin line and a faint shadow",
    "icons": "Line icons, a leaf for a missing plant picture",
    "pictures": "Bright photos of one potted plant on a plain light ground, no people, no lettering",
    "touch_feedback": "A light press shade",
    "sound": "None",
    "motion": [
        {
            "what": "The care ring fills",
            "why": "Shows how close the next watering is",
            "how_fast": "300 ms",
            "without_motion": "It is drawn filled.",
        }
    ],
    "parts": [
        {
            "component": "PrimaryButton",
            "looks": "Full width, leaf green, words in white.",
            "states": "normal, pressed, grey",
        }
    ],
    "spoilers": [],
    "patterns": [],
}

COMPONENTS = [
    ("TitleBlock", "Shows the screen title.", "A title in Georgia and an optional line."),
    ("TextField", "Takes one typed value.", "A label, the typed text and a message under it."),
    ("PrimaryButton", "Runs the main action.", "One label in white on leaf green."),
    ("SecondaryButton", "Runs a smaller action.", "One label in leaf green on the card colour."),
    ("PlantCard", "One plant in the shop.", "Photo, name, price, or Out of stock."),
    (
        "PlantPicture",
        "A large photo of a plant.",
        "The photo, or a leaf drawing when there is none.",
    ),
    ("CartRow", "One cart line.", "Small photo, name, minus and plus, line total, Remove."),
    ("OrderCard", "One order.", "Number, name, plants, state tag and the next-step button."),
    ("FilterChips", "Chooses one of a few.", "Small chips in a row; one is chosen."),
    ("Toggle", "An on and off switch.", "A label and a switch."),
    ("StepTrack", "The steps of an order.", "Five steps in a column, done ones ticked."),
    ("MapCard", "The shop and the door on a map.", "A map with pins on a card."),
    (
        "CareCard",
        "One owned plant.",
        "Photo, nickname, care ring, watering button, reminder switch.",
    ),
    ("WaterChart", "Waterings by week.", "Six upright bars with a short title."),
    ("InfoCard", "Facts of a thing.", "Label and value pairs on the card colour."),
    ("Banner", "Loading, saving or error line.", "One line of text on a coloured strip."),
    ("EmptyNote", "An empty list and what to do.", "One sentence and one button."),
    ("ConfirmDialog", "Asks one yes or no question.", "A question, a short line and two buttons."),
    (
        "PlaceBar",
        "Leads to the main places.",
        "Places in a fixed order, each with a sign and a word.",
    ),
]

LIST_PART = {S3: "PlantCard", S5: "CartRow", S8: "CareCard", S10: "OrderCard", S9: "OrderCard"}
NAMED_PART = {
    "title": "TitleBlock",
    "picture": "PlantPicture",
    "steps": "StepTrack",
    "map": "MapCard",
    "chart": "WaterChart",
    "empty": "EmptyNote",
    "no_orders": "EmptyNote",
}


def part_component(sid, p):
    key = p["id"].split(".", 1)[1]
    if key in ("list", "orders"):
        return LIST_PART[sid]
    if key in NAMED_PART:
        return NAMED_PART[key]
    if "confirm" in p["modes"]:
        return "ConfirmDialog"
    if p["modes"]:
        return "Banner"
    return "InfoCard"


INPUT_COMPONENT = {"yes_no": "Toggle", "choice": "FilterChips"}
BAR = "The main places at the bottom edge"


def zone(name, lo, hi, items):
    return {
        "name": name,
        "from_percent": lo,
        "to_percent": hi,
        "stays": True,
        "parts": [{"part": p, "component": c, "place": w} for p, c, w in items],
    }


SCREEN_LOOKS, USED = [], {name: [] for name, _, _ in COMPONENTS}
for w, r in zip(WORKS, ROUTES):  # noqa: B905 (an old python3 has no strict=)
    sid = w["id"]
    top, middle, bottom = [], [], []
    for p in w["parts"]:
        comp = part_component(sid, p)
        (top if comp == "TitleBlock" else middle).append(
            (p["id"], comp, "top" if comp == "TitleBlock" else "middle")
        )
    for i in w["inputs"]:
        middle.append((i["id"], INPUT_COMPONENT.get(i["type"], "TextField"), "middle"))
    for n, a in enumerate(w["actions"]):
        comp = "PrimaryButton" if n == 0 else "SecondaryButton"
        bottom.append((a["id"], comp, "bottom"))
    if r["main_place"]:
        bottom.append(("", "PlaceBar", "bottom edge"))
    zones = [
        zone("top", 0, 15, top),
        zone("middle", 15, 80, middle),
        zone("bottom", 80, 100, bottom),
    ]
    for c in sorted({p["component"] for z in zones for p in z["parts"]}):
        USED[c].append(sid)
    SCREEN_LOOKS.append(
        {
            "id": sid,
            "came_for": w["job"],
            "layouts": [
                {
                    "id": f"{sid}.layout.A",
                    "name": "One column",
                    "idea": "Title at the top, content in the middle, the main button at the bottom.",
                    "recommended": True,
                    "leads": "The main button sits at the bottom, where the thumb reaches.",
                    "grouping": "Title, then the content, then the buttons.",
                    "action_place": "bottom",
                    "bar": BAR if r["main_place"] else "none",
                    "thumb": "The main button is low on the screen.",
                    "zones": zones,
                    "moves": [],
                    "moments": [],
                    "small_phone": "The text wraps; the buttons keep their full width.",
                    "large_text": "Lines grow and cards go under each other; nothing is cut.",
                    "remembered_for": "The shop filter stays until the app is closed."
                    if sid == S3
                    else "Nothing is kept.",
                }
            ],
            "same_in_all": [],
        }
    )

COMPONENT_RECS = [
    {
        "id": f"CMP-{k:02d}",
        "name": name,
        "job": job,
        "holds": holds,
        "states": ["normal"],
        "used_on": USED[name],
        "reader": "Looks the same on every screen where it is used.",
    }
    for k, (name, job, holds) in enumerate(COMPONENTS, 1)
]

PATTERNS = [
    {
        "id": "PAT-01",
        "topic": "bar",
        "name": "Main places",
        "how": "Customers see Shop, Cart, My plants and Me at the bottom, in this order, each with a "
        "sign and a word. Staff see only Orders.",
        "for_looks": [1],
    }
]

# ---------- words ----------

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
        if p["says"]:
            word(p["id"], p["says"])
    for i in w["inputs"]:
        word(i["id"], i["label"], ".label")
    for a in w["actions"]:
        word(a["id"], a["label"])
        for f in a["failures"]:
            word(f["id"], f["says"])

# the words of the choices and of the order's steps
for kind, said in [
    ("all", "All"),
    ("foliage", "Leaves"),
    ("flowering", "Flowers"),
    ("succulent", "Succulents"),
]:
    word(f"{S3}.kind", said, f".{kind}")
for card, said in [("works", "Test card that works"), ("refused", "Test card that is refused")]:
    word(f"{S6}.card", said, f".{card}")
for light, said in [("low", "a shady spot"), ("medium", "some light"), ("bright", "bright light")]:
    word(f"{S4}.care", said, f".{light}")
for name, label in [(s["name"], s["label"]) for s in ORDER["states"]]:
    word(f"{S7}.steps", label, f".{name}")
for m in MESSAGES:
    WORDS.append({"key": m["text_key"], "language": LANG, "text": m["text"], "where": m["id"]})

# ---------- demo rows ----------

PRETEND = []


def row(thing_name, **values):
    PRETEND.append({"thing": thing_name, "set": "typical", "values": values})


ASHA, ROHAN, MEERA = "per-asha", "per-rohan", "per-meera"
row(
    "Person",
    id=ASHA,
    name="Asha Verma",
    email="asha.verma@example.com",
    role="customer",
    joined_on="2026-09-14",
)
row(
    "Person",
    id=ROHAN,
    name="Rohan Das",
    email="rohan.das@example.com",
    role="customer",
    joined_on="2026-12-30",
)
row(
    "Person",
    id=MEERA,
    name="Meera Iyer",
    email="meera.iyer@example.com",
    role="staff",
    joined_on="2026-03-02",
)

# id, name, latin name, kind, light, price (paise), stock, water every days, words
PLANTS = [
    (
        "pl-monstera",
        "Monstera",
        "Monstera deliciosa",
        "foliage",
        "medium",
        64900,
        7,
        7,
        "Big split leaves that fill a corner. Let the top of the soil dry between waterings.",
    ),
    (
        "pl-snake",
        "Snake plant",
        "Dracaena trifasciata",
        "succulent",
        "low",
        34900,
        12,
        14,
        "Upright sword leaves that put up with almost anything, even a dim room.",
    ),
    (
        "pl-zz",
        "ZZ plant",
        "Zamioculcas zamiifolia",
        "foliage",
        "low",
        44900,
        5,
        14,
        "Glossy leaves, slow growth and very little water. Good for a first plant.",
    ),
    (
        "pl-lily",
        "Peace lily",
        "Spathiphyllum wallisii",
        "flowering",
        "medium",
        39900,
        4,
        5,
        "White flowers and soft leaves that droop when it is thirsty.",
    ),
    (
        "pl-pothos",
        "Money plant",
        "Epipremnum aureum",
        "foliage",
        "low",
        24900,
        20,
        6,
        "A quick trailing vine for a shelf or a hanging pot.",
    ),
    (
        "pl-spider",
        "Spider plant",
        "Chlorophytum comosum",
        "foliage",
        "medium",
        27900,
        9,
        6,
        "Striped arching leaves that send out little plantlets.",
    ),
    (
        "pl-jade",
        "Jade plant",
        "Crassula ovata",
        "succulent",
        "bright",
        19900,
        15,
        12,
        "Thick round leaves on woody stems. It likes a sunny sill.",
    ),
    (
        "pl-aloe",
        "Aloe vera",
        "Aloe barbadensis",
        "succulent",
        "bright",
        22900,
        11,
        14,
        "Fleshy spikes full of gel. Water rarely and give it sun.",
    ),
    (
        "pl-rubber",
        "Rubber plant",
        "Ficus elastica",
        "foliage",
        "medium",
        54900,
        3,
        8,
        "Tall with broad dark leaves. Wipe them now and then.",
    ),
    (
        "pl-areca",
        "Areca palm",
        "Dypsis lutescens",
        "foliage",
        "bright",
        79900,
        2,
        4,
        "Feathery fronds that make any room feel green.",
    ),
    (
        "pl-anthurium",
        "Anthurium",
        "Anthurium andraeanum",
        "flowering",
        "medium",
        59900,
        0,
        5,
        "Waxy red blooms that last for weeks.",
    ),
    (
        "pl-echeveria",
        "Echeveria",
        "Echeveria elegans",
        "succulent",
        "bright",
        14900,
        18,
        10,
        "A small blue-grey rosette for a desk by the window.",
    ),
]
PRICE = {}
NAME = {}
for pid, name, latin, kind, light, price, stock, every, about in PLANTS:
    PRICE[pid], NAME[pid] = price, name
    row(
        "Plant",
        id=pid,
        name=name,
        latin_name=latin,
        kind=kind,
        light=light,
        about=about,
        price=price,
        stock=stock,
        water_every_days=every,
        picture=None,
    )

row("CartLine", id="cl-1", owner=ASHA, plant="pl-pothos", quantity=1)
row("CartLine", id="cl-2", owner=ASHA, plant="pl-jade", quantity=2)

DOOR = (12.9352, 77.6245)
ADDRESS = "14 Lake View Road, Second Floor, Koramangala, Bengaluru"
# number, state, lines, placed, packed, sent, delivered
ORDERS = [
    (
        1037,
        "delivered",
        [("pl-monstera", 1), ("pl-zz", 1), ("pl-lily", 1)],
        "2026-12-18T11:04:00Z",
        "2026-12-18T15:30:00Z",
        "2026-12-19T09:10:00Z",
        "2026-12-19T13:45:00Z",
    ),
    (1042, "cancelled", [("pl-anthurium", 1)], "2026-12-22T17:20:00Z", None, None, None),
    (
        1048,
        "on_the_way",
        [("pl-spider", 2)],
        "2026-12-30T10:15:00Z",
        "2026-12-31T09:00:00Z",
        "2027-01-01T08:30:00Z",
        None,
    ),
    (
        1051,
        "packed",
        [("pl-aloe", 1), ("pl-echeveria", 3)],
        "2026-12-30T19:40:00Z",
        "2026-12-31T16:05:00Z",
        None,
        None,
    ),
    (1054, "packing", [("pl-rubber", 1)], "2026-12-31T12:25:00Z", None, None, None),
    (1056, "placed", [("pl-snake", 1), ("pl-pothos", 2)], "2027-01-01T09:05:00Z", None, None, None),
]
for number, order_state, lines, placed, packed, sent, delivered in ORDERS:
    oid = f"ord-{number}"
    row(
        "Order",
        id=oid,
        owner=ASHA,
        number=f"GC-{number}",
        state=order_state,
        total=sum(PRICE[p] * q for p, q in lines),
        item_count=sum(q for _, q in lines),
        delivery_name="Asha Verma",
        delivery_address=ADDRESS,
        door_latitude=DOOR[0],
        door_longitude=DOOR[1],
        placed_at=placed,
        packed_at=packed,
        sent_at=sent,
        delivered_at=delivered,
    )
    for n, (plant, quantity) in enumerate(lines, 1):
        row(
            "OrderLine",
            id=f"{oid}-{n}",
            of_order=oid,
            plant=plant,
            plant_name=NAME[plant],
            quantity=quantity,
            price=PRICE[plant],
        )

# days before the story day: the Monstera is due in one day, the ZZ is fine, the lily is due now
for mid, plant, nickname, watered, remind in [
    ("my-monstera", "pl-monstera", "Big Monty", "2026-12-26", True),
    ("my-zz", "pl-zz", "Zed", "2026-12-28", False),
    ("my-lily", "pl-lily", "Lily", "2026-12-27", True),
]:
    row(
        "MyPlant",
        id=mid,
        owner=ASHA,
        plant=plant,
        nickname=nickname,
        last_watered_on=watered,
        reminder_on=remind,
    )
for n, (mid, day) in enumerate(
    [
        ("my-monstera", "2026-12-26"),
        ("my-monstera", "2026-12-19"),
        ("my-zz", "2026-12-28"),
        ("my-zz", "2026-12-19"),
        ("my-lily", "2026-12-27"),
        ("my-lily", "2026-12-22"),
        ("my-lily", "2026-12-19"),
        ("my-monstera", "2026-12-05"),
        ("my-lily", "2026-12-12"),
        ("my-zz", "2026-11-30"),
        ("my-monstera", "2026-11-25"),
        ("my-lily", "2026-12-02"),
    ],
    1,
):
    row("Watering", id=f"wat-{n:02d}", my_plant=mid, watered_on=day)

RECIPES = [
    {
        "thing": "Plant",
        "more": "Keep the twelve plants. Give each a photo: find one per plant with find_image and add "
        "{ thing: 'Plant', values: { id, picture } } with the plant's own id to shared/demo, so it "
        "replaces only the picture.",
        "empty": "The shop says No plants match.",
    },
    {
        "thing": "Person",
        "more": "Rohan Das is the customer with nothing yet: give him no cart, orders or plants.",
        "empty": "Nobody can sign in without an account; a new address makes one.",
    },
    {
        "thing": "Order",
        "more": "Orders of Asha Verma with lines whose prices add up to the total.",
        "empty": "Me says No orders yet.",
    },
    {
        "thing": "MyPlant",
        "more": "Plants of Asha Verma with a watering history over six weeks.",
        "empty": "My plants says there are no plants yet.",
    },
]

CHARACTER = {
    "in_short": "Green Corner is a small, friendly plant shop that also helps you keep what you buy "
    "alive.",
    "answers": [],
    "world": "A neighbourhood plant nursery, on a phone.",
    "must_hold": [
        "Words are plain, short and friendly.",
        "Money is shown in the app's currency.",
        "Nothing real is charged, and the app says so at checkout.",
    ],
    "must_not": [
        "No real payment and no card numbers.",
        "No words that blame the customer.",
    ],
}

PAGE = {
    "in_short": "A plant shop: buy plants with a pretend payment, follow the order, and care for your "
    "plants with reminders. Staff pack the orders.",
    "will_be_built": [
        "Sign in with an email code.",
        "Shop with photos and a filter, a plant page, a cart and a checkout.",
        "Order status with steps and a map.",
        "My plants with care rings, a chart and reminders.",
        "Me with orders, sign out and delete account.",
        "Orders to pack for shop staff.",
    ],
    "differs": [],
    "looks": ["Potting bench: warm off-white, white cards, leaf green and terracotta."],
    "research_note": "Written by hand as a stand-in. Not written by the Spec agent.",
}

START = """# Build book: Green Corner (plant shop)

**STAND-IN:** the texts of this book were written by hand for a test, not by the Spec agent.

This book says what to build: ten screens, seven kinds of data, sixteen server calls, nine rules and four journeys,
for two kinds of people: customers and shop staff.
The foundation gives every screen these: the bar at the bottom, the text fields, the buttons, the banners for loading and errors.
Every name a screen needs is written in records.json; nothing here names a runtime call.
"""


BOOK = {
    "schema": "spec.book.v1",
    "meta": {
        "name": "Green Corner",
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
