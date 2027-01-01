#!/usr/bin/env python3
"""Writes the coffee pre-order book, a STAND-IN build book (spec.book.v1): the proof book of Phase 6.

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
CUSTOMER = "ROL-001"
MENU, DRINK, FORM, ORDER, ORDERS, FAVOURITES = [f"SCR-{n:03d}" for n in range(1, 7)]
BACK_ONLINE = "Says: No internet. Try again when you are online."


# ---------- small builders (every key the schema asks for is always present) ----------


def line(i, text, topic=""):
    return {"id": i, "text": text, "topic": topic}


def thing(i, name, label, means, how_many, whose, screens, fields, states=(), moves=()):
    return {
        "id": i,
        "name": name,
        "label": label,
        "means": means,
        "how_many": how_many,
        "whose": whose,
        "screens": list(screens),
        "fields": [{**f, "id": f"{i}.{f['name']}"} for f in fields],
        "states": list(states),
        "moves": list(moves),
    }


def field(name, type_, means, required=True, choices=(), refers_to="", limits=""):
    return {
        "id": "",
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


def state(i, name, label, means, start=False, final=False):
    return {"id": i, "name": name, "label": label, "means": means, "start": start, "final": final}


def move(i, frm, to, who, by, others_see):
    return {
        "id": i,
        "frm": frm,
        "to": to,
        "who": who,
        "by": by,
        "others_see": others_see,
        "message": "",
    }


def value(name, type_, required=True, ref="", means="", many=False):
    return {
        "name": name,
        "type": type_,
        "many": many,
        "required": required,
        "ref": ref,
        "means": means,
        "of": "",
        "with_error": "",
    }


def copies(thing_name, *names, optional=()):
    """Values that are fields of a thing, with the type the thing gives them."""
    fields = {f["name"]: f for f in BY_NAME[thing_name]["fields"]}
    return [
        value(n, fields[n]["type"], required=n not in optional, ref=f"{thing_name}.{n}")
        for n in names
    ]


def err(code, when, status):
    return {"code": code, "when": when, "status": status}


def op(i, name, method, path, does, ins, outs, errors, screens, reloads=(), live=""):
    return {
        "id": i,
        "name": name,
        "method": method,
        "path": path,
        "does": does,
        "sign_in": False,
        "who": [CUSTOMER],
        "whose": "the one customer of this app; nobody signs in",
        "ins": ins,
        "outs": outs,
        "errors": [*errors, err("server", "the server failed", 500)],
        "second_call": "",
        "all_or_nothing": "",
        "paging": "none",
        "live": live,
        "reloads": list(reloads),
        "screens": list(screens),
    }


def part(key, what, says="", sources=(), modes=(), missing="", rules=(), fmt="text", instead=""):
    return {
        "id": key,
        "what": what,
        "says": says,
        "sources": list(sources),
        "format": fmt,
        "missing": missing,
        "longest": "",
        "modes": list(modes),
        "in_place_of": instead,
        "rules": list(rules),
    }


def inp(key, label, what, type_, required, limits, starts, wrong=""):
    return {
        "id": key,
        "label": label,
        "what": what,
        "type": type_,
        "required": required,
        "limits": limits,
        "starts_as": starts,
        "when_wrong": wrong,
        "kept": "What was chosen stays until the screen is left.",
        "writes": "",
    }


def fail(code, says, nxt, leads=""):
    return {
        "id": "",
        "code": code,
        "mode": "",
        "kept": "The screen stays as it is.",
        "says": says,
        "next": nxt,
        "leads_to": leads,
    }


def act(
    key,
    label,
    does,
    stands,
    leads,
    call="",
    sends=(),
    hands=(),
    when=(),
    says="",
    fails=(),
    back="",
    danger="",
    lost="",
):
    return {
        "id": key,
        "label": label,
        "does": does,
        "stands": stands,
        "works_when": [{"condition": c, "says_otherwise": s} for c, s in when],
        "operation": call,
        "sends": [{"name": n, "comes_from": c} for n, c in sends],
        "never": [],
        "second_press": "Pressing it again does nothing while it works." if call else "",
        "locked": "The button is grey while the call runs." if call else "",
        "danger": danger,
        "changes": "",
        "says": says,
        "leads_to": leads,
        "hands_over": list(hands),
        "back_from_there": back,
        "reloads": [],
        "empties": [],
        "failures": list(fails),
        "no_internet": BACK_ONLINE if call else "",
        "answer_lost": lost,
        "others_see": "",
        "other_ways": [],
    }


WORKS, ROUTES, BRIEFS, SCREEN_LOOKS = [], [], [], []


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
    rules,
    tests,
    handover,
    layout,
    needs=(),
    works_on=(),
    opened_from=(),
    place=0,
    back="",
    when_missing="",
    moments=(),
):
    """`layout`: idea, what leads, and three zones of (key of the element, component)."""
    full = lambda key: f"{sid}.{key}"  # noqa: E731
    for record in (*parts, *inputs, *actions):
        record["id"] = full(record["id"])
    for p in parts:
        p["in_place_of"] = full(p["in_place_of"]) if p["in_place_of"] else ""
    for a in actions:
        a["failures"] = [{**f, "id": f"{a['id']}.{f['code']}"} for f in a["failures"]]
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
            "moments": [
                {
                    "id": full(f"moment.{key}"),
                    "moment": when,
                    "happens": happens,
                    "says": "",
                    "can_do": can_do,
                    "question": "",
                    "leads_to": sid,
                }
                for key, when, happens, can_do in moments
            ],
            "rules": list(rules),
            "handover": [
                line(full(f"handover.{k}"), t, "screen") for k, t in enumerate(handover, 1)
            ],
            "reader_order": [p["id"] for p in parts],
            "for_everybody": [],
            "tests": [
                {"id": full(f"test.{n}"), "given": g, "when": w, "then": t, "rules": list(r)}
                for n, (g, w, t, r) in enumerate(tests, 1)
            ],
            "still_open": [],
        }
    )
    ROUTES.append(
        {
            "id": sid,
            "name": name,
            "path": path,
            "needs": [{"name": n, "type": t, "means": m, "required": True} for n, t, m in needs],
            "works_on": list(works_on),
            "who": [CUSTOMER],
            "sign_in": "not_needed",
            "not_allowed": "",
            "when_missing": when_missing,
            "back": back,
            "after_leaving": "",
            "opened_from": list(opened_from),
            "from_outside": [],
            "main_place": place,
            "main_for": [CUSTOMER] if place else [],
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
    idea, leads, top, middle, bottom = layout
    if place:
        bottom = [*bottom, ("", "PlaceBar")]
    zones = [("top", 0, 15, top), ("middle", 15, 82, middle), ("bottom", 82, 100, bottom)]
    for _, _, _, items in zones:
        for _, component in items:
            if sid not in USED[component]:
                USED[component].append(sid)
    SCREEN_LOOKS.append(
        {
            "id": sid,
            "came_for": job,
            "layouts": [
                {
                    "id": full("layout.A"),
                    "name": "One column",
                    "idea": idea,
                    "recommended": True,
                    "leads": leads,
                    "grouping": "More room between groups than inside a group; no box round a group.",
                    "action_place": "bottom",
                    "bar": "The main places at the bottom edge" if place else "none",
                    "thumb": "What is pressed most is in the lower half.",
                    "zones": [
                        {
                            "name": n,
                            "from_percent": lo,
                            "to_percent": hi,
                            "stays": n != "middle",
                            "parts": [
                                {"part": full(k) if k else "", "component": c, "place": n}
                                for k, c in items
                            ],
                        }
                        for n, lo, hi, items in zones
                    ],
                    "moves": [],
                    "moments": [],
                    "small_phone": "The text wraps; the buttons keep their full width.",
                    "large_text": "Lines grow and go under each other; nothing is cut.",
                    "remembered_for": "Nothing is kept.",
                }
            ],
            "same_in_all": [],
        }
    )


LOADS = ("loading", "while the screen loads")
FAILS = ("error", "the screen could not be loaded")


def loading(what):
    return part("loading", "Shown while the screen loads.", what, modes=["loading"])


def error(what):
    return part(
        "error",
        "Shown when the screen did not load, with a way to try again.",
        what,
        modes=["error"],
    )


# ---------- things ----------

CATEGORIES = ["hot_coffee", "cold_coffee", "tea"]
SHADES = ["dark", "amber", "milky"]
SIZES = ["small", "regular", "large"]
MILKS = ["none", "dairy", "oat", "almond"]
STATES = ["placed", "being_made", "ready", "collected", "cancelled"]
ME = "the one customer of this app"

THINGS = [
    thing(
        "ENT-001",
        "Drink",
        "Drink",
        "One drink on the menu. The same menu at every café.",
        "12 drinks",
        "the cafés",
        [MENU, DRINK, FORM, FAVOURITES],
        [
            field("id", "id", "Unique code of the drink."),
            field("name", "text", "What it is called.", limits="2 to 30 letters"),
            field(
                "about", "text", "One plain sentence on what is in it.", limits="up to 120 letters"
            ),
            field("category", "choice", "Where it stands on the menu.", choices=CATEGORIES),
            field(
                "shade",
                "choice",
                "The colour of the drink in the drawn cup: dark, amber or milky.",
                choices=SHADES,
            ),
            field("price", "money", "The price of one small cup with no extras."),
            field(
                "usual_milk", "choice", "The milk it is made with unless changed.", choices=MILKS
            ),
            field("sold_out", "yes_no", "Yes when it cannot be ordered today."),
            field("favourite", "yes_no", "Yes when the customer keeps it as a favourite."),
        ],
    ),
    thing(
        "ENT-002",
        "Cafe",
        "Café",
        "One café of the chain, where an order is picked up.",
        "3 cafés",
        "the chain",
        [FORM, ORDER],
        [
            field("id", "id", "Unique code of the café."),
            field("name", "text", "The part of town it is in."),
            field("address", "text", "The street and the landmark."),
            field("hours", "text", "The opening hours as people read them. Only shown."),
            field("is_open", "yes_no", "Yes when the café takes orders. The café sets it itself."),
        ],
    ),
    thing(
        "ENT-003",
        "Order",
        "Order",
        "One drink, one or more cups of it, to be picked up at a café.",
        "a handful",
        ME,
        [ORDER, ORDERS],
        [
            field("id", "id", "Unique code of the order."),
            field(
                "number",
                "whole_number",
                "The number called out at the counter. One more than the highest so far.",
            ),
            field("drink", "reference", "Which drink.", refers_to="Drink"),
            field("drink_name", "text", "The drink's name when it was ordered."),
            field("size", "choice", "The size of the cup.", choices=SIZES),
            field("milk", "choice", "The milk in it.", choices=MILKS),
            field("extra_shot", "yes_no", "Yes for an extra shot of coffee."),
            field("vanilla", "yes_no", "Yes for vanilla syrup."),
            field("quantity", "whole_number", "How many cups, all the same.", limits="1 to 6"),
            field("total", "money", "What all cups cost together, worked out by RUL-001."),
            field("cafe", "reference", "Where it is picked up.", refers_to="Cafe"),
            field("cafe_name", "text", "The café's name when it was ordered."),
            field(
                "customer_name", "text", "The name written on the cup.", limits="2 to 30 letters"
            ),
            field(
                "note", "text", "A wish for the café.", required=False, limits="up to 120 letters"
            ),
            field("state", "choice", "How far the order is.", choices=STATES),
            field("placed_at", "moment", "When it was ordered."),
            field("pickup_at", "moment", "When the customer comes for it."),
        ],
        [
            state(
                "STA-001",
                "placed",
                "Placed",
                "The café has the order and has not started.",
                start=True,
            ),
            state("STA-002", "being_made", "Being made", "The café is making it."),
            state("STA-003", "ready", "Ready", "It waits at the counter."),
            state("STA-004", "collected", "Collected", "The customer has it.", final=True),
            state("STA-005", "cancelled", "Cancelled", "The customer cancelled it.", final=True),
        ],
        [
            move(
                "MOV-001",
                "placed",
                "being_made",
                "the server, by itself",
                "placeOrder",
                "The order screen shows Being made.",
            ),
            move(
                "MOV-002",
                "being_made",
                "ready",
                "the server, by itself",
                "placeOrder",
                "The order screen shows Ready.",
            ),
            move(
                "MOV-003",
                "ready",
                "collected",
                "the customer",
                "collectOrder",
                "The order goes to Past.",
            ),
            move(
                "MOV-004",
                "placed",
                "cancelled",
                "the customer",
                "cancelOrder",
                "The order goes to Past.",
            ),
        ],
    ),
]
BY_NAME = {t["name"]: t for t in THINGS}

# ---------- server calls ----------

NO_DRINK = err("drink_not_found", "no drink has this code", 404)
NO_ORDER = err("order_not_found", "no order has this code", 404)
DRINK_ID = value("drink_id", "id", ref="Drink.id")
ORDER_ID = value("order_id", "id", ref="Order.id")

OPS = [
    op(
        "OP-001",
        "listDrinks",
        "GET",
        "/drinks",
        "Gives every drink: hot coffee first, then cold coffee, then tea, and by name inside each.",
        [],
        [value("drinks", "Drink", many=True, ref="Drink.id")],
        [],
        [MENU, FAVOURITES],
    ),
    op(
        "OP-002",
        "getDrink",
        "GET",
        "/drinks/{drink_id}",
        "Gives one drink.",
        [DRINK_ID],
        copies(
            "Drink",
            "id",
            "name",
            "about",
            "category",
            "shade",
            "price",
            "usual_milk",
            "sold_out",
            "favourite",
        ),
        [NO_DRINK],
        [DRINK, FORM],
    ),
    op(
        "OP-003",
        "addFavourite",
        "PUT",
        "/drinks/{drink_id}/favourite",
        "Sets the drink's favourite to yes. When it is yes already, it stays yes.",
        [DRINK_ID],
        copies("Drink", "favourite"),
        [NO_DRINK],
        [DRINK],
        reloads=["getDrink", "listDrinks"],
    ),
    op(
        "OP-004",
        "removeFavourite",
        "DELETE",
        "/drinks/{drink_id}/favourite",
        "Sets the drink's favourite to no. The drink itself stays. When it is no already, it stays no.",
        [DRINK_ID],
        copies("Drink", "favourite"),
        [NO_DRINK],
        [DRINK],
        reloads=["getDrink", "listDrinks"],
    ),
    op(
        "OP-005",
        "listCafes",
        "GET",
        "/cafes",
        "Gives every café, by name.",
        [],
        [value("cafes", "Cafe", many=True, ref="Cafe.id")],
        [],
        [FORM],
    ),
    op(
        "OP-006",
        "placeOrder",
        "POST",
        "/orders",
        "Makes an order in the state placed. The server works out the total by RUL-001 from the drink's "
        "price, gives the next number, copies the names of the drink and the café, and sets pickup_at to "
        "now plus pickup_in minutes. Then it starts the two timed steps of RUL-004.",
        [
            DRINK_ID,
            *copies("Order", "size", "milk", "extra_shot", "vanilla", "quantity"),
            value("cafe_id", "id", ref="Cafe.id"),
            value(
                "pickup_in",
                "whole_number",
                means="minutes from now until pickup: 10 to 60, in steps of 5",
            ),
            *copies("Order", "customer_name", "note", optional=["note"]),
        ],
        [ORDER_ID],
        [
            err("sold_out", "the drink is sold out", 409),
            err("cafe_closed", "the café is not open", 409),
        ],
        [FORM],
        reloads=["listOrders"],
    ),
    op(
        "OP-007",
        "listOrders",
        "GET",
        "/orders",
        "Gives every order, newest first by placed_at.",
        [],
        [value("orders", "Order", many=True, ref="Order.id")],
        [],
        [ORDERS],
        live="again every 15 seconds",
    ),
    op(
        "OP-008",
        "getOrder",
        "GET",
        "/orders/{order_id}",
        "Gives one order and the address of its café.",
        [ORDER_ID],
        [
            value("id", "id", ref="Order.id"),
            value("drink_id", "id", ref="Drink.id", means="the order's drink"),
            *copies(
                "Order",
                "number",
                "drink_name",
                "size",
                "milk",
                "extra_shot",
                "vanilla",
                "quantity",
                "total",
                "cafe_name",
                "customer_name",
                "note",
                "state",
                "pickup_at",
                optional=["note"],
            ),
            value("cafe_address", "text", ref="Cafe.address"),
        ],
        [NO_ORDER],
        [ORDER],
        live="again every 10 seconds",
    ),
    op(
        "OP-009",
        "cancelOrder",
        "PUT",
        "/orders/{order_id}/cancelled",
        "Moves a placed order to cancelled.",
        [ORDER_ID],
        copies("Order", "state"),
        [err("too_late", "the order is not in the state placed any more", 409), NO_ORDER],
        [ORDER],
        reloads=["getOrder", "listOrders"],
    ),
    op(
        "OP-010",
        "collectOrder",
        "PUT",
        "/orders/{order_id}/collected",
        "Moves a ready order to collected.",
        [ORDER_ID],
        copies("Order", "state"),
        [err("not_ready", "the order is not in the state ready", 409), NO_ORDER],
        [ORDER],
        reloads=["getOrder", "listOrders"],
    ),
]

# ---------- components ----------

COMPONENTS = [
    (
        "PageHeader",
        "The top of a page.",
        "The title, the way back on pages that are no main place, and room for one sign.",
    ),
    (
        "DrinkRow",
        "One drink in a list.",
        "The drawn cup, name, sentence and price, or Sold out in place of the price.",
    ),
    (
        "CupDrawing",
        "A drawn drink.",
        "A cup for hot coffee, a tall glass with ice for cold coffee, a small ribbed glass for tea, filled in the drink's shade.",
    ),
    (
        "HeartButton",
        "Keeps a drink as a favourite or not.",
        "A heart, full when it is a favourite.",
    ),
    (
        "ChoiceChips",
        "Chooses one of a few.",
        "Chips or rows, one of them chosen, each with room for a small second line.",
    ),
    ("SwitchRow", "Turns one extra on or off.", "A label, what it adds, and a switch."),
    ("NumberStepper", "Chooses a small number.", "Less, the number, more."),
    ("TextField", "Takes one typed value.", "A label, the typed text and a message under it."),
    ("PrimaryButton", "Runs the main action.", "One label."),
    ("QuietButton", "Runs a smaller action.", "One label."),
    ("InfoLine", "One fact of a drink or an order.", "A line of text, large for a price."),
    (
        "StepTrack",
        "How far an order is.",
        "Four steps, the done ones ticked and the current one marked.",
    ),
    (
        "OrderRow",
        "One order in a list.",
        "Drink and number of cups, café and pickup time, state, total.",
    ),
    (
        "Notice",
        "One line that must be seen.",
        "Loading, an error, sold out, a closed café, a cancelled order.",
    ),
    ("EmptyNote", "An empty list and what to do.", "One sentence and one button."),
    ("ConfirmDialog", "Asks one yes or no question.", "A question, a short line and two buttons."),
    (
        "PlaceBar",
        "Leads to the main places.",
        "Menu, Orders and Favourites, each with a sign and a word.",
    ),
]
USED = {name: [] for name, _, _ in COMPONENTS}

# ---------- the six screens ----------

screen(
    MENU,
    "menu",
    "Menu",
    "/menu",
    "The customer looks through the drinks and opens one.",
    "What can I have?",
    "list",
    [LOADS, FAILS, ("empty", "no drink matches the search and the kind")],
    [
        part("title", "The screen title.", "Menu"),
        part(
            "list",
            "The drinks, one row each: drawn cup, name, sentence, price. A sold-out drink says Sold out in "
            "place of its price and can still be opened.",
            sources=["listDrinks.drinks"],
            rules=["RUL-002"],
        ),
        part(
            "empty",
            "Shown in place of the list when nothing matches.",
            "No drink like that. Try another word or another kind.",
            modes=["empty"],
        ),
        loading("Loading the menu..."),
        error("The menu did not load. Check your connection and try again."),
    ],
    [
        inp(
            "search",
            "Search the menu",
            "Shows only drinks whose name holds what is typed, at each letter, capitals or not.",
            "text",
            False,
            "up to 30 letters",
            "empty",
        ),
        inp(
            "category",
            "Kind",
            "Shows only drinks of this kind, as soon as it is touched. Works together with the search.",
            "choice",
            False,
            "All, hot_coffee, cold_coffee or tea",
            "All",
        ),
    ],
    [
        act(
            "open_drink",
            "Open drink",
            "Opens the drink that was touched.",
            "each row of the list",
            DRINK,
            hands=["drink_id=listDrinks.drinks.id"],
        ),
    ],
    ["RUL-002"],
    [
        (
            "the twelve drinks",
            "the menu opens and the row of Cappuccino is pressed (“Open drink”)",
            "the drink screen shows Cappuccino",
            (),
        ),
        (
            "the twelve drinks",
            "Cold coffee is chosen as the kind and “latte” is typed in the search",
            "only Iced latte shows",
            (),
        ),
        ("the twelve drinks", "“xyz” is typed in the search", "it says No drink like that", ()),
        (
            "Espresso tonic is sold out",
            "the menu opens",
            "its row says Sold out and no price",
            ("RUL-002",),
        ),
    ],
    [
        "Search and kind work on the drinks that are loaded already: no server call, no button.",
        "The names of the kinds are the words menu.category.all, .hot_coffee, .cold_coffee and .tea.",
    ],
    (
        "A printed menu card: the search and the kinds stay at the top, the drinks run under them.",
        "The names of the drinks and their cups.",
        [("title", "PageHeader")],
        [
            ("search", "TextField"),
            ("category", "ChoiceChips"),
            ("list", "DrinkRow"),
            ("open_drink", "DrinkRow"),
            ("empty", "EmptyNote"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [],
    ),
    works_on=["listDrinks"],
    opened_from=[ORDERS, FAVOURITES],
    place=1,
)

screen(
    DRINK,
    "drink",
    "Drink",
    "/drinks/:drink_id",
    "The customer chooses size, milk and extras, sees the price change, and goes on to pickup.",
    "How do I want it, and what does it cost?",
    "detail",
    [LOADS, FAILS, ("sold_out", "the drink is sold out")],
    [
        part(
            "cup",
            "The drink, drawn large: its kind gives the cup and its shade the colour.",
            sources=["getDrink.category", "getDrink.shade"],
        ),
        part("name", "The drink's name, as the title.", "{name}", sources=["getDrink.name"]),
        part("about", "What is in it.", "{about}", sources=["getDrink.about"]),
        part(
            "price",
            "What all cups cost with the chosen size, milk and extras, worked out on the phone by RUL-001. It "
            "changes at once with every choice.",
            "{price}",
            sources=["getDrink.price"],
            rules=["RUL-001"],
            fmt="money",
        ),
        part(
            "sold_out",
            "Shown above the button when the drink is sold out.",
            "We have run out of this one. You can still keep it as a favourite.",
            modes=["sold_out"],
            rules=["RUL-002"],
        ),
        loading("Loading the drink..."),
        error("This drink could not be found. Go back to the menu."),
    ],
    [
        inp(
            "size",
            "Size",
            "The size of the cup.",
            "choice",
            True,
            "small, regular or large",
            "regular",
        ),
        inp(
            "milk",
            "Milk",
            "The milk in it.",
            "choice",
            True,
            "none, dairy, oat or almond",
            "the drink's usual milk",
        ),
        inp(
            "extra_shot",
            "Extra shot",
            "A second shot of coffee.",
            "yes_no",
            False,
            "On or off",
            "off",
        ),
        inp(
            "vanilla",
            "Vanilla syrup",
            "A spoon of vanilla syrup.",
            "yes_no",
            False,
            "On or off",
            "off",
        ),
        inp(
            "quantity", "Cups", "How many cups, all the same.", "whole_number", True, "1 to 6", "1"
        ),
    ],
    [
        act(
            "choose_pickup",
            "Choose pickup",
            "Goes on to the café and the time with everything that was chosen.",
            "the main button at the bottom",
            FORM,
            hands=[
                "drink_id=route.drink_id",
                "size=typed.size",
                "milk=typed.milk",
                "extra_shot=typed.extra_shot",
                "vanilla=typed.vanilla",
                "quantity=typed.quantity",
            ],
            when=[("the drink is not sold out", "Sold out today.")],
            back="This screen, with the choices as they were.",
        ),
        act(
            "keep",
            "Add to favourites",
            "Keeps the drink as a favourite.",
            "an empty heart at the top right, only while the drink is not a favourite",
            DRINK,
            call="addFavourite",
            sends=[("drink_id", "route.drink_id")],
            hands=["drink_id=route.drink_id"],
            when=[("the drink is not a favourite", "")],
            says="Added to your favourites.",
            fails=[
                fail(
                    "drink_not_found",
                    "This drink is not on the menu any more.",
                    "Opens the menu.",
                    MENU,
                )
            ],
        ),
        act(
            "unkeep",
            "Remove from favourites",
            "Takes the drink out of the favourites.",
            "a full heart at the same place, only while the drink is a favourite",
            DRINK,
            call="removeFavourite",
            sends=[("drink_id", "route.drink_id")],
            hands=["drink_id=route.drink_id"],
            when=[("the drink is a favourite", "")],
            says="Removed from your favourites.",
            fails=[
                fail(
                    "drink_not_found",
                    "This drink is not on the menu any more.",
                    "Opens the menu.",
                    MENU,
                )
            ],
        ),
        act(
            "back",
            "Back",
            "Goes back to where the drink was opened from.",
            "the arrow at the top left",
            MENU,
        ),
    ],
    ["RUL-001", "RUL-002"],
    [
        (
            "Cappuccino at 190 rupees",
            "Large, Oat and Extra shot are chosen and Cups is set to 2",
            "the price says ₹680",
            ("RUL-001",),
        ),
        (
            "Cappuccino, which is not a favourite",
            "“Add to favourites” is pressed",
            "the heart is full and it offers “Remove from favourites”",
            (),
        ),
        (
            "Cappuccino with Large chosen",
            "“Choose pickup” is pressed",
            "the order form opens and says Large",
            (),
        ),
        (
            "Espresso tonic is sold out",
            "its screen opens",
            "it says We have run out of this one and “Choose pickup” cannot be used",
            ("RUL-002",),
        ),
        ("Cappuccino opened from the menu", "“Back” is pressed", "the menu shows", ()),
    ],
    [
        "Each choice says what it adds (+₹30, +₹40), from the same numbers of RUL-001 that make the price.",
        "The names of the choices are the words drink.size.* and drink.milk.*.",
        "The price stands just above the main button and stays in sight while the choices scroll.",
    ],
    (
        "The drawn cup large at the top, then the choices, and the price with the button always at the bottom.",
        "The cup and the price.",
        [
            ("back", "PageHeader"),
            ("name", "PageHeader"),
            ("keep", "HeartButton"),
            ("unkeep", "HeartButton"),
        ],
        [
            ("cup", "CupDrawing"),
            ("about", "InfoLine"),
            ("size", "ChoiceChips"),
            ("milk", "ChoiceChips"),
            ("extra_shot", "SwitchRow"),
            ("vanilla", "SwitchRow"),
            ("quantity", "NumberStepper"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [("sold_out", "Notice"), ("price", "InfoLine"), ("choose_pickup", "PrimaryButton")],
    ),
    needs=[("drink_id", "id", "The drink that was touched.")],
    works_on=["getDrink", "addFavourite", "removeFavourite"],
    opened_from=[MENU, FAVOURITES, ORDER],
    back="Back to where it was opened from, else the menu.",
    when_missing="Opens the menu.",
)

screen(
    FORM,
    "order_form",
    "Pickup",
    "/drinks/:drink_id/order",
    "The customer picks a café and a time, gives a name for the cup and places the order.",
    "Where and when do I get it?",
    "form",
    [LOADS, FAILS, ("cafe_closed", "the chosen café is not open")],
    [
        part("title", "The screen title.", "Where and when?"),
        part(
            "summary",
            "How many cups of which drink.",
            "{quantity} × {name}",
            sources=["route.quantity", "getDrink.name"],
        ),
        part(
            "options",
            "The chosen size and milk as words, then Extra shot and Vanilla syrup when they are on.",
            "{size}, {milk}",
            sources=["route.size", "route.milk"],
        ),
        part(
            "total",
            "What all cups cost, worked out on the phone by RUL-001 from the drink's price and the values the "
            "screen was opened with.",
            "{price} to pay at the counter",
            sources=["getDrink.price"],
            rules=["RUL-001"],
            fmt="money",
        ),
        part(
            "cafe_closed",
            "Shown under the cafés when the chosen one is not open.",
            "This café is closed today. Pick another one.",
            modes=["cafe_closed"],
            rules=["RUL-003"],
        ),
        loading("Loading the cafés..."),
        error("The cafés did not load. Check your connection and try again."),
    ],
    [
        inp(
            "cafe",
            "Café",
            "Where it is picked up. One row for each café of listCafes: name, address, hours, and Closed today "
            "when it is not open. A closed café can be touched; then the line cafe_closed shows.",
            "reference",
            True,
            "one of the cafés",
            "the first open café, or the first café when none is open",
            "Says: Pick a café.",
        ),
        inp(
            "pickup_in",
            "Ready in",
            "Minutes from now until pickup, shown as “20 min”.",
            "whole_number",
            True,
            "10 to 60, in steps of 5",
            "10",
        ),
        inp(
            "customer_name",
            "Name on the cup",
            "The name the café calls out.",
            "text",
            True,
            "2 to 30 letters",
            "empty",
            "Says: Type a name with at least 2 letters.",
        ),
        inp(
            "note",
            "Note for the café",
            "A wish, such as less sugar.",
            "text",
            False,
            "up to 120 letters",
            "empty",
        ),
    ],
    [
        act(
            "place",
            "Place order",
            "Places the order and opens it.",
            "the main button at the bottom",
            ORDER,
            call="placeOrder",
            sends=[
                ("drink_id", "route.drink_id"),
                ("size", "route.size"),
                ("milk", "route.milk"),
                ("extra_shot", "route.extra_shot"),
                ("vanilla", "route.vanilla"),
                ("quantity", "route.quantity"),
                ("cafe_id", "typed.cafe"),
                ("pickup_in", "typed.pickup_in"),
                ("customer_name", "typed.customer_name"),
                ("note", "typed.note"),
            ],
            hands=["order_id=placeOrder.order_id"],
            when=[
                ("the name has 2 letters or more", "Type a name for the cup."),
                ("the chosen café is open", "Pick a café that is open."),
            ],
            says="Order placed.",
            fails=[
                fail(
                    "sold_out",
                    "This drink has just sold out. Nothing was ordered.",
                    "The customer goes back and picks another drink.",
                ),
                fail(
                    "cafe_closed",
                    "This café has just closed. Nothing was ordered.",
                    "The customer picks another café.",
                ),
                fail(
                    "server",
                    "Your order was not placed. Please try again.",
                    "The button can be pressed again.",
                ),
            ],
            back="Orders, never the filled-in form.",
            lost="Says: We cannot tell if your order arrived. Look in Orders before you try again.",
        ),
        act(
            "back",
            "Back",
            "Goes back to the drink.",
            "the arrow at the top left",
            DRINK,
            hands=["drink_id=route.drink_id"],
        ),
    ],
    ["RUL-001", "RUL-002", "RUL-003", "RUL-005"],
    [
        (
            "2 large Cappuccino with oat milk and an extra shot, and Asha typed as the name",
            "“Place order” is pressed",
            "the order opens as Placed and its total is ₹680",
            ("RUL-001", "RUL-004"),
        ),
        (
            "no name typed",
            "the form opens",
            "“Place order” cannot be used and says Type a name for the cup",
            (),
        ),
        (
            "the café in Baner is closed",
            "Baner is chosen",
            "it says This café is closed today and “Place order” cannot be used",
            ("RUL-003",),
        ),
        ("the form of a Cappuccino", "“Back” is pressed", "the drink screen shows Cappuccino", ()),
    ],
    [
        "The names of size and milk are the words drink.size.* and drink.milk.*.",
        "No payment: the customer pays at the counter.",
    ],
    (
        "What is ordered in two lines at the top, then the cafés as rows, the time, the name and the note.",
        "The cafés, with the first open one chosen already.",
        [("back", "PageHeader"), ("title", "PageHeader")],
        [
            ("summary", "InfoLine"),
            ("options", "InfoLine"),
            ("cafe", "ChoiceChips"),
            ("cafe_closed", "Notice"),
            ("pickup_in", "NumberStepper"),
            ("customer_name", "TextField"),
            ("note", "TextField"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [("total", "InfoLine"), ("place", "PrimaryButton")],
    ),
    needs=[
        ("drink_id", "id", "The drink."),
        ("size", "choice", "The chosen size: small, regular or large."),
        ("milk", "choice", "The chosen milk: none, dairy, oat or almond."),
        ("extra_shot", "yes_no", "Whether an extra shot was chosen."),
        ("vanilla", "yes_no", "Whether vanilla syrup was chosen."),
        ("quantity", "whole_number", "How many cups, 1 to 6."),
    ],
    works_on=["getDrink", "listCafes", "placeOrder"],
    opened_from=[DRINK],
    back="Back to the drink.",
    when_missing="Opens the menu.",
)

screen(
    ORDER,
    "order",
    "Order",
    "/orders/:order_id",
    "The customer follows an order from placed to collected, and can cancel it while it is only placed.",
    "Is my coffee ready?",
    "detail",
    [
        LOADS,
        FAILS,
        ("cancelled", "the order is cancelled"),
        ("confirm", "the cancel question is open"),
    ],
    [
        part(
            "number",
            "The order number, as the title.",
            "Order {number}",
            sources=["getOrder.number"],
        ),
        part(
            "steps",
            "The four steps in a column: Placed, Being made, Ready, Collected. Done ones are ticked, the "
            "current one stands out.",
            sources=["getOrder.state"],
            missing="A cancelled order shows the line cancelled in place of the steps.",
            rules=["RUL-004"],
        ),
        part(
            "cancelled",
            "Shown for a cancelled order in place of the steps.",
            "This order was cancelled. There is nothing to pay.",
            modes=["cancelled"],
            instead="steps",
        ),
        part(
            "pickup",
            "Where and when to pick it up, and the name on the cup. The time is written as a clock time.",
            "{cafe_name}, {pickup_at}, for {customer_name}",
            sources=["getOrder.cafe_name", "getOrder.pickup_at", "getOrder.customer_name"],
        ),
        part("address", "The café's address.", "{cafe_address}", sources=["getOrder.cafe_address"]),
        part(
            "drink",
            "How many cups of which drink.",
            "{quantity} × {drink_name}",
            sources=["getOrder.quantity", "getOrder.drink_name"],
        ),
        part(
            "options",
            "The size and milk as words, then Extra shot and Vanilla syrup when they are on.",
            "{size}, {milk}",
            sources=["getOrder.size", "getOrder.milk", "getOrder.extra_shot", "getOrder.vanilla"],
        ),
        part(
            "note",
            "The customer's note.",
            "“{note}”",
            sources=["getOrder.note"],
            missing="Nothing is shown.",
        ),
        part(
            "total",
            "What it costs, as the server saved it.",
            "{total} at the counter",
            sources=["getOrder.total"],
            missing="A cancelled order shows no total.",
            fmt="money",
        ),
        part(
            "confirm_title", "The question of the dialog.", "Cancel this order?", modes=["confirm"]
        ),
        part(
            "confirm_text",
            "The line under the question.",
            "The café has not started on it yet.",
            modes=["confirm"],
        ),
        loading("Loading your order..."),
        error("This order could not be found. Look in Orders."),
    ],
    [],
    [
        act(
            "collect",
            "I have my drink",
            "Marks the order as collected.",
            "the main button at the bottom, only while the order is Ready",
            ORDER,
            call="collectOrder",
            sends=[("order_id", "route.order_id")],
            hands=["order_id=route.order_id"],
            when=[("the order is Ready", "")],
            says="Enjoy it.",
            fails=[
                fail("not_ready", "This order is not ready yet.", "The order loads again."),
                fail("order_not_found", "This order is gone.", "Opens Orders.", ORDERS),
            ],
        ),
        act(
            "ask_cancel",
            "Cancel order",
            "Opens the cancel question.",
            "a quiet button at the bottom, only while the order is Placed",
            ORDER,
            hands=["order_id=route.order_id"],
            when=[("the order is Placed", "")],
        ),
        act(
            "keep_order",
            "Keep it",
            "Closes the cancel question and changes nothing.",
            "the first button of the cancel question",
            ORDER,
            hands=["order_id=route.order_id"],
        ),
        act(
            "confirm_cancel",
            "Yes, cancel it",
            "Cancels the order.",
            "the second button of the cancel question",
            ORDER,
            call="cancelOrder",
            sends=[("order_id", "route.order_id")],
            hands=["order_id=route.order_id"],
            says="Order cancelled.",
            danger="The order is cancelled for good.",
            fails=[
                fail(
                    "too_late",
                    "The café has started on it, so it cannot be cancelled.",
                    "The question closes and the order loads again.",
                ),
                fail("order_not_found", "This order is gone.", "Opens Orders.", ORDERS),
            ],
        ),
        act(
            "again",
            "Order it again",
            "Opens the drink of this order.",
            "the main button at the bottom, only while the order is Collected or Cancelled",
            DRINK,
            hands=["drink_id=getOrder.drink_id"],
            when=[("the order is Collected or Cancelled", "")],
        ),
        act("back", "Back", "Goes to the list of orders.", "the arrow at the top left", ORDERS),
    ],
    ["RUL-004", "RUL-005"],
    [
        (
            "an order that is Placed",
            "“Cancel order” and then “Yes, cancel it” are pressed",
            "it says This order was cancelled and shows no steps",
            ("RUL-004",),
        ),
        (
            "an order that is Placed",
            "“Cancel order” and then “Keep it” are pressed",
            "the question closes and the order is still Placed",
            ("RUL-004",),
        ),
        (
            "an order that is Ready",
            "“I have my drink” is pressed",
            "Collected is the current step",
            ("RUL-004",),
        ),
        (
            "an order that is Being made",
            "the order opens",
            "Being made is the current step and there is no “Cancel order”",
            ("RUL-004",),
        ),
        (
            "a collected order of a Cappuccino",
            "“Order it again” is pressed",
            "the drink screen shows Cappuccino",
            (),
        ),
        ("an order", "“Back” is pressed", "the list of orders shows", ()),
    ],
    [
        "The names of the steps are the words order.steps.placed, .being_made, .ready, .collected.",
        "The names of size and milk are the words drink.size.* and drink.milk.*.",
        "While the order is Being made there is no button at the bottom.",
    ],
    (
        "The steps lead, large; where and when under them; what was ordered last.",
        "The current step.",
        [("back", "PageHeader"), ("number", "PageHeader")],
        [
            ("steps", "StepTrack"),
            ("cancelled", "Notice"),
            ("pickup", "InfoLine"),
            ("address", "InfoLine"),
            ("drink", "InfoLine"),
            ("options", "InfoLine"),
            ("note", "InfoLine"),
            ("total", "InfoLine"),
            ("confirm_title", "ConfirmDialog"),
            ("confirm_text", "ConfirmDialog"),
            ("keep_order", "ConfirmDialog"),
            ("confirm_cancel", "ConfirmDialog"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [("collect", "PrimaryButton"), ("again", "PrimaryButton"), ("ask_cancel", "QuietButton")],
    ),
    needs=[("order_id", "id", "The order to show.")],
    works_on=["getOrder", "cancelOrder", "collectOrder"],
    opened_from=[FORM, ORDERS],
    back="Orders.",
    when_missing="Opens Orders.",
    moments=[
        (
            "moves_on",
            "the café goes on with the order while the screen is open",
            "The steps move on by themselves within 10 seconds.",
            "Nothing to do",
        )
    ],
)

screen(
    ORDERS,
    "orders",
    "Orders",
    "/orders",
    "The customer finds the orders under way and the past ones.",
    "Where are my orders?",
    "list",
    [LOADS, FAILS, ("empty", "there is no order of the chosen time")],
    [
        part("title", "The screen title.", "Orders"),
        part(
            "list",
            "The orders, newest first, one row each: cups and drink, café and pickup time, state, total. Now: "
            "Placed, Being made and Ready. Past: Collected and Cancelled.",
            sources=["listOrders.orders"],
            rules=["RUL-004"],
        ),
        part(
            "empty",
            "Shown in place of the list when it has no row.",
            "No orders here. Pick a drink and it shows up here.",
            modes=["empty"],
        ),
        loading("Loading your orders..."),
        error("Your orders did not load. Check your connection and try again."),
    ],
    [
        inp(
            "time",
            "Show",
            "Shows the orders under way or the past ones, as soon as it is touched.",
            "choice",
            False,
            "now or past",
            "now",
        ),
    ],
    [
        act(
            "open_order",
            "Open order",
            "Opens the order that was touched.",
            "each row of the list",
            ORDER,
            hands=["order_id=listOrders.orders.id"],
        ),
        act(
            "to_menu",
            "See the menu",
            "Opens the menu.",
            "the button under the line of an empty list",
            MENU,
        ),
    ],
    ["RUL-004"],
    [
        (
            "six orders, three of them under way",
            "Orders opens and “Open order” is pressed on the first row",
            "the order of that row opens",
            (),
        ),
        (
            "six orders, three of them past",
            "Past is chosen",
            "the two collected orders and the cancelled one show, and no other",
            ("RUL-004",),
        ),
        ("no order at all", "Orders opens and “See the menu” is pressed", "the menu shows", ()),
    ],
    [
        "Now and Past work on the orders that are loaded already: no server call.",
        "The names of the states are the words order.steps.*.",
    ],
    (
        "Now and Past at the top, the orders under them.",
        "The orders under way, with their state.",
        [("title", "PageHeader")],
        [
            ("time", "ChoiceChips"),
            ("list", "OrderRow"),
            ("open_order", "OrderRow"),
            ("empty", "EmptyNote"),
            ("to_menu", "EmptyNote"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [],
    ),
    works_on=["listOrders"],
    opened_from=[ORDER],
    place=2,
)

screen(
    FAVOURITES,
    "favourites",
    "Favourites",
    "/favourites",
    "The customer opens a drink they have kept.",
    "Where is my usual?",
    "list",
    [LOADS, FAILS, ("empty", "no drink is a favourite")],
    [
        part("title", "The screen title.", "Favourites"),
        part(
            "list",
            "The drinks whose favourite is yes, in the rows of the menu.",
            sources=["listDrinks.drinks"],
            rules=["RUL-002"],
        ),
        part(
            "empty",
            "Shown in place of the list when there is no favourite.",
            "No favourites yet. Open a drink and touch the heart.",
            modes=["empty"],
        ),
        loading("Loading your favourites..."),
        error("Your favourites did not load. Check your connection and try again."),
    ],
    [],
    [
        act(
            "open_drink",
            "Open drink",
            "Opens the drink that was touched.",
            "each row of the list",
            DRINK,
            hands=["drink_id=listDrinks.drinks.id"],
        ),
        act(
            "to_menu",
            "See the menu",
            "Opens the menu.",
            "the button under the line of an empty list",
            MENU,
        ),
    ],
    ["RUL-002"],
    [
        (
            "Filter coffee and Masala chai are the favourites",
            "Favourites opens and “Open drink” is pressed on Filter coffee",
            "the drink screen shows Filter coffee",
            (),
        ),
        (
            "no drink is a favourite",
            "Favourites opens and “See the menu” is pressed",
            "the menu shows",
            (),
        ),
    ],
    ["The same row as on the menu."],
    (
        "The rows of the menu, only the kept ones.",
        "The kept drinks.",
        [("title", "PageHeader")],
        [
            ("list", "DrinkRow"),
            ("open_drink", "DrinkRow"),
            ("empty", "EmptyNote"),
            ("to_menu", "EmptyNote"),
            ("loading", "Notice"),
            ("error", "Notice"),
        ],
        [],
    ),
    works_on=["listDrinks"],
    opened_from=[DRINK],
    place=3,
)

# ---------- rules ----------


def rule(i, text, screens, calls, figures=(), formula="", inputs=(), expected="", said=""):
    return {
        "id": i,
        "text": text,
        "exceptions": "",
        "figures": list(figures),
        "screens": list(screens),
        "operations": list(calls),
        "people": [CUSTOMER],
        "example": {"formula": formula, "inputs": list(inputs), "expected": expected, "text": said},
    }


RULES = [
    rule(
        "RUL-001",
        "The price is (price of the drink + size + milk + extra shot + vanilla) times the number of cups. "
        "Small adds nothing, regular ₹30, large ₹60. No milk and dairy add nothing, oat and almond ₹40. An "
        "extra shot adds ₹50, vanilla syrup ₹20. Money is kept in whole paise: ₹30 is 3000.",
        [DRINK, FORM],
        ["placeOrder"],
        figures=["₹30", "₹60", "₹40", "₹50", "₹20"],
        formula="(price + size + milk + shot + vanilla) * quantity",
        inputs=["price=19000", "size=6000", "milk=4000", "shot=5000", "vanilla=0", "quantity=2"],
        expected="68000",
        said="Two large Cappuccino at 190 with oat milk and an extra shot: 190 + 60 + 40 + 50 = 340, twice is 680.",
    ),
    rule(
        "RUL-002",
        "A drink that is sold out can be opened and kept as a favourite, but not ordered.",
        [MENU, DRINK, FORM, FAVOURITES],
        ["placeOrder"],
    ),
    rule(
        "RUL-003",
        "An order is placed only at a café that is open. Cafe.is_open alone says so: the café sets it. The "
        "hours are only shown and never compared with the clock.",
        [FORM],
        ["placeOrder"],
    ),
    rule(
        "RUL-004",
        "An order goes Placed, Being made, Ready, Collected. One minute after it was placed the server moves it "
        "to Being made, two minutes after that to Ready; it does not move an order that was cancelled. The "
        "customer cancels only while it is Placed and collects only while it is Ready. Collected and Cancelled "
        "are final. The orders of the demo data have no timed step and stay as they are.",
        [ORDER, ORDERS],
        ["placeOrder", "cancelOrder", "collectOrder"],
        figures=["1 minute", "2 minutes"],
    ),
    rule(
        "RUL-005",
        "Pickup is 10 to 60 minutes after the order is placed, in steps of 5 minutes.",
        [FORM, ORDER],
        ["placeOrder"],
        figures=["10 minutes", "60 minutes", "5 minutes"],
    ),
]

EVERYWHERE = [
    line("EVW.failed", "Something went wrong on our side. Try again in a minute.", "server"),
    line("EVW.no_internet", "No internet. Try again when you are online.", "network"),
]


# ---------- journeys ----------


def step(screen_id, action, does, hands="", worries=""):
    return {
        "screen": screen_id,
        "action": f"{screen_id}.{action}" if action else "",
        "does": does,
        "hands_over": hands,
        "worries": worries,
    }


def path(i, name, starts, done, half, steps, branches=()):
    return {
        "id": i,
        "name": name,
        "who": [CUSTOMER],
        "starts": starts,
        "left_half_way": half,
        "others_see": "",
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
        "Order a coffee",
        MENU,
        "The new order shows as Placed with the chosen drink, café and total.",
        "Nothing is ordered until Place order.",
        [
            step(MENU, "open_drink", "Touches a drink that is not sold out.", "drink_id"),
            step(
                DRINK,
                "choose_pickup",
                "Chooses a large cup with oat milk and goes on.",
                "drink_id, size, milk, extra_shot, vanilla, quantity",
                "The price.",
            ),
            step(
                FORM,
                "place",
                "Leaves the open café and the time as they are, types a name and places the order.",
                "order_id",
                "The café is closed.",
            ),
            step(ORDER, "", "Sees the order as Placed."),
        ],
        [(3, "The chosen café is closed.", "Pick another café.", FORM)],
    ),
    path(
        "FLW-002",
        "Change of mind",
        ORDERS,
        "The order says it was cancelled.",
        "The order stays Placed until Yes, cancel it.",
        [
            step(ORDERS, "open_order", "Touches the order that is Placed.", "order_id"),
            step(ORDER, "ask_cancel", "Presses Cancel order."),
            step(
                ORDER,
                "confirm_cancel",
                "Presses Yes, cancel it.",
                worries="The café has started already.",
            ),
        ],
        [(2, "It was only a slip.", "Keep it.", ORDER)],
    ),
    path(
        "FLW-003",
        "Pick it up",
        ORDERS,
        "Collected is the current step.",
        "The order stays Ready.",
        [
            step(ORDERS, "open_order", "Touches the order that is Ready.", "order_id"),
            step(ORDER, "collect", "Presses I have my drink."),
        ],
    ),
    path(
        "FLW-004",
        "Keep a favourite",
        MENU,
        "The drink stands in Favourites.",
        "The favourite is saved at once.",
        [
            step(MENU, "open_drink", "Touches a drink that is not a favourite.", "drink_id"),
            step(DRINK, "keep", "Touches the heart."),
            step(
                FAVOURITES,
                "open_drink",
                "Opens Favourites in the bar and touches the same drink.",
                "drink_id",
            ),
            step(DRINK, "", "Sees the drink again, with a full heart."),
        ],
    ),
]

PEOPLE = [
    {
        "id": CUSTOMER,
        "name": "customer",
        "first_screen": MENU,
        "main_places": [MENU, ORDERS, FAVOURITES],
        "lines": [],
    }
]

APP = [
    line("APP.name", "Kadak Coffee", "name"),
    line(
        "APP.sentence",
        "Order your coffee ahead and pick it up at one of three cafés in Pune.",
        "sentence",
    ),
]

# ---------- the look ----------

COLOURS = [
    (
        "ground",
        "#F7F2E6",
        "#14201E",
        "The screen behind everything: cream paper, and bottle green at night.",
    ),
    ("card", "#FFFCF5", "#1D2C29", "Dialogs, fields and what lies on top."),
    ("text", "#1F2A27", "#F3EEDF", "Main text."),
    ("quiet_text", "#55605B", "#B3BDB5", "Second lines."),
    ("line", "#DDD5C1", "#34453F", "Thin lines between rows."),
    (
        "main",
        "#0E5A50",
        "#7FD1BF",
        "The main button and what is chosen: the green of an enamel sign.",
    ),
    ("text_on_main", "#FFFFFF", "#08211D", "Words on the main button."),
    (
        "second",
        "#F0B23C",
        "#F0B23C",
        "Turmeric: the ring behind the large cup and the current step.",
    ),
    ("text_on_second", "#2B1D00", "#2B1D00", "Words on turmeric."),
    ("success", "#2B6B3A", "#8AD49A", "Ready and collected."),
    ("text_on_success", "#FFFFFF", "#0B2411", "Words on the success colour."),
    ("warning", "#8A4B00", "#F4B869", "Sold out and closed."),
    ("text_on_warning", "#FFFFFF", "#2A1700", "Words on the warning colour."),
    ("error", "#A62B1F", "#FF9C8E", "Errors and the cancel button."),
    ("text_on_error", "#FFFFFF", "#2D0904", "Words on the error colour."),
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
    "name": "Irani café",
    "idea": "An old Irani café in Pune: an enamel sign, a cream menu card with thin ruled lines, turmeric "
    "yellow, and a drink drawn for every row.",
    "recommended": True,
    "colours": [{"role": r, "light": li, "dark": da, "used_for": u} for r, li, da, u in COLOURS],
    "own_colours": [],
    "other_colours": [],
    "other_name": "",
    "shares": "",
    "mend": "",
    "first_sight": "Phone of 390 x 844.",
    "fonts": [
        {
            "name": "Young Serif titles, Commissioner text",
            "why": "A chunky old serif like a painted sign, and a calm sans for everything else.",
            "uses": [
                use(
                    "display",
                    "Young Serif",
                    32,
                    400,
                    1.15,
                    "Screen titles and the name of the drink. Never a price: the font has no rupee sign.",
                ),
                use("heading", "Commissioner", 18, 700, 1.3, "Names in rows, the price."),
                use("body", "Commissioner", 16, 400, 1.45, "Sentences and fields."),
                use("button", "Commissioner", 17, 700, 1.2, "Buttons."),
                use("note", "Commissioner", 13, 500, 1.35, "Second lines, labels and tags."),
            ],
        }
    ],
    "shapes": "Soft corners of 10 points; chips and the drawn cups are round",
    "corner_points": 10,
    "spacing": "8 point grid",
    "spacing_points": 8,
    "depth": "Thin lines, no shadows",
    "icons": "Line icons of one thickness, only in the bar, for the heart and for the way back",
    "pictures": "No photos. Every drink is drawn: flat shapes with one dark outline, on a round turmeric or "
    "cream ground",
    "touch_feedback": "The touched thing gets a little darker for 100 ms",
    "sound": "None",
    "motion": [
        {
            "what": "The price changes to the new number",
            "why": "The eye sees that the choice counted",
            "how_fast": "180 ms",
            "without_motion": "The new number stands there at once.",
        }
    ],
    "parts": [
        {
            "component": "DrinkRow",
            "looks": "No box: the cup at the left, name and sentence in the middle, the price at the right edge, a thin line under it.",
            "states": "normal, pressed, sold out (the price gives way to Sold out)",
        },
        {
            "component": "PrimaryButton",
            "looks": "Full width, enamel green, white words.",
            "states": "normal, pressed, busy, grey with the reason under it",
        },
        {
            "component": "CupDrawing",
            "looks": "Flat shapes, one outline in the text colour, the drink itself in dark brown, amber or milky beige.",
            "states": "small in a row, large on the drink screen",
        },
    ],
    "spoilers": [
        {
            "would_spoil": "Brown on brown, as most coffee apps have it",
            "better": "Cream, enamel green and a little turmeric",
        },
        {
            "would_spoil": "Every row in its own card",
            "better": "Rows on the cream ground with thin lines between them",
        },
    ],
    "patterns": ["PAT-01"],
}

PATTERNS = [
    {
        "id": "PAT-01",
        "topic": "bar",
        "name": "Main places",
        "how": "Menu, Orders and Favourites at the bottom, in this order, each with a sign and a word. The bar "
        "shows on these three screens only.",
        "for_looks": [1],
    }
]

COMPONENT_RECS = [
    {
        "id": f"CMP-{k:02d}",
        "name": name,
        "job": job,
        "holds": holds,
        "states": ["normal"],
        "used_on": USED[name],
        "reader": "Says its words, and its state where it has one.",
    }
    for k, (name, job, holds) in enumerate(COMPONENTS, 1)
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

for where, names in {
    f"{MENU}.category": {
        "all": "All",
        "hot_coffee": "Hot coffee",
        "cold_coffee": "Cold coffee",
        "tea": "Tea and chocolate",
    },
    f"{MENU}.list": {"sold_out": "Sold out"},
    f"{DRINK}.size": {"small": "Small", "regular": "Regular", "large": "Large"},
    f"{DRINK}.milk": {"none": "No milk", "dairy": "Dairy", "oat": "Oat", "almond": "Almond"},
    f"{FORM}.cafe": {"closed": "Closed today"},
    f"{ORDER}.steps": {s["name"]: s["label"] for s in BY_NAME["Order"]["states"]},
    f"{ORDERS}.time": {"now": "Now", "past": "Past"},
}.items():
    for name, text in names.items():
        word(where, text, f".{name}")
word(f"{FORM}.pickup_in", "{minutes} min", ".value")

# ---------- demo rows ----------

PRETEND = []


def row(thing_name, **values):
    PRETEND.append({"thing": thing_name, "set": "typical", "values": values})


# id, name, kind, shade, price in paise, usual milk, sentence
DRINKS = [
    (
        "dr-cappuccino",
        "Cappuccino",
        "hot_coffee",
        "milky",
        19000,
        "dairy",
        "Espresso, steamed milk and a thick cap of foam.",
    ),
    (
        "dr-filter",
        "Filter coffee",
        "hot_coffee",
        "milky",
        12000,
        "dairy",
        "South Indian decoction with hot milk, poured long until it froths.",
    ),
    (
        "dr-flat-white",
        "Flat white",
        "hot_coffee",
        "milky",
        21000,
        "dairy",
        "Two shots under a thin layer of silky milk.",
    ),
    (
        "dr-americano",
        "Americano",
        "hot_coffee",
        "dark",
        16000,
        "none",
        "Espresso let down with hot water. Black and clean.",
    ),
    (
        "dr-mocha",
        "Mocha",
        "hot_coffee",
        "dark",
        24000,
        "dairy",
        "Espresso and dark chocolate from Kerala with steamed milk.",
    ),
    (
        "dr-cold-coffee",
        "Cold coffee",
        "cold_coffee",
        "milky",
        18000,
        "dairy",
        "Coffee, milk and a little sugar, blended until it foams.",
    ),
    (
        "dr-cold-brew",
        "Cold brew",
        "cold_coffee",
        "dark",
        20000,
        "none",
        "Coorg beans steeped for 18 hours, over ice.",
    ),
    (
        "dr-iced-latte",
        "Iced latte",
        "cold_coffee",
        "amber",
        21000,
        "dairy",
        "Espresso poured over cold milk and ice.",
    ),
    (
        "dr-espresso-tonic",
        "Espresso tonic",
        "cold_coffee",
        "amber",
        22000,
        "none",
        "Espresso on tonic water with a slice of lime.",
    ),
    (
        "dr-chai",
        "Masala chai",
        "tea",
        "amber",
        9000,
        "dairy",
        "Assam tea boiled with milk, ginger and cardamom.",
    ),
    (
        "dr-lemon-tea",
        "Lemon tea",
        "tea",
        "amber",
        8000,
        "none",
        "Black tea with lemon and a spoon of honey.",
    ),
    (
        "dr-hot-chocolate",
        "Hot chocolate",
        "tea",
        "dark",
        20000,
        "dairy",
        "Melted dark chocolate in hot milk. No coffee in it.",
    ),
]
PRICE, DRINK_NAME = {}, {}
for did, name, kind, shade, price, milk, about in DRINKS:
    PRICE[did], DRINK_NAME[did] = price, name
    row(
        "Drink",
        id=did,
        name=name,
        about=about,
        category=kind,
        shade=shade,
        price=price,
        usual_milk=milk,
        sold_out=did == "dr-espresso-tonic",
        favourite=did in ("dr-filter", "dr-chai"),
    )

CAFES = [
    (
        "cafe-baner",
        "Baner",
        "Baner Road, next to the Mahabaleshwar Hotel lane",
        "7:30 am to 10 pm",
        False,
    ),
    (
        "cafe-fc-road",
        "FC Road",
        "Fergusson College Road, opposite the college gate",
        "7 am to 11 pm",
        True,
    ),
    ("cafe-koregaon", "Koregaon Park", "Lane 6, North Main Road", "8 am to 11 pm", True),
]
CAFE_NAME = {}
for cid, name, address, hours, is_open in CAFES:
    CAFE_NAME[cid] = name
    row("Cafe", id=cid, name=name, address=address, hours=hours, is_open=is_open)

SIZE_ADDS = {"small": 0, "regular": 3000, "large": 6000}
MILK_ADDS = {"none": 0, "dairy": 0, "oat": 4000, "almond": 4000}


def total(drink, size, milk, shot, vanilla, cups):
    """RUL-001, so that no demo row contradicts it."""
    return (PRICE[drink] + SIZE_ADDS[size] + MILK_ADDS[milk] + 5000 * shot + 2000 * vanilla) * cups


# number, drink, size, milk, shot, vanilla, cups, café, note, state, placed, pickup
ORDER_ROWS = [
    (
        214,
        "dr-cappuccino",
        "large",
        "oat",
        True,
        False,
        2,
        "cafe-fc-road",
        "Less foam, please",
        "placed",
        "2027-01-02T03:10:00Z",
        "2027-01-02T03:30:00Z",
    ),
    (
        213,
        "dr-chai",
        "regular",
        "dairy",
        False,
        False,
        1,
        "cafe-koregaon",
        None,
        "being_made",
        "2027-01-02T03:05:00Z",
        "2027-01-02T03:20:00Z",
    ),
    (
        212,
        "dr-americano",
        "small",
        "none",
        False,
        False,
        1,
        "cafe-fc-road",
        None,
        "ready",
        "2027-01-02T03:00:00Z",
        "2027-01-02T03:15:00Z",
    ),
    (
        198,
        "dr-filter",
        "regular",
        "dairy",
        False,
        False,
        2,
        "cafe-koregaon",
        "Very hot",
        "collected",
        "2026-12-30T04:20:00Z",
        "2026-12-30T04:40:00Z",
    ),
    (
        187,
        "dr-cold-brew",
        "large",
        "none",
        False,
        True,
        1,
        "cafe-fc-road",
        None,
        "cancelled",
        "2026-12-28T10:45:00Z",
        "2026-12-28T11:15:00Z",
    ),
    (
        176,
        "dr-cappuccino",
        "regular",
        "dairy",
        False,
        False,
        1,
        "cafe-baner",
        None,
        "collected",
        "2026-12-24T05:00:00Z",
        "2026-12-24T05:15:00Z",
    ),
]
for number, drink, size, milk, shot, vanilla, cups, cafe, note, where, placed, pickup in ORDER_ROWS:
    row(
        "Order",
        id=f"ord-{number}",
        number=number,
        drink=drink,
        drink_name=DRINK_NAME[drink],
        size=size,
        milk=milk,
        extra_shot=shot,
        vanilla=vanilla,
        quantity=cups,
        total=total(drink, size, milk, shot, vanilla, cups),
        cafe=cafe,
        cafe_name=CAFE_NAME[cafe],
        customer_name="Asha",
        note=note,
        state=where,
        placed_at=placed,
        pickup_at=pickup,
    )

RECIPES = [
    {
        "thing": "Drink",
        "more": "Keep these twelve drinks. Exactly one is sold out and two are favourites.",
        "empty": "The menu says No drink like that; Favourites says No favourites yet.",
    },
    {
        "thing": "Cafe",
        "more": "Keep these three cafés. Baner is closed.",
        "empty": "The form has no café to pick and Place order cannot be used.",
    },
    {
        "thing": "Order",
        "more": "Orders whose total follows RUL-001 and whose names match their drink and café.",
        "empty": "Orders says No orders here.",
    },
]

CHARACTER = {
    "in_short": "Kadak Coffee is a small, old-fashioned café chain that has your drink ready when you walk in.",
    "answers": [],
    "world": "An Irani café in Pune, on a phone.",
    "must_hold": [
        "Words are plain, short and friendly.",
        "Money is shown in rupees, without paise when they are zero.",
        "There is no sign-in: the app has one customer, and every order in it is theirs.",
    ],
    "must_not": [
        "No payment in the app. The customer pays at the counter.",
        "No brown coffee-shop look.",
    ],
}

PAGE = {
    "in_short": "A coffee pre-order app for three cafés in Pune: choose a drink, a café and a time, follow the "
    "order, pick it up.",
    "will_be_built": [
        "The menu with search and kinds.",
        "A drink with size, milk, extras and a price that changes.",
        "The order form with café, time, name and note.",
        "An order that moves on by itself, and can be cancelled while it is only placed.",
        "The orders under way and the past ones.",
        "Favourites.",
    ],
    "differs": [],
    "looks": ["Irani café: cream paper, enamel green, turmeric, a drawn cup for every drink."],
    "research_note": "Written by hand as a stand-in. Not written by the Spec agent.",
}

START = """# Build book: Kadak Coffee (coffee pre-order, Pune)

**STAND-IN:** the texts of this book were written by hand for a test, not by the Spec agent.

This book says what to build: six screens, three kinds of data, ten server calls, five rules and four journeys,
for one kind of person: the customer. Nobody signs in and nothing is paid in the app.
The foundation gives every screen these: the bar at the bottom, the text fields, the buttons, the banners for loading and errors.
Every name a screen needs is written in records.json; nothing here names a runtime call.
"""

BOOK = {
    "schema": "spec.book.v1",
    "meta": {
        "name": "Kadak Coffee",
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
    "shared": [],
    "operations": OPS,
    "rules": RULES,
    "everywhere": EVERYWHERE,
    "phone": [],
    "messages": [],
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
