"""Nashik Produce Market, the medium example: what we took from the saved runs and what we changed.

Interview of 2026-11-10 (15 questions, 11 shown), research of 2026-11-13, plan of 2026-11-14. The plan run has
the real structure but placeholder words, so every name and text of the plan is written by hand here.

The run never got a name for the app: its Brief starts with a cut sentence, and the name in the saved file may
belong to a real company. "Nashik Produce Market" is ours. Businesses, amounts and prices in the drawings are
invented; February is the grape season around Nashik, so the drawings are set there.
"""

from shapes import (
    appbar,
    area,
    ask,
    assume,
    brief_page,
    button,
    change,
    chart,
    chips,
    could,
    fact,
    field,
    group,
    hero,
    item,
    journey,
    line,
    map_view,
    must,
    notice,
    page,
    part,
    progress,
    read,
    record,
    role,
    row,
    screen,
    search,
    section,
    should,
    so_far,
    stat,
    tabs,
    toggle,
    topic,
    understood,
)

SOURCES = {
    "compass": "docs/compass/research-inputs/standard-produce-marketplace-nashik.json",
    "research": "docs/research-agent/outputs/claude-2026-11-13/medium-produce-marketplace-nashik",
    "spec": "docs/spec-agent/outputs/mock-2026-11-14/run_01M7E28A6JCX8XWHJHTXSY9NNX",
}

CARD = {
    "slug": "produce-market",
    "title": "Nashik Produce Market",
    "about": "Marketplace for fresh produce in bulk",
    # the person's own words, as the run kept them in quotes
    "idea": (
        "An app for farmers around Nashik to sell vegetables and grapes directly to restaurants and small "
        "grocery shops. Buyers browse what is available this week, place bulk orders for a delivery day and "
        "pay online. Farmers list their produce with quantity and price and see their orders. A local "
        "transport partner delivers the orders."
    ),
    "size": "medium",
    "keywords": [
        "farmer",
        "farm",
        "farm shop",
        "farmers market",
        "agriculture",
        "crop",
        "harvest",
        "vegetable",
        "fruit",
        "grape",
        "produce",
        "fresh produce",
        "grocery",
        "grocery shop",
        "grocer",
        "wholesale",
        "bulk",
        "bulk order",
        "marketplace",
        "seller",
        "supplier",
        "cooperative",
        "fpo",
    ],
    "on": "2026-11-10",
    "note": (
        "A saved run of our agents, shortened and tidied: repeated questions are left out, the ranking moved "
        "to the end, and the plan's words are written by hand."
    ),
    "screens": ["weekly", "listing", "review", "delivery"],
    "heroScreen": "weekly",
}

# ---- drawings -------------------------------------------------------------------------------------

APP = {
    "appName": "Nashik Produce Market",
    "accent": "#3d7a1f",
    "onAccent": "#ffffff",
    "look": {"round": 1},
}


def buyer_tabs(active: int) -> dict:
    return tabs(
        active,
        ("This week", "calendar"),
        ("Orders", "receipt"),
        ("Business", "users"),
        ("Profile", "user"),
    )


def farmer_tabs(active: int) -> dict:
    return tabs(active, ("Listings", "list"), ("Orders", "receipt"), ("Profile", "user"))


def manager_tabs(active: int) -> dict:
    return tabs(
        active,
        ("Overview", "chart"),
        ("Sellers", "users"),
        ("Orders", "receipt"),
        ("Delivery", "truck"),
    )


SCREENS = [
    screen(
        "weekly",
        "Weekly produce",
        appbar("Weekly produce", "For Kothrud Kitchen, Pune", "bag"),
        hero("Wednesday, 3 Feb", "To Pune and Nashik city", "Next delivery", "crops"),
        chips("All", "Vegetables", "Grapes", "Leafy greens"),
        section("Grapes"),
        item("Thompson seedless", "Dindori · from 10 kg", "₹72/kg", badge="640 kg", tone="ok"),
        item("Black seedless", "Dindori · from 10 kg", "₹95/kg", badge="180 kg", tone="ok"),
        section("Vegetables"),
        item("Red onion", "Niphad · from 50 kg", "₹22/kg", badge="1,800 kg", tone="ok"),
        item("Tomato", "Sinnar · from 20 kg", "₹18/kg", badge="900 kg", tone="ok"),
        item("Capsicum", "Dindori · from 10 kg", "₹38/kg", badge="60 kg left", tone="warn"),
        item("Cabbage", "Niphad · from 20 kg", "₹12/kg", badge="Sold out"),
        buyer_tabs(0),
    ),
    screen(
        "listing",
        "Listing form",
        appbar("Add produce", "Listing form · Niphad"),
        field("Produce", "Red onion"),
        field("This week", "1,800 kg"),
        field("Price per kilo", "₹22"),
        notice("Listing is free. When 50 kg sell, you get ₹1,056; the market keeps 4%."),
        field("Smallest order", "50 kg"),
        field("Size", "45 to 55 mm"),
        section("Delivery days"),
        chips("Wed 3", "Fri 5", "Sat 6", "Mon 8"),
        toggle("Buyers can order now", True),
        button("Put on sale"),
    ),
    screen(
        "review",
        "Review order",
        appbar("Review order", "Kothrud Kitchen, Pune"),
        item("Thompson seedless", "20 kg · ₹72 a kilo", "₹1,440"),
        item("Red onion", "50 kg · ₹22 a kilo", "₹1,100"),
        item("Tomato", "40 kg · ₹18 a kilo", "₹720"),
        section("Delivery day"),
        chips("Wed 3", "Fri 5", "Sat 6", "Mon 8"),
        item("Kothrud, Pune", "Back door, before 1 pm", art="map"),
        section("To pay"),
        row("Produce, 110 kg", "₹3,260"),
        row("Delivery", "₹350"),
        row("Total", "₹3,610", True),
        item("Purchase manager", "Orders and pays for the kitchen", art="person"),
        button("Place the order", "₹3,610"),
    ),
    screen(
        "delivery",
        "Update delivery",
        appbar("Update delivery", "Stop 5 of 6 · Wednesday 3 Feb"),
        map_view(3, True),
        item(
            "Kothrud Kitchen", "Back door, before 1 pm", art="crops", badge="Next", tone="accent"
        ),
        row("Load", "110 kg in 6 crates"),
        row("Picked up", "Niphad, Dindori, Sinnar"),
        item("Lakeside Hotel", "220 kg · before 2 pm", art="crops", badge="Stop 6"),
        button("Delivered"),
        button("I cannot deliver this", secondary=True),
    ),
    screen(
        "produce",
        "Produce details",
        appbar("Thompson seedless", "Produce details · Dindori"),
        hero("₹72 a kilo", "640 kg on sale this week", "Grapes", "grapes"),
        section("Your order"),
        field("How much", "20 kg"),
        row("Smallest order", "10 kg"),
        row("Packed in", "Boxes of 5 kg"),
        row("On sale until", "Sunday 7 February"),
        section("Delivery day"),
        chips("Wed 3", "Fri 5", "Sat 6"),
        section("Who sells it"),
        item(
            "Grape farm, Dindori", "Checked by the market", art="person", badge="Checked", tone="ok"
        ),
        notice("Delivery is charged once per order, not per seller."),
        button("Add to my order", "₹1,440"),
    ),
    screen(
        "my-listings",
        "My listings",
        appbar("My listings", "Farmer group, Niphad", "avatar"),
        stat(("On sale", "3 kinds"), ("Sold this week", "1,240 kg")),
        chips("This week", "Next week", "Sold out"),
        section("On sale", "Add produce"),
        item("Red onion", "1,800 kg left", "₹22/kg", badge="On sale", tone="ok"),
        item("Spinach", "90 kg left", "₹28/kg", badge="On sale", tone="ok"),
        item("Carrot", "310 kg left", "₹24/kg", badge="On sale", tone="ok"),
        section("Not on sale"),
        item("Green peas", "260 kg", "₹45/kg", badge="Being checked", tone="warn"),
        item("Cabbage", "All 400 kg sold", "₹12/kg", badge="Sold out"),
        notice("Listing is free. The market keeps 4% of what you sell."),
        farmer_tabs(0),
    ),
    screen(
        "seller-orders",
        "Seller orders",
        appbar("Seller orders", "Farmer group, Niphad", "avatar"),
        chips("Wed 3", "Fri 5", "Sat 6"),
        stat(("To pack", "280 kg"), ("Orders", "4")),
        section("New"),
        item("Lakeside Hotel, Pune", "Red onion · 120 kg", "₹2,640", badge="New", tone="accent"),
        section("Accepted"),
        item("Kothrud Kitchen, Pune", "Red onion · 50 kg", "₹1,100", badge="Paid", tone="ok"),
        item("Corner Grocery, Nashik", "Red onion · 80 kg", "₹1,760", badge="Paid", tone="ok"),
        item("Corner Grocery, Nashik", "Spinach · 30 kg", "₹840", badge="Paid", tone="ok"),
        row("Sold for Wednesday", "₹6,340"),
        row("Commission, 4%", "₹254"),
        row("You get", "₹6,086", True),
        notice("The driver comes on Wednesday at 5:30 am."),
        farmer_tabs(1),
    ),
    screen(
        "pay",
        "Pay for order",
        appbar("Pay for order", "Order 1042"),
        item("Wednesday 3 February", "3 kinds of produce, 110 kg", "₹3,610", "crops"),
        section("Pay with"),
        chips("UPI", "Card"),
        field("Your UPI ID", "kitchen@bank"),
        section("To pay"),
        row("Produce", "₹3,260"),
        row("Delivery", "₹350"),
        row("Total", "₹3,610", True),
        notice("The sellers start packing once the payment has arrived."),
        button("Pay now", "₹3,610"),
        button("Change the order", secondary=True),
    ),
    screen(
        "placed",
        "Payment result",
        hero("Paid, thank you", "Order 1042 comes on Wednesday", "Payment result", "receipt"),
        progress("2 of 3 sellers have accepted", 0.66),
        section("Your order"),
        item("Thompson seedless", "20 kg · Dindori", badge="Accepted", tone="ok"),
        item("Red onion", "50 kg · Niphad", badge="Accepted", tone="ok"),
        item("Tomato", "40 kg · Sinnar", badge="Waiting", tone="warn"),
        section("Receipt", "Send by email"),
        row("Paid with", "UPI"),
        row("Delivery", "₹350"),
        row("Total", "₹3,610", True),
        button("See my orders"),
        button("Order the same next week", secondary=True),
    ),
    screen(
        "business",
        "Business account",
        appbar("Kothrud Kitchen", "Business account · Pune"),
        section("Who can order", "Add someone"),
        item("Owner", "Orders, pays and adds people", art="person"),
        item("Purchase manager", "Orders and pays", art="person"),
        item("Kitchen staff", "Fills the order, does not pay", art="person"),
        section("Deliver to"),
        item("Kothrud, Pune", "Back door, before 1 pm", art="map"),
        section("This month"),
        row("Next delivery", "Wednesday 3 February"),
        row("Orders", "9"),
        row("Paid", "₹31,480", True),
        buyer_tabs(2),
    ),
    screen(
        # the farmer's list as it looks in Marathi
        "marathi",
        "Language",
        appbar("माझा माल", "Language · मराठी", "avatar"),
        chips("मराठी", "हिन्दी", "English"),
        section("या आठवड्यात विक्रीस"),
        item("लाल कांदा", "1,800 किलो शिल्लक", "₹22/किलो", badge="विक्रीस", tone="ok"),
        item("पालक", "90 किलो शिल्लक", "₹28/किलो", badge="विक्रीस", tone="ok"),
        item("गाजर", "310 किलो शिल्लक", "₹24/किलो", badge="विक्रीस", tone="ok"),
        item("मटार", "260 किलो", "₹45/किलो", badge="तपासणी सुरू", tone="warn"),
        item("कोबी", "0 किलो शिल्लक", "₹12/किलो", badge="संपला"),
        notice("यादीत माल टाकणे मोफत आहे. विक्री झाल्यावरच 4% कमिशन."),
        button("माल जोडा"),
        tabs(0, ("माल", "list"), ("ऑर्डर", "receipt"), ("प्रोफाइल", "user")),
    ),
    screen(
        "deliveries",
        "Delivery assignments",
        appbar("Delivery assignments", "Wednesday 3 February", "avatar"),
        progress("4 of 6 stops done", 0.66),
        section("Picked up"),
        item("Farmer group, Niphad", "280 kg onion and spinach", badge="5:30 am", tone="ok"),
        item("Grape farm, Dindori", "60 kg grapes", badge="6:10 am", tone="ok"),
        item("Vegetable farm, Sinnar", "100 kg tomato", badge="6:50 am", tone="ok"),
        section("To deliver"),
        item("Corner Grocery, Nashik", "110 kg", art="crops", badge="Delivered", tone="ok"),
        item(
            "Kothrud Kitchen, Pune", "110 kg · by 1 pm", art="crops", badge="Next", tone="accent"
        ),
        item("Lakeside Hotel, Pune", "220 kg · by 2 pm", art="crops", badge="On board"),
        tabs(0, ("Deliveries", "truck"), ("Done", "check"), ("Profile", "user")),
    ),
    screen(
        "overview",
        "Marketplace overview",
        appbar("Marketplace overview", "Week of 1 February", "avatar"),
        stat(("Orders", "38"), ("Commission", "₹6,848")),
        chart("Sold this week", "₹1,71,200", 0.3, 0.45, 0.82, 0.38, 0.9, 0.66, 0.54),
        row("Paid to farmers", "₹1,64,352"),
        row("Delivery fees", "₹13,300"),
        section("Needs you"),
        item(
            "3 sellers are waiting",
            "Check them before they list",
            art="person",
            badge="New",
            tone="accent",
        ),
        item("Friday has no driver yet", "4 orders to Pune", art="truck", badge="Today", tone="warn"),
        item("A payment failed twice", "Order 1039, Nashik", art="receipt"),
        manager_tabs(0),
    ),
    screen(
        "sellers",
        "Seller reviews",
        appbar("Seller reviews", "Nobody lists before you agree", "avatar"),
        chips("Waiting 3", "Approved 27", "Refused"),
        section("Waiting for you"),
        item(
            "Farmer group, Sinnar",
            "48 farmers · onion, tomato",
            art="person",
            badge="New",
            tone="accent",
        ),
        item(
            "Grape farm, Dindori",
            "4 acres · address missing",
            art="person",
            badge="Asked",
            tone="warn",
        ),
        item(
            "Vegetable farm, Niphad",
            "2 acres · leafy greens",
            art="person",
            badge="New",
            tone="accent",
        ),
        section("Spot checks today"),
        item("Tomato, 900 kg", "Sinnar · listed this morning", art="checklist", badge="To check"),
        item("Black seedless, 180 kg", "Dindori", art="checklist", badge="Fine", tone="ok"),
        item("Spinach, 90 kg", "Niphad", art="checklist", badge="Fine", tone="ok"),
        manager_tabs(1),
    ),
]

# ---- the interview --------------------------------------------------------------------------------

ABOUT = 12

UNDERSTOOD = [
    understood(
        "what",
        "What it does",
        "Farmers sell vegetables and grapes in bulk; a local partner delivers",
        "you",
    ),
    understood(
        "for", "Who it is for", "Farmers, restaurants, small grocery shops and drivers", "you"
    ),
    understood("where", "Where", "Around Nashik", "you"),
    understood("name", "Working name", "Nashik Produce Market", "suggested"),
]
UNCLEAR = ["How the market earns money", "Who checks the produce", "Which languages people use"]

LEFT_OUT = {
    "Q-002": "Asked for the idea again; the run dropped it before anyone saw it.",
    "Q-027": "Dropped in the run as well.",
    "Q-042": "Asked once more whether this is a marketplace for bulk orders, like Q-037.",
    "Q-043": "Asked at the end what matters most and got no answer; the ranking Q-029 closes instead.",
}

START = ("weekly", 2)

BATCHES = [
    [
        group(
            "Who uses the market",
            ask(
                "people",
                "Q-003",
                why="Farmers, restaurants and shops may each need their own way to list, browse or order.",
                own=(
                    "Farmer groups (FPOs) who list for many small farmers; farmers are in Nashik district, "
                    "buyers in Nashik city and Pune"
                ),
                shows=("weekly", 6, 4),
            ),
            ask(
                "screens",
                "Q-006",
                why="Farmers, buyers and delivery partners may need different ways to handle an order.",
                shows=("my-listings", 6, 4),
            ),
        ),
    ],
    [
        group(
            "Money and places",
            ask(
                "earn",
                "Q-028",
                question="When a buyer in Pune orders produce, how will the marketplace earn money?",
                why="It decides which amounts a farmer and a buyer see on every order.",
                shows=("review", 11, 9),
            ),
            ask(
                "place",
                "Q-030",
                why="It sets where you launch, and the languages on every screen.",
                says=(
                    "Farmers in Nashik district (Sinnar, Dindori, Niphad), buyers in Nashik city and Pune. They "
                    "speak Marathi, Hindi and English, so the app should support all three."
                ),
                or_says=(
                    "Nashik district only, in Marathi",
                    "All of Maharashtra, in Marathi and Hindi",
                ),
                shows=("marathi", 5, 1),
            ),
        ),
        group(
            "Apps and checks",
            ask(
                "apps",
                "Q-031",
                question="Which apps do farmers or FPOs, buyers, the manager and transport partners need?",
                why="Each group does something else, so their screens may differ.",
                options={
                    "A": ("Farmer or FPO app", "List produce and see orders"),
                    "B": ("Buyer app", "Browse produce and place bulk orders"),
                    "C": ("Transport partner app", "See assigned deliveries and handle them"),
                    "D": ("Manager side", "Look after the orders of the whole market"),
                },
                shows=("deliveries", 8, 1),
            ),
            ask(
                "checks",
                "Q-032",
                why="Clear responsibility for quality prevents arguments between farmers and buyers.",
                options={
                    "A": ("The FPO checks it", "The farmer group looks at its own produce"),
                    "B": ("The marketplace manager checks it", "Someone looks before it is sold"),
                    "C": ("No check before ordering", "Buyers judge it when it arrives"),
                },
                shows=("sellers", 6, 3),
            ),
        ),
    ],
    [
        group(
            "How the marketplace works",
            ask(
                "free",
                "Q-034",
                question=(
                    "Besides the farmer's commission and the buyer's delivery fee, what will be free and what "
                    "will cost money?"
                ),
                why="It tells farmers and buyers what they pay for, and what not.",
                or_says=(
                    "Listing is free for farmers; buyers pay a monthly fee",
                    "A small fee to join, and only the commission after that",
                ),
                shows=("listing", 5, 4),
            ),
            ask(
                "kind",
                "Q-037",
                why="It confirms the kind of marketplace we plan for.",
                shows=("produce", 5, 4),
            ),
        ),
        group(
            "Accounts for each side",
            ask(
                "sign-in",
                "Q-039",
                why="Each group needs to reach its own screens and orders, and no others.",
                shows=("business", 5, 4),
            ),
        ),
    ],
    [
        group(
            "Every day, and the first version",
            ask(
                "orders",
                "Q-041",
                why="It shows who uses the marketplace from day to day, and who pays.",
                or_says=(
                    "The owner orders and pays; an FPO coordinator lists produce",
                    "A shop manager orders; each farmer manages their own listings",
                ),
                shows=("review", 13, 11),
            ),
            ask(
                "first",
                "Q-029",
                question="Which of these jobs must work in the first version for Nashik?",
                why="When two good choices compete, the plan favours what you put first.",
                decide="List produce, browse the week, bulk orders, paying online, then local delivery",
                shows=("weekly", 12, 7),
            ),
        ),
    ],
]

SO_FAR = [
    so_far("name", "Working name", "Nashik Produce Market", "suggested", "idea"),
    so_far(
        "what",
        "People can",
        ["List produce", "Order in bulk", "Pay online"],
        "you",
        "idea",
    ),
    so_far(
        "for", "Who uses it", ["Farmers and FPOs", "Kitchens", "Shops", "Drivers"], "you", "people"
    ),
    so_far("earn", "It earns", "4% from the farmer, a delivery fee from the buyer", "you", "earn"),
    so_far("where", "Where", "Nashik district, to Nashik city and Pune", "you", "place"),
    so_far("words", "Languages", "Marathi, Hindi and English", "you", "place"),
    so_far("checks", "Checked first", "Every seller, by your manager", "you", "checks"),
    so_far("sign-in", "Signing in", "Phone code, or email and password", "you", "sign-in"),
    so_far("first", "First version", "Listing, ordering, paying, delivery", "you", "first"),
]

# ---- the Brief ------------------------------------------------------------------------------------

BRIEF = {
    "oneLine": (
        "Farmers around Nashik list vegetables and grapes, restaurants and small shops order them in bulk and "
        "pay online, and a local partner delivers."
    ),
    # nine in the run; "Buyer" and "FPOs" were second names of others
    "roles": 7,
    "sections": [
        part(
            "idea",
            "The idea",
            line(
                "In one line",
                "Farmers sell vegetables and grapes in bulk; a local partner delivers",
                "you",
                repeats="what",
            ),
            line(
                "Name",
                "Nashik Produce Market",
                "suggested",
                note="You did not mention a name, so this is only a working title.",
                repeats="name",
            ),
            line(
                "Where it starts",
                "Farmers in Sinnar, Dindori and Niphad; buyers in Nashik city and Pune",
                "you",
                quote="We start with farmers in Nashik district (Sinnar, Dindori, Niphad)",
                card="place",
            ),
            line(
                "How it earns",
                "About 4% of each sale from the farmer, and a delivery fee from the buyer",
                "you",
                quote="About 4% commission paid by the farmer on each sale",
                card="earn",
            ),
            line(
                "What is free",
                "Joining, browsing and listing produce",
                "you",
                quote="Listing produce is free.",
                card="free",
            ),
            line("At launch", "A small pilot with a few dozen people", "typical"),
        ),
        part(
            "people",
            "Who uses it",
            line(
                "People",
                [
                    "Farmers",
                    "Farmer groups (FPOs)",
                    "Restaurants",
                    "Grocery shops",
                    "Transport partners",
                ],
                "you",
                card="people",
            ),
            line(
                "Farmers and FPOs",
                "List produce with quantity and price, and see their orders",
                "you",
            ),
            line(
                "Buyers",
                "The purchase manager or the owner orders and pays; staff share the account",
                "you",
                quote="At a restaurant or shop the purchase manager or owner places orders and pays",
                card="orders",
            ),
            line(
                "Transport partner", "Delivers the orders and keeps their status up to date", "you"
            ),
            line(
                "Your manager",
                "Checks sellers, looks after orders and arranges delivery",
                "you",
                card="screens",
            ),
            line(
                "Apps",
                ["Farmer or FPO app", "Buyer app", "Transport partner app", "Manager side"],
                "you",
                card="apps",
            ),
        ),
        part(
            "does",
            "What it does",
            line(
                "Matters most",
                "Listing produce, then the weekly list, bulk orders, paying online and delivery",
                "you",
                card="first",
            ),
            line(
                "Listing produce",
                "Farmers offer produce with quantity and price",
                "you",
                tag="First version",
            ),
            line(
                "Weekly list", "Buyers see what is available this week", "you", tag="First version"
            ),
            line(
                "Bulk orders",
                "Restaurants and shops order for a delivery day",
                "you",
                card="kind",
                tag="First version",
            ),
            line(
                "Paying online",
                "Buyers pay for their orders in the app",
                "you",
                tag="First version",
            ),
            line(
                "Local delivery",
                "A transport partner brings the orders",
                "you",
                tag="First version",
            ),
            line(
                "Delivery status",
                "A simple status everyone can follow",
                "you",
                quote="a simple delivery status is enough on day one",
                tag="First version",
            ),
            line(
                "Live tracking",
                "Buyers follow the driver on a map",
                "you",
                quote="Live delivery tracking for buyers can wait for a later version",
                tag="Later",
            ),
        ),
        part(
            "rules",
            "Your rules",
            line(
                "New sellers",
                "Your manager checks every farmer and FPO before they can list",
                "you",
                quote="Our marketplace manager checks every FPO and farmer before they can list",
                card="checks",
            ),
            line(
                "Listings",
                "Your manager checks some of them by surprise",
                "you",
                quote="spot-checks listings",
            ),
            line("Commission", "About 4%, paid by the farmer when something sells", "you"),
            line("Delivery fee", "Paid by the buyer on each order", "you"),
        ),
        part(
            "look",
            "Look and language",
            line(
                "Languages",
                "Marathi, Hindi and English",
                "you",
                quote="Farmers and buyers speak Marathi, Hindi and English",
            ),
            line("Tone", "Calm and simple", "typical"),
            line("Screens", "Neither empty nor crowded, made for phones", "typical"),
        ),
        part(
            "access",
            "Signing in",
            line(
                "How",
                "Farmers and drivers with a phone code, the manager with email and password",
                "you",
                quote="Phone code for farmers and drivers, email and password for the manager",
                card="sign-in",
            ),
            line(
                "Accounts",
                "Everyone has their own; a restaurant or shop also shares a business account",
                "you",
                quote="a restaurant or shop can add its own staff under one business account",
            ),
            line("Who may sell", "Only people your manager has checked", "you"),
        ),
    ],
    "assumptions": [
        assume(
            "Farmers and drivers use a phone code; the manager uses email and password",
            "Two of your answers did not quite fit together, so we followed your own words.",
            effect="One way for everyone would be simpler, but farmers would then need an email address.",
            important=True,
            source="ASM-016",
        ),
        assume(
            "Buyers pay by UPI or card",
            "You said online, but not how. These are the usual ways in India.",
            effect="Paying later, by invoice, would need credit limits and reminders.",
            important=True,
            source="ASM-018",
        ),
        assume(
            "The app keeps a record of every payment, refund and failed payment",
            "When something goes wrong with an order, you can look it up.",
            effect="Without it, payment problems have to be tracked outside the app.",
            important=True,
            source="ASM-009",
        ),
        assume(
            "Everyone sees only what their role needs",
            "It protects prices, bank details and other people's orders.",
            effect="Farmers could otherwise see what others earn.",
            important=True,
            source="ASM-011",
        ),
        assume(
            "The app feels calm and simple",
            "You did not mention a tone, and this suits people who are busy in the field or the kitchen.",
            effect="Another tone changes the colours, the words and the spacing.",
            important=True,
            source="ASM-004",
        ),
        assume(
            "An order is waiting, accepted, being prepared, on its way or delivered",
            "Clear steps help farmers, buyers and drivers work together.",
            important=False,
            source="ASM-008",
        ),
        assume(
            "People get a message when an order is accepted, changed, sent or delivered",
            "Nobody then has to keep checking the app.",
            important=False,
            source="ASM-010",
        ),
        assume(
            "Unfinished work is kept when the phone loses its connection",
            "Reception on farms and roads comes and goes.",
            important=False,
            source="ASM-012",
        ),
        assume(
            "You start with a pilot of a few dozen people",
            "You did not give a number, and this is a usual start for a new marketplace.",
            important=False,
            source="ASM-003",
        ),
    ],
    "left_out": {
        "ASM-002": "The run guessed what matters most; the ranking answers it.",
        "ASM-005": "How full the screens are: too small to ask about; the Brief says it as typical.",
        "ASM-007": "Mostly phones: the same.",
        "ASM-013": "A note for developers about who may open which data.",
        "ASM-014": "The same.",
        "ASM-015": "The same.",
        "ASM-017": "Live tracking waits: the person said so, nothing is assumed.",
    },
    # the run listed four open questions that the answers had already settled (audience, languages, look, size)
    "open": [],
    "lookup": [
        "How markets for bulk produce serve Nashik",
        "What similar markets offer, and what they charge",
        "Which local services already bring farmers and kitchens together",
        "How payments, commission and delivery fees are handled",
        "How farmers, shops and their staff sign in",
        "How farmers, buyers and drivers keep in touch about an order",
        "The rules for selling farm produce in Maharashtra",
    ],
}

# What each screen is called and what it is for: the same words in the Brief and in the plan.
WHAT = {
    "sign-in": ("Sign in", "With a phone code, or with email and password"),
    "code": ("Enter your code", "Type the code from the message to get in"),
    "forgot": ("Forgot password", "Ask for a link to set a new password"),
    "new-password": ("New password", "Choose a new password and sign in again"),
    "profile": ("Profile", "Your name and number, and the way to your settings"),
    "language": ("Language", "Use the app in Marathi, Hindi or English"),
    "settings": ("Settings", "Language, messages and your account in one place"),
    "help": ("Help and support", "Common questions, and how to reach the market"),
    "delete": ("Delete account", "See what is removed, then confirm"),
    "permission": ("Permission explained", "Why the app asks for your location or for messages"),
    "my-listings": ("My listings", "Everything you sell, with the price and what is left"),
    "listing": ("Listing form", "Add produce, or change its quantity and price"),
    "farmer": ("Farmer details", "Village, crops and bank account of a farmer"),
    "group": ("Farmer group details", "The group, its members and its bank account"),
    "seller-orders": ("Seller orders", "What buyers ordered from you, by delivery day"),
    "seller-order": ("Order details", "One order: produce, delivery day and payment"),
    "choose": ("Choose account", "Order for yourself, or for your restaurant or shop"),
    "business": ("Business account", "Your business, its address and who may order"),
    "weekly": ("Weekly produce", "What farmers offer this week, with price and quantity"),
    "produce": ("Produce details", "One listing: price, quantity, seller and delivery days"),
    "orders": ("My orders", "All orders of your business, and how far they are"),
    "review": ("Review order", "Check produce, quantities, delivery day and fee"),
    "placed": ("Order placed", "The order is in: its total, and the way to pay"),
    "pay": ("Pay for order", "Pay online for the produce and the delivery"),
    "result": ("Payment result", "Whether the payment went through, and what comes next"),
    "deliveries": ("Delivery assignments", "The orders you bring today, stop by stop"),
    "delivery": ("Delivery details", "Where to pick up, where to drop off, and how far it is"),
    "update": ("Update delivery", "Say what was picked up, delivered or not possible"),
    "overview": ("Marketplace overview", "This week's sales, and what needs you"),
    "sellers": ("Seller reviews", "Farmers and groups who wait for your check"),
    "seller-review": ("Review seller", "Approve or refuse a seller, with your notes"),
    "all-orders": ("Marketplace orders", "Every order in the market, and how far it is"),
    "spot-check": ("Listing spot-check", "Look closer at one listing and note what you find"),
    "order-watch": ("Order oversight", "Orders that are late, unpaid or cancelled"),
    "arrange": ("Arrange delivery", "Give an order to a transport partner and set the fee"),
    "delivery-watch": ("Delivery oversight", "All deliveries of a day, and how far they are"),
    "partner": ("Transport partner details", "Name and contact of a transport partner"),
}

BRIEF_SCREENS = [
    brief_page("SCR-001", "sign-in", "account", *WHAT["sign-in"]),
    brief_page("SCR-004", "profile", "account", *WHAT["profile"]),
    brief_page("SCR-028", "language", "account", *WHAT["language"], preview="marathi"),
    brief_page("SCR-007", "my-listings", "listings", *WHAT["my-listings"], preview="my-listings"),
    # the plan makes one screen of these two
    brief_page(
        "SCR-008",
        "listing",
        "listings",
        "Add produce",
        "Offer produce with quantity and price",
        preview="listing",
    ),
    brief_page(
        "SCR-009",
        "edit-listing",
        "listings",
        "Change a listing",
        "Update the quantity, the price or the delivery days",
    ),
    brief_page("SCR-016", "seller-orders", "sold", *WHAT["seller-orders"], preview="seller-orders"),
    brief_page("SCR-017", "seller-order", "sold", *WHAT["seller-order"]),
    brief_page("SCR-002", "choose", "business", *WHAT["choose"]),
    brief_page("SCR-003", "business", "business", *WHAT["business"], preview="business"),
    brief_page("SCR-005", "weekly", "produce", *WHAT["weekly"], preview="weekly"),
    brief_page("SCR-006", "produce", "produce", *WHAT["produce"], preview="produce"),
    brief_page("SCR-011", "orders", "orders", *WHAT["orders"]),
    brief_page("SCR-012", "review", "orders", *WHAT["review"], preview="review"),
    brief_page("SCR-013", "placed", "orders", *WHAT["placed"]),
    brief_page("SCR-014", "pay", "orders", *WHAT["pay"], preview="pay"),
    brief_page("SCR-015", "result", "orders", *WHAT["result"], preview="placed"),
    brief_page("SCR-019", "deliveries", "driving", *WHAT["deliveries"], preview="deliveries"),
    brief_page("SCR-020", "delivery", "driving", *WHAT["delivery"]),
    brief_page("SCR-021", "update", "driving", *WHAT["update"], preview="delivery"),
    brief_page("SCR-024", "overview", "market", *WHAT["overview"], preview="overview"),
    brief_page("SCR-025", "sellers", "market", *WHAT["sellers"], preview="sellers"),
    brief_page("SCR-026", "seller-review", "market", *WHAT["seller-review"]),
    brief_page("SCR-010", "spot-check", "market", *WHAT["spot-check"]),
    brief_page("SCR-027", "all-orders", "market", *WHAT["all-orders"]),
    brief_page("SCR-018", "order-watch", "market", *WHAT["order-watch"]),
    brief_page("SCR-022", "arrange", "transport", *WHAT["arrange"]),
    brief_page("SCR-023", "delivery-watch", "transport", *WHAT["delivery-watch"]),
]

# ---- research -------------------------------------------------------------------------------------

# The run looked into 34 topics. Shown here: the ones an owner cares about, some of them joined. Not shown: what
# each record holds, maps, vehicle tracking, accounting, calendars, store rules and data protection (only a
# developer needs them, or nothing useful was found), and T-02 on fees, where the run only read about the post
# office's cash on delivery.
TOPICS = [
    topic("T-01", "Similar markets and their screens", "Features", "T-15"),
    topic("T-07", "Listing produce and bulk orders", "Features", "T-08"),
    topic("T-06", "Browsing a weekly list", "Screens"),
    topic("T-05", "Arranging local delivery", "Features"),
    topic("T-09", "Following a delivery", "Screens"),
    topic("T-03", "Rules for selling farm produce", "Rules", "T-16", "T-24"),
    topic("T-04", "Vegetable prices in Nashik", "Features"),
    topic("T-11", "Paying online", "Payments"),
    topic("T-12", "Writing by SMS and WhatsApp", "Services"),
    topic("T-18", "What a business account needs", "Features"),
    topic("T-20", "What farmer groups write down", "Features"),
    topic("T-25", "Food rules for small sellers", "Rules"),
    topic("T-29", "Bills and tax", "Rules"),
    topic("T-31", "Marathi and Hindi on a screen", "Screens"),
]

FACTS = [
    fact(
        "RI-003",
        "Ninjacart already brings farmers and kitchens together",
        "This Indian company links farmers with shops and restaurants, and plans its transport from the demand "
        "it expects.",
    ),
    fact(
        "RI-029",
        "Someone decides who may sell",
        "On online marketplaces, approving a seller is a step of its own: nobody offers anything before the team "
        "agrees.",
    ),
    fact(
        "RI-024",
        "Sellers can look after themselves",
        "With an overview of their own, sellers change products, handle orders and see their earnings without "
        "asking anyone.",
    ),
    fact(
        "RI-063",
        "A last order time turns orders into a picking list",
        "Farms fix a deadline and delivery days; until then, every new order updates the list of what to pick.",
    ),
    fact(
        "RI-061",
        "The weekly list comes at a fixed time",
        "Farmers who supply distributors send what they will have each week, by email, phone or text, at the time "
        "both sides agreed.",
    ),
    fact(
        "RI-052",
        "Farmer and buyer settle the week in advance",
        "When the list comes, until when to order, when it is confirmed and when it is delivered: all of it is "
        "agreed beforehand.",
    ),
    fact(
        "RI-059",
        "Not enough harvested: say so at once",
        "If a farmer cannot fill an order, the advice is to call the buyer as early as possible and explain why.",
    ),
    fact(
        "RI-047",
        "Delivery area, fee and days belong together",
        "On Locally Grown, a farm draws the area it delivers to, with its own fee and days. Buyers see it when "
        "they pay.",
    ),
    fact(
        "RI-049",
        "A photo shows that the goods arrived",
        "With Square, seller and buyer can both follow the courier, and a photo confirms the delivery.",
    ),
    fact(
        "RI-036",
        "Drivers can work without a signal",
        "A courier app can keep updates on the phone and send them once the connection is back.",
    ),
    fact(
        "RI-037",
        "Take the job, or pass it on",
        "A courier sees the pickup, the distance and the pay, and has a set time to accept before the job goes to "
        "someone else.",
    ),
    fact(
        "RI-116",
        "Farmers may not be charged a commission",
        "On the state's regulated markets, farmers pay for loading and weighing, but never a commission. The page "
        "is from 2018.",
    ),
    fact(
        "RI-138",
        "The buyer pays a small market fee",
        "It is usually between 50 paise and 1 rupee per 100 rupees of produce; each market committee sets its own "
        "rate.",
    ),
    fact(
        "RI-146",
        "Farmers get their money on the day of weighing",
        "The state's market rules ask for payment on the same day, with only lawful charges taken off.",
    ),
    fact(
        "RI-098",
        "Farmers and their groups need no bank guarantee",
        "For a licence to sell directly, single farmers, farmer companies and cooperatives do not have to leave a "
        "deposit.",
    ),
    fact(
        "RI-143",
        "Nashik onions start at 45 to 55 mm",
        "A wholesaler calls this the standard size, so buyers will expect to see sizes.",
    ),
    fact(
        "RI-168",
        "Transport is charged on top",
        "A vegetable supplier in Nashik leaves transport out of its prices and adds it separately, like your "
        "delivery fee.",
    ),
    fact(
        "RI-182",
        "The bank's message names the seller and the amount",
        "After an online payment in India, the SMS or email has to show the shop's name, not the payment "
        "service's.",
    ),
    fact(
        "RI-187",
        "WhatsApp is mostly outside the rules for SMS",
        "India's telecom regulator says that its rules against unwanted business messages hardly cover apps such "
        "as WhatsApp.",
    ),
    fact(
        "RI-081",
        "A saved address fills in every order",
        "At Candid Wholesale, shops store their delivery addresses once and choose the usual one.",
    ),
    fact(
        "RI-152",
        "Every extra question costs sign-ups",
        "One maker of order software says that each further required field loses 3 to 5 in 100 applicants.",
    ),
    fact(
        "RI-074",
        "What a farmer group knows about its members",
        "Phone number, language, crops, land, village and bank account: a good member list has them all.",
    ),
    fact(
        "RI-069",
        "Written down when produce comes in",
        "Who brought it, which crop, how much, on which day and in what condition.",
    ),
    fact(
        "RI-153",
        "Small food shops register for ₹100",
        "Up to 1.5 crore rupees of sales a year, a shop only has to register with the food authority.",
    ),
    fact(
        "RI-127",
        "The bill is due before the goods leave",
        "For goods, a tax invoice has to be written before they are sent, or as they are handed over.",
    ),
]

ACTIVITIES = [
    search("T-01", "Which apps already bring farmers and restaurants together in India?"),
    read("RI-003", "An overview of Indian companies that work with farmers"),
    read("RI-029", "A guide to building an online marketplace"),
    search("T-07", "How do farms sell by the week, in bulk?"),
    read("RI-061", "A university's advice on selling produce to distributors"),
    read("RI-063", "Selling produce wholesale, from deadline to picking list"),
    search("T-06", "How do buyers look through what is available this week?"),
    search("T-05", "How is local delivery arranged for bulk orders?"),
    read("RI-047", "How a farm sets up its delivery area"),
    read("RI-049", "Square's help page about delivery"),
    search("T-03", "Which rules apply to selling farm produce in Maharashtra?"),
    read("RI-116", "Questions and answers from the state's marketing office"),
    read("RI-146", "The state's market rules, as a PDF"),
    search("T-04", "What do vegetables cost in Nashik, and who sets the price?"),
    read("RI-143", "A vegetable wholesaler's page about onions"),
    search("T-09", "How do drivers keep a delivery up to date?"),
    read("RI-036", "How apps for couriers are built"),
    search("T-11", "Which rules apply to paying online in India?"),
    read("RI-182", "The central bank's rules for online payments"),
    search("T-12", "May the app write to farmers by SMS or WhatsApp?"),
    read("RI-187", "A paper by the telecom regulator"),
    search("T-18", "What does a business account for orders need?"),
    read("RI-081", "A wholesaler's help page about accounts"),
    search("T-20", "What does a farmer group write down?"),
    read("RI-074", "How farmer groups keep in touch with their members"),
    search("T-25", "Does a small food seller have to register?"),
    read("RI-153", "Food rules for people who sell online"),
    search("T-29", "When does a bill have to be written?"),
    read("RI-127", "A checklist for tax invoices"),
    search("T-31", "How long do Marathi and Hindi words get on a button?"),
]

CHANGES = [
    change(
        "who-pays",
        "rule",
        "Let your manager choose who pays the commission: farmer or buyer",
        "State rules may forbid taking it from farmers. A switch keeps both ways open.",
        facts=("RI-116", "RI-138"),
        added="A setting on the manager side decides whether the farmer or the buyer pays the commission.",
    ),
    change(
        "order-deadline",
        "rule",
        "Give every listing delivery days and a last order time",
        "Farmers pick exactly what was ordered, and buyers know when it comes.",
        facts=("RI-063", "RI-052", "RI-061"),
        added="Every listing has its delivery days and a last time to order.",
    ),
    change(
        "shortage",
        "feature",
        "Let farmers report a shortage after an order",
        "When the harvest is smaller, the kitchen should hear it before the driver arrives.",
        facts=("RI-059",),
        added="A seller can report a shortage on an order, and the buyer hears about it at once.",
    ),
    change(
        "size",
        "field",
        "Ask for the size on every listing",
        "Kitchens buy onions by size, and it saves arguments at the door.",
        facts=("RI-143", "RI-069"),
        added="Listings carry a size, with the usual ones for each crop ready to pick.",
    ),
    change(
        "no-signal",
        "state",
        "Let drivers keep working without a signal",
        "Reception on farm roads is poor; updates go out when the phone is back online.",
        facts=("RI-036",),
        added="Delivery updates are kept on the phone and sent once there is a connection.",
    ),
    change(
        "photo",
        "feature",
        "Ask drivers for a photo when they deliver",
        "Useful in an argument, but you want a simple delivery status on day one.",
        facts=("RI-049",),
        suggested="leave",
        added="The driver takes a photo when handing over an order.",
    ),
]

# the disagreements the run reported are false or technical; it did find this one, but never set it against the
# 4% of the interview
CONFLICTS = [
    "You plan to take 4% from the farmer. The state's marketing office says farmers may not be charged a "
    "commission. Please ask a lawyer whether that covers your app.",
]
GAPS = [
    "What similar markets in Nashik charge: nothing we could rely on, so your two fees are not compared.",
    "How buyers look through a weekly list: nothing certain, so the plan follows what you told us.",
    "How long Marathi and Hindi words get: nothing found, so the plan leaves extra room.",
]

# ---- the plan -------------------------------------------------------------------------------------

OFFLINE = "Shows what was loaded last, and says that it may be out of date."

PLAN = {
    "summary": (
        "Four phone apps with 37 screens: for farmers, for buyers, for transport partners and for your manager. "
        "Buyers order from a weekly list and pay online. Live tracking of deliveries comes later."
    ),
    "apps": [
        {"id": "farmer", "name": "Farmer or FPO app", "kind": "phone"},
        {"id": "buyer", "name": "Buyer app", "kind": "phone"},
        {"id": "driver", "name": "Transport partner app", "kind": "phone"},
        {"id": "manager", "name": "Manager side", "kind": "phone"},
    ],
    # the run has nine: "Buyer" (every screen it opens is open to the three below too) and "FPOs" are not shown
    "roles": [
        role(
            "farmers", "Farmers", "List produce with quantity and price, and see orders", "ROL-002"
        ),
        role(
            "coordinators",
            "FPO coordinators",
            "List produce for the farmers of a group",
            "ROL-004",
            "ROL-008",
        ),
        role(
            "purchasers",
            "Purchase managers",
            "Order and pay for a restaurant or shop",
            "ROL-001",
            "ROL-006",
        ),
        role("owners", "Business owners", "Order, pay and decide who else may order", "ROL-007"),
        role(
            "staff", "Kitchen, shop staff", "Use the account of their restaurant or shop", "ROL-009"
        ),
        role(
            "drivers",
            "Transport partners",
            "Deliver the orders and keep their status up to date",
            "ROL-003",
        ),
        role(
            "managers",
            "Market manager",
            "Check sellers, look after orders and arrange delivery",
            "ROL-005",
        ),
    ],
    # The run has five areas that reach across the apps. The site shows an area inside one app, so they are split
    # here; account and sign-in, the same in all four, stands once.
    "areas": [
        area(
            "listings",
            "farmer",
            "Produce listings",
            "What a seller offers, and who the seller is",
            "MOD-002",
            page(
                "my-listings",
                "SCR-007",
                *WHAT["my-listings"],
                parts=[
                    must("Listings", "Produce, price, what is left, and whether it is on sale"),
                    should("This week", "How much was sold"),
                ],
                states={
                    "Not checked yet": "Says that your manager is looking at the account; listing starts after that.",
                    "Nothing listed": "Offers to add the first produce.",
                    "No connection": OFFLINE,
                },
                actions=["Add produce", "Change a listing", "Take it off sale"],
                preview="my-listings",
            ),
            page(
                "listing",
                "SCR-008",
                *WHAT["listing"],
                parts=[
                    must("Produce", "What it is, how many kilos, and the price per kilo"),
                    must("On sale", "From when until when"),
                    should("What you get", "The amount that is left after the commission"),
                ],
                states={
                    "Seller not checked yet": "Can be saved, and goes on sale once your manager agrees.",
                    "Already ordered": "The quantity cannot go below what buyers have ordered.",
                    "Not saved": "Keeps what was typed and offers to try again.",
                },
                actions=["Put on sale", "Save changes", "Take it off sale"],
                preview="listing",
            ),
            page(
                "farmer",
                "SCR-S001",
                "Farmer details",
                "Who you are, so that the market can check you",
            ),
            page(
                "group",
                "SCR-S002",
                "Farmer group details",
                "Who your group is, so that the market can check it",
            ),
        ),
        area(
            "sold",
            "farmer",
            "Seller orders",
            "What was ordered, what to pack and what is paid",
            "MOD-003",
            page(
                "seller-orders",
                "SCR-016",
                *WHAT["seller-orders"],
                parts=[
                    must("Orders", "Buyer, produce, quantity and amount, by delivery day"),
                    should("To pack", "How many kilos the day adds up to"),
                    should("What you get", "Sales, commission and what is left"),
                ],
                states={
                    "No orders yet": "Says so, and shows what is on sale.",
                    "Not paid yet": "Marked, so that nobody packs too early.",
                    "No connection": OFFLINE,
                },
                actions=["Accept an order", "Open an order"],
                preview="seller-orders",
            ),
            page("seller-order", "SCR-017", *WHAT["seller-order"]),
        ),
        area(
            "account",
            "farmer",
            "Account and sign-in",
            "The same in all four apps: signing in, language, settings and help",
            "MOD-001",
            page(
                "sign-in",
                "SCR-001",
                *WHAT["sign-in"],
                parts=[
                    must("Phone number", "For farmers and drivers, who then get a code"),
                    must("Email and password", "For your manager"),
                    should("A problem", "What went wrong, in plain words"),
                ],
                states={
                    "Code sent": "Says where it went, and when to ask for another.",
                    "Too many tries": "Says when to try again.",
                },
                actions=["Send me a code", "Sign in"],
            ),
            page("code", "SCR-S004", *WHAT["code"]),
            page("forgot", "SCR-S005", *WHAT["forgot"]),
            page("new-password", "SCR-S006", *WHAT["new-password"]),
            page("profile", "SCR-004", *WHAT["profile"]),
            page("settings", "SCR-S007", *WHAT["settings"]),
            page("language", "SCR-028", *WHAT["language"], preview="marathi"),
            page("permission", "SCR-S010", *WHAT["permission"]),
            page("help", "SCR-S008", *WHAT["help"]),
            page("delete", "SCR-S009", *WHAT["delete"]),
        ),
        area(
            "produce",
            "buyer",
            "Weekly produce",
            "What farmers offer this week",
            "MOD-002",
            page(
                "weekly",
                "SCR-005",
                *WHAT["weekly"],
                parts=[
                    must(
                        "Produce",
                        "Name, village, price per kilo, what is left and the smallest order",
                    ),
                    must("Kinds", "Vegetables, grapes and leafy greens, each in a group"),
                    should("Next delivery", "The day, and where the market delivers"),
                ],
                states={
                    "Nothing yet this week": "Says so, and when to look again.",
                    "Sold out": "Stays in the list, marked, and cannot be ordered.",
                    "No connection": OFFLINE,
                },
                actions=["Choose a kind", "Open a listing"],
                preview="weekly",
            ),
            page(
                "produce",
                "SCR-006",
                *WHAT["produce"],
                parts=[
                    must(
                        "The listing", "Price per kilo, what is left, and until when it is on sale"
                    ),
                    must("How much", "The quantity in kilos, and what it comes to"),
                    should(
                        "Who sells it",
                        "Farmer or group, village, and that your manager checked them",
                    ),
                ],
                states={
                    "Not enough left": "Offers the quantity that is still there.",
                    "Sold out": "Says so and leads back to the week.",
                    "No connection": "Can be read, but not ordered.",
                },
                actions=["Add to my order", "Back to this week"],
                preview="produce",
            ),
        ),
        area(
            "orders",
            "buyer",
            "Orders and payments",
            "From the first kilo to the receipt",
            "MOD-003",
            page("orders", "SCR-011", *WHAT["orders"]),
            page(
                "review",
                "SCR-012",
                *WHAT["review"],
                parts=[
                    must("Produce", "Each kind with quantity, price and seller"),
                    must("Delivery", "The day, the address and the fee"),
                    must("Total", "Produce and delivery together, before anyone pays"),
                ],
                states={
                    "Price changed": "Shows the old and the new price; the buyer agrees first.",
                    "Less is left": "Names the produce and offers what is still there.",
                    "No connection": "Keeps the order on the phone until it can be sent.",
                },
                actions=["Place the order", "Change a quantity", "Choose another day"],
                preview="review",
            ),
            page("placed", "SCR-013", *WHAT["placed"]),
            page(
                "pay",
                "SCR-014",
                *WHAT["pay"],
                parts=[
                    must("The amount", "Produce, delivery fee and total"),
                    must("Ways to pay", "UPI and card"),
                    should("Your payment", "Whether it is on its way or did not go through"),
                ],
                states={
                    "Payment declined": "Nothing is charged; the order waits and can be paid another way.",
                    "Payment on its way": "Nobody can pay a second time while the first is open.",
                    "No connection": "Paying waits until the phone is online again.",
                },
                actions=["Pay now", "Check my payment", "Change the order"],
                preview="pay",
            ),
            page(
                "result",
                "SCR-015",
                *WHAT["result"],
                parts=[
                    must("The result", "Paid, still on its way or failed, and what happens next"),
                    should("Sellers", "Which of them have accepted the order"),
                    could("Receipt", "The amounts, and how it was paid"),
                ],
                states={
                    "Still on its way": "The sellers do not start yet; it can be checked again.",
                    "Failed": "Offers to try again, or to ask for help.",
                },
                actions=["See my orders", "Check again", "Try again"],
                preview="placed",
            ),
        ),
        area(
            "business",
            "buyer",
            "Business account",
            "Who orders for which restaurant or shop",
            "MOD-001",
            page("choose", "SCR-002", *WHAT["choose"]),
            page("business", "SCR-003", *WHAT["business"], preview="business"),
        ),
        area(
            "driving",
            "driver",
            "Deliveries",
            "Today's stops, from the farm to the kitchen door",
            "MOD-004",
            page(
                "deliveries",
                "SCR-019",
                *WHAT["deliveries"],
                parts=[
                    must("Stops", "Where, how many kilos, and until when"),
                    should("Progress", "How many stops are done"),
                ],
                states={
                    "Nothing today": "Says so, and shows the next day with deliveries.",
                    "No connection": OFFLINE,
                },
                actions=["Open a stop", "Show the way"],
                preview="deliveries",
            ),
            page("delivery", "SCR-020", *WHAT["delivery"]),
            page(
                "update",
                "SCR-021",
                *WHAT["update"],
                parts=[
                    must("The stop", "Buyer, address and load"),
                    must("Status", "Picked up, delivered or not possible"),
                    should("Not possible", "The reason, so that your manager can help"),
                ],
                states={
                    "Cannot deliver": "Asks for a reason and tells your manager.",
                    "Someone else changed it": "Shows the newest status before anything is saved.",
                },
                actions=["Picked up", "Delivered", "I cannot deliver this"],
                preview="delivery",
            ),
        ),
        area(
            "market",
            "manager",
            "Marketplace oversight",
            "Sellers, listings and orders at a glance",
            "MOD-005",
            page(
                "overview",
                "SCR-024",
                *WHAT["overview"],
                parts=[
                    must("Needs you", "Sellers to check, orders without a driver, failed payments"),
                    must("This week", "Orders, sales and commission"),
                    should("Day by day", "Sales as a small chart"),
                ],
                states={
                    "Nothing to do": "Says that everything is looked after.",
                    "Old numbers": "Shows when they were last updated.",
                },
                actions=["Check a seller", "Arrange a delivery", "Open an order"],
                preview="overview",
            ),
            page(
                "sellers",
                "SCR-025",
                *WHAT["sellers"],
                parts=[
                    must("Waiting", "Who they are, what they grow, and what is missing"),
                    should("Decided", "Who was approved or refused, and when"),
                ],
                states={
                    "Nobody is waiting": "Says so, and shows who was approved last.",
                    "No connection": OFFLINE,
                },
                actions=["Check a seller"],
                preview="sellers",
            ),
            page(
                "seller-review",
                "SCR-026",
                *WHAT["seller-review"],
                parts=[
                    must("The seller", "Farmer or group, and what they told you about themselves"),
                    must("Your decision", "Approve, refuse, or ask for something first"),
                    should("Notes", "Only your team can read them"),
                ],
                states={
                    "Something is missing": "The seller is asked for it and stays on the list.",
                    "Refused": "The seller hears why.",
                },
                actions=["Approve", "Refuse", "Ask for something"],
            ),
            page("spot-check", "SCR-010", *WHAT["spot-check"]),
            page("all-orders", "SCR-027", *WHAT["all-orders"]),
            page("order-watch", "SCR-018", *WHAT["order-watch"]),
        ),
        area(
            "transport",
            "manager",
            "Delivery",
            "Who brings what, and when",
            "MOD-004",
            page(
                "arrange",
                "SCR-022",
                *WHAT["arrange"],
                parts=[
                    must("The order", "Buyer, sellers, weight and delivery day"),
                    must("Transport partner", "Who brings it"),
                    must("Fee", "What the buyer pays for the delivery"),
                ],
                states={
                    "Nobody chosen": "The order stays open and shows up in the overview.",
                    "Already picked up": "The partner can no longer be changed.",
                },
                actions=["Give out the order", "Choose someone else"],
            ),
            page("delivery-watch", "SCR-023", *WHAT["delivery-watch"]),
            page("partner", "SCR-S003", *WHAT["partner"]),
        ),
    ],
    "journeys": [
        journey(
            "browse",
            "Look through the week",
            "Know what is fresh, how much there is and what it costs",
            ["purchasers", "owners", "staff"],
            ("See what is on sale this week", "weekly"),
            ("Check price, quantity and seller", "produce"),
            exceptions=["Sold out: it stays in the list, but nobody can order it."],
        ),
        journey(
            "order",
            "Order and pay",
            "Have produce at the kitchen door on the right day",
            ["purchasers", "owners"],
            ("Pick produce from the week", "weekly"),
            ("Say how many kilos", "produce"),
            ("Check the order and the delivery day", "review"),
            ("Place the order", "placed"),
            ("Pay by UPI or card", "pay"),
            ("See that it is paid", "result"),
            exceptions=[
                "Less is left than you asked for: the app offers what is still there.",
                "The payment fails: the order waits, and you can pay another way.",
                "The payment takes a while: the sellers start once the money has arrived.",
            ],
        ),
        journey(
            "keep-track",
            "Look after your orders",
            "Everyone in the business sees what was ordered and paid",
            ["purchasers", "owners", "staff"],
            ("Choose the business", "choose"),
            ("Open an order", "orders"),
            ("Pay one that is still open", "pay"),
            ("See that it is paid", "result"),
        ),
        journey(
            "list",
            "Sell a harvest",
            "Sell straight to kitchens and shops",
            ["farmers"],
            ("Open your listings", "my-listings"),
            ("Add produce, quantity and price", "listing"),
            ("See who ordered", "seller-orders"),
            ("Pack what is paid", "seller-order"),
            exceptions=[
                "Your account is not checked yet: the listing waits for the manager.",
                "The price is wrong: change it any time; orders already placed keep the old one.",
            ],
        ),
        journey(
            "list-group",
            "Sell for a farmer group",
            "Offer the harvest of many small farmers together",
            ["coordinators"],
            ("Open the group's listings", "my-listings"),
            ("Add what the members bring", "listing"),
            ("See who ordered", "seller-orders"),
            exceptions=["The group is not checked yet: its listings wait for the manager."],
        ),
        journey(
            "deliver",
            "Deliver an order",
            "Bring every order to the right door",
            ["drivers"],
            ("See today's stops", "deliveries"),
            ("Check pick-up and drop-off", "delivery"),
            ("Mark it as delivered", "update"),
            exceptions=["It cannot be delivered: say why, and the manager takes over."],
        ),
        journey(
            "look-after",
            "Look after the market",
            "Good sellers, and orders that arrive",
            ["managers"],
            ("See what needs you", "overview"),
            ("Open a waiting seller", "sellers"),
            ("Approve or refuse", "seller-review"),
            ("Check a listing by surprise", "spot-check"),
            ("Give an order to a transport partner", "arrange"),
            ("Follow the deliveries", "delivery-watch"),
            exceptions=["A seller's details are missing: the check stays open, with your notes."],
        ),
    ],
    "data": [
        record(
            "listing",
            "Produce listing",
            "What one seller offers for a time",
            ["Produce", "Quantity", "Price per kilo", "On sale from and until", "Seller"],
            ["Waiting for a check", "On sale", "Not on sale", "Sold out"],
        ),
        record(
            "order",
            "Order",
            "What a business buys for one delivery day",
            ["Business", "Produce and quantities", "Delivery day", "Produce total", "Delivery fee"],
            ["Placed", "Waiting for payment", "Paid", "Cancelled"],
        ),
        record(
            "payment",
            "Payment",
            "One try to pay for an order",
            ["Order", "Amount", "Paid on"],
            ["On its way", "Paid", "Failed"],
        ),
        record(
            "delivery",
            "Delivery",
            "Bringing one order to its buyer",
            ["Order", "Transport partner", "Fee", "Pick-up", "Drop-off"],
            ["Not given out", "Given out", "Picked up", "Delivered", "Not possible"],
        ),
        record("farmer", "Farmer", "Someone who sells their own harvest", ["Name", "May list"], []),
        record(
            "group", "Farmer group", "An FPO that sells for its members", ["Name", "May list"], []
        ),
        record(
            "business",
            "Business account",
            "A restaurant or shop, and the people who order for it",
            ["Name", "Restaurant or shop", "Owner", "Staff"],
            [],
        ),
        record(
            "review",
            "Seller check",
            "What your manager decided about a seller",
            ["Seller", "Notes", "Checked on"],
            ["Waiting", "Approved", "Refused"],
        ),
        record("partner", "Transport partner", "Who brings the orders", ["Name", "Contact"], []),
        record(
            "person",
            "Person",
            "Everyone who signs in",
            ["Name", "Phone or email", "Role", "Language"],
            [],
        ),
    ],
    "differences": [
        "Entering the code, help and deleting an account are in it although you did not ask: an app that people sign in to needs them.",
        "Live tracking of deliveries waits for a later version, as you said.",
        "Adding and changing a listing became one screen instead of two.",
        "All four apps are phone apps, also the manager's.",
    ],
    # the run asked about signing in and slow payments; the rest is what an owner has to settle before selling
    "confirm": [
        (
            "Commission",
            "State rules may forbid charging farmers a commission. Who checks whether that covers your 4%?",
        ),
        ("Payment service", "Which service should take the buyers' payments?"),
        ("Paying farmers", "When do farmers get their money: on the delivery day, or once a week?"),
        ("Delivery fee", "Who sets it, and does it depend on the weight or on the distance?"),
        (
            "Signing in",
            "Buyers: a phone code like farmers, or email and password like your manager?",
        ),
        ("Staff", "May the staff of a restaurant place and pay orders, or only prepare them?"),
        ("Slow payments", "How long should an order wait for its payment before it is cancelled?"),
        ("Shortages", "What happens to the money when a farmer brings less than was ordered?"),
    ],
    "risks": [
        (
            "warning",
            "Taking the 4% from farmers may not be allowed in Maharashtra. Ask a lawyer before you launch.",
        ),
        (
            "warning",
            "Payments are only tested in the first build. Nobody can pay for real until a payment service is connected.",
        ),
        (
            "warning",
            "The Marathi and Hindi words need a check by people who speak them every day.",
        ),
        (
            "note",
            "Your answers about signing in did not quite fit together; the plan follows your own words.",
        ),
        (
            "note",
            "Research found little about similar markets in Nashik, so fees and prices follow what you said.",
        ),
    ],
    "storeRules": [
        (
            "Apple",
            "People can delete their account inside the app.",
            "https://developer.apple.com/support/offering-account-deletion-in-your-app/",
        ),
        (
            "Google",
            "People can also ask on a web page to have their account deleted.",
            "https://support.google.com/googleplay/android-developer/answer/13327111",
        ),
        (
            "Apple",
            "The store page says which data the app collects.",
            "https://developer.apple.com/app-store/app-privacy-details/",
        ),
        (
            "Google",
            "The app is built for a recent version of Android.",
            "https://support.google.com/googleplay/android-developer/answer/11926878",
        ),
        (
            "Google",
            "The app asks before it sends notifications.",
            "https://developer.android.com/develop/ui/views/notifications/notification-permission",
        ),
        (
            "Apple",
            "The review team gets an account to try each of the four apps.",
            "https://developer.apple.com/app-store/review/guidelines/",
        ),
    ],
    "later": [
        ("Live delivery tracking", "You said a simple delivery status is enough on day one."),
    ],
    "look": {
        "words": ["Fresh", "Calm", "Simple"],
        "accent": APP["accent"],
        "note": (
            "Fresh green on white, with large prices and few words, so that a list can be read in a field, in "
            "bright sun, or with one hand in a kitchen."
        ),
    },
    # the check of a finished plan by a second agent does not run for an app of this size
    "check": {"state": "not_run", "items": []},
    # 60 of the 137 files, every folder kept
    "files": [
        ("AGENTS.md", 1),
        ("INDEX.md", 1),
        ("prefix.bundle.md", 1),
        ("apps/*", 4),
        ("global/copy/*", 3),
        ("global/*", 13),
        ("modules/*", 5),
        ("data-model/*", 5),
        ("contract/resources/*", 3),
        ("contract/schemas/*", 3),
        ("contract/*", 4),
        ("screens/*", 17),
    ],
}
