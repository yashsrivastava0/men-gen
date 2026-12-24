"""TruckSetu, the large example: what we took from the saved runs and what we changed.

Interview of 2026-11-10 (30 questions, 20 shown), research of 2026-11-13, plan of 2026-12-23. The plan run is our
real planning engine, but its answers were written by a coding assistant and not by the models of the product. It
planned a copy of the Brief in which 68 empty screens had been written out by hand; the conversation is the same.

The first 300 letters of the person's message are saved word for word, the rest only as quoted pieces: from
"upload delivery proof" on, the joining words are ours. Customers, amounts, trip numbers and first names in the
drawings are invented. The trip in the drawings is the same one everywhere: 14 tonnes from Chakan to Chennai.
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
    fact,
    feature,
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
    "compass": "docs/compass/research-inputs/thorough-freight-fleet-india.json",
    "research": "docs/research-agent/outputs/claude-2026-11-13/big-freight-fleet-india",
    # the same Brief with the screens written out that the live run had left as templates; it was planned from this
    "screens": "docs/compass/outputs/stand-in-enterprise-freight-india.json",
    "spec": "docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C",
}

CARD = {
    "slug": "freight-fleet",
    "title": "TruckSetu",
    "about": "Booking, dispatch and delivery for 400 trucks",
    "idea": (
        "We are TruckSetu, a freight and fleet company in Pune with 400 trucks and 600 drivers and branches in "
        "Mumbai, Delhi, Chennai, Kolkata and Ahmedabad. We want one app and portal where customers book loads and "
        "track them, dispatchers assign trucks and drivers, drivers update trips and upload delivery proof, and "
        "our fleet, finance and compliance teams manage maintenance, fuel, permits, invoices and payments. We "
        "handle sensitive customer and driver data and must follow Indian transport and GST rules."
    ),
    "size": "large",
    "keywords": [
        "freight",
        "fleet",
        "truck",
        "trucking",
        "lorry",
        "vehicle",
        "load",
        "cargo",
        "dispatch",
        "dispatcher",
        "driver",
        "delivery driver",
        "logistics",
        "transport",
        "transporter",
        "haulage",
        "shipment",
        "shipping",
        "courier",
        "container",
        "proof of delivery",
        "gps",
    ],
    "on": "2026-11-10",
    "note": (
        "The questions and the research are a saved run of our agents, shortened and tidied. The Brief's "
        "screen list and the plan are from a test of our planner, with stand-in answers instead of a live "
        "model."
    ),
    "screens": ["status", "trips", "proof", "costs"],
    "heroScreen": "status",
}

# ---- drawings -------------------------------------------------------------------------------------

APP = {
    "appName": "TruckSetu",
    "accent": "#1e3a8a",
    "onAccent": "#ffffff",
    "look": {"round": 0},
}


def driver_tabs(active: int) -> dict:
    return tabs(
        active, ("Trips", "map"), ("Costs", "receipt"), ("Notices", "bell"), ("Profile", "user")
    )


# In the portals these labels are the menu on the left.


def dispatch_menu(active: int) -> dict:
    return tabs(
        active,
        ("Bookings", "list"),
        ("Waiting", "clock"),
        ("Notices", "bell"),
        ("Settings", "settings"),
    )


def manager_menu(active: int) -> dict:
    return tabs(
        active,
        ("Branches", "chart"),
        ("Trucks", "truck"),
        ("People", "users"),
        ("Settings", "settings"),
    )


def finance_menu(active: int) -> dict:
    return tabs(
        active,
        ("Invoices", "receipt"),
        ("Payments", "chart"),
        ("Papers", "shield"),
        ("Expiring", "clock"),
    )


def customer_menu(active: int) -> dict:
    return tabs(
        active,
        ("Bookings", "list"),
        ("Tracking", "map"),
        ("Invoices", "receipt"),
        ("Company", "users"),
    )


SCREENS = [
    # the driver app
    screen(
        "trips",
        "My trips",
        appbar("My trips", "Tuesday, 10 Nov", "avatar", "S"),
        hero("Pune to Chennai", "Loading at Chakan, 2:00 pm", "Next trip", "truck"),
        button("Accept trip"),
        section("Later"),
        item("Chennai to Bengaluru", "Mon 16 Nov · trip 4133", badge="Planned"),
        item("Bengaluru to Pune", "Wed 18 Nov · trip 4140", badge="Planned"),
        section("Done"),
        item("Mumbai to Pune", "Sun 8 Nov · trip 4098", badge="POD checked", tone="ok"),
        item("Ahmedabad to Mumbai", "Fri 6 Nov · trip 4071", badge="POD missing", tone="warn"),
        stat(("This month", "5 trips"), ("On time", "4 of 5")),
        driver_tabs(0),
    ),
    screen(
        "trip",
        "Trip details",
        appbar("Trip details", "Trip 4127 · Pune to Chennai", "bell"),
        row("Pick-up", "Chakan, gate 4"),
        row("Loading", "Today, 2:00 pm"),
        row("Load", "14 tonnes, auto parts"),
        row("Truck", "3206 · 32 ft container"),
        row("Drop", "Sriperumbudur, Chennai"),
        row("Deliver by", "Sat 14 Nov, 10:00 am"),
        row("Extra stop", "Hosur, 2 pallets"),
        section("Papers"),
        item("LR copy", "Number 88214", badge="Ready", tone="ok"),
        item("E-way bill", "Valid until 16 Nov", badge="Ready", tone="ok"),
        item("POD", "Photo at delivery", badge="Needed", tone="warn"),
        notice("Keep the LR copy in the cabin."),
        button("I have reached Chakan"),
        button("Open in maps", secondary=True),
        driver_tabs(0),
    ),
    screen(
        "status",
        "Trip status",
        appbar("Trip status", "Trip 4127 · on the way to Chennai", "bell"),
        chips("Loaded", "On the way", "Delivered", active=1),
        map_view(3, route=True),
        progress("640 of 1,170 km", 0.55),
        row("Now", "Near Chitradurga"),
        row("Arrives", "Sat 14 Nov, about 8:00 am", strong=True),
        notice("On time. Deliver by 10:00 am.", "ok"),
        button("Add an update"),
        driver_tabs(0),
    ),
    screen(
        "proof",
        "Proof of delivery",
        appbar("Proof of delivery", "Trip 4127 · Sriperumbudur"),
        row("Arrived", "Sat 14 Nov, 7:50 am"),
        section("Photos of the signed POD"),
        item("Page 1", "Stamp and signature", badge="Clear", tone="ok", art="receipt"),
        item("Page 2", "List of goods", badge="Clear", tone="ok", art="checklist"),
        field("Received by", "Stores, gate 2"),
        field("Pallets delivered", "14 of 14"),
        toggle("Something is damaged or missing", False),
        notice("The office checks the photos, then the trip is closed."),
        button("Send proof"),
        button("Add another photo", secondary=True),
    ),
    screen(
        "costs",
        "Trip costs",
        appbar("Trip costs", "Trip 4127 · to Chennai", "avatar", "S"),
        stat(("Advance", "₹20,000"), ("Spent", "₹18,188")),
        progress("₹1,812 left", 0.91),
        section("Added by you"),
        item("Diesel, Hubballi", "180 litres · 11 Nov", "₹16,488", badge="Checked", tone="ok"),
        item("Loading help, Chakan", "10 Nov", "₹800", badge="Checked", tone="ok"),
        item("Tyre repair, Satara", "10 Nov", "₹650", badge="Sent"),
        item("Parking, Tumakuru", "No receipt", "₹250", badge="Sent"),
        row("Tolls", "Paid by the truck's FASTag"),
        button("Add a cost"),
        button("Ask for an advance", secondary=True),
        driver_tabs(1),
    ),
    screen(
        "waiting",
        "Waiting to send",
        appbar("Waiting to send", "No network since 3:20 pm"),
        hero(
            "3 updates saved",
            "They go out as soon as the phone has a signal",
            "Offline",
            "checklist",
        ),
        item("Loaded", "Trip 4127 · 3:34 pm", badge="Waiting", tone="warn"),
        item("LR copy, 2 photos", "Trip 4127 · 3:41 pm", badge="Waiting", tone="warn"),
        item("Tyre repair", "₹650 · 5:05 pm", badge="Waiting", tone="warn"),
        section("Sent today"),
        item("Reached Chakan", "Trip 4127 · 1:52 pm", badge="Sent", tone="ok"),
        item("Trip accepted", "Trip 4127 · 10:12 am", badge="Sent", tone="ok"),
        notice("Keep driving. Nothing is lost if the phone restarts."),
        button("Try now"),
        driver_tabs(0),
    ),
    screen(
        "hindi",
        "Language settings",
        appbar("ट्रिप 4127", "Language settings · हिन्दी", "bell"),
        chips("पहुँच गए", "लोड हुआ", "रास्ते में", "डिलीवर", active=0),
        row("रूट", "पुणे से चेन्नई"),
        section("अगला काम"),
        row("लोडिंग", "चाकण, गेट 4"),
        row("समय", "दोपहर 2:00 बजे"),
        row("माल", "14 टन, ऑटो पार्ट्स"),
        row("पहुँचाना है", "शनि, 14 नवंबर"),
        section("कागज़ात"),
        item("LR कॉपी", "नंबर 88214", badge="तैयार", tone="ok"),
        item("ई-वे बिल", "16 नवंबर तक मान्य", badge="तैयार", tone="ok"),
        item("POD", "डिलीवरी पर फ़ोटो लें", badge="बाकी", tone="warn"),
        notice("भाषा: हिन्दी, मराठी, English"),
        button("लोड हो गया"),
        button("मैप में खोलें", secondary=True),
        tabs(0, ("ट्रिप", "map"), ("खर्च", "receipt"), ("सूचना", "bell"), ("प्रोफ़ाइल", "user")),
    ),
    # The portals. The site draws them as web pages: figures on top, a table, facts at the side and the
    # first button as the page's main action. On a phone the list simply runs on under the tab bar.
    screen(
        "open-bookings",
        "Open bookings",
        appbar("Open bookings", "Pune branch · Tuesday, 10 Nov", "avatar", "PN"),
        stat(
            ("To assign", "14"),
            ("Loading today", "3"),
            ("Trucks free", "23"),
            ("Time to assign", "11 min"),
        ),
        chips("All", "Loading today", "Tomorrow", "Details missing"),
        item(
            "Chakan to Chennai",
            "32 ft container · 14 t",
            "₹68,500",
            badge="Today, 2:00 pm",
            tone="warn",
        ),
        item(
            "Ranjangaon to Delhi",
            "32 ft container · 9 t",
            "₹81,000",
            badge="Today, 4:00 pm",
            tone="warn",
        ),
        item(
            "Bhosari to Nashik",
            "14 ft closed · 3 t",
            "₹11,200",
            badge="Today, 5:30 pm",
            tone="warn",
        ),
        item(
            "Talegaon to Ahmedabad", "19 ft open · 7 t", "₹27,400", badge="Tomorrow", tone="muted"
        ),
        item(
            "Bhosari to Kolkata",
            "32 ft container · 15 t",
            "₹1,12,000",
            badge="Tomorrow",
            tone="muted",
        ),
        item("Pirangut to Mumbai", "14 ft closed · 4 t", "₹9,800", badge="Tomorrow", tone="muted"),
        item("Chakan to Gurugram", "No weight given yet", "₹79,000", badge="Ask customer"),
        item(
            "Shirwal to Hyderabad", "22 ft open · 10 t", "₹34,600", badge="Thu 12 Nov", tone="muted"
        ),
        item(
            "Jejuri to Bengaluru", "22 ft open · 9 t", "₹41,300", badge="Thu 12 Nov", tone="muted"
        ),
        item("Talegaon to Surat", "19 ft open · 6 t", "₹19,700", badge="Thu 12 Nov", tone="muted"),
        section("Trucks free now"),
        row("32 ft container", "9"),
        row("22 ft open", "6"),
        row("19 ft open", "5"),
        row("14 ft closed", "3"),
        notice("One booking has no weight yet. Ask the customer before you send a truck.", "warn"),
        button("Assign a truck"),
        dispatch_menu(0),
    ),
    screen(
        "assign",
        "Assign truck and driver",
        appbar("Assign truck and driver", "Booking 2291 · Chakan to Chennai", "avatar", "PN"),
        map_view(3),
        section("Trucks free near Chakan"),
        item("Truck 3206", "32 ft container · 6 km away", badge="Papers valid", tone="ok"),
        item("Truck 1187", "32 ft container · 14 km away", badge="Permit ends Fri", tone="warn"),
        item(
            "Hired truck", "32 ft container · 9 km away", "₹61,000", badge="Owner agreed", tone="ok"
        ),
        section("Drivers free today"),
        item("Santosh", "Knows the road · rested 14 hours", badge="Free", tone="ok"),
        item("Gurpreet", "Was in Chennai in October", badge="Free", tone="ok"),
        item("Imran", "On the way back from Nashik", badge="Free at 1:00 pm", tone="muted"),
        section("The load"),
        row("Goods", "Auto parts, 16 pallets"),
        row("Weight", "14 tonnes"),
        row("Loading", "Today, 2:00 pm"),
        row("Extra stop", "Hosur"),
        row("Deliver by", "Sat 14 Nov"),
        row("Customer pays", "₹68,500", strong=True),
        notice("Truck 1187: its national permit ends before this trip does.", "warn"),
        button("Send to driver"),
        button("Look for a hired truck", secondary=True),
        dispatch_menu(0),
    ),
    screen(
        "book",
        "New booking",
        appbar("New booking", "Tamhini Components, Pune", "avatar", "TC"),
        field("Pick-up", "Chakan, gate 4"),
        field("Drop", "Sriperumbudur, Chennai"),
        field("Goods", "Auto parts, 16 pallets"),
        field("Weight", "14 tonnes"),
        field("Loading", "Tue 10 Nov, 2:00 pm"),
        field("Extra stop", "Hosur, 2 pallets"),
        section("Truck"),
        chips("32 ft container", "22 ft open", "19 ft open", "14 ft closed"),
        section("Book again"),
        item("Chakan to Sriperumbudur", "27 Oct · 14 t", "₹68,500", badge="On time", tone="ok"),
        item("Chakan to Sanand", "19 Oct · 8 t", "₹29,800", badge="On time", tone="ok"),
        item("Mumbai to Pune", "8 Oct · 11 t", "₹14,500", badge="1 day late", tone="warn"),
        section("Your rate card"),
        row("Chakan to Chennai", "₹66,500"),
        row("Extra stop", "₹2,000"),
        row("Waiting over 4 hours", "₹500 an hour"),
        row("Total", "₹68,500", strong=True),
        toggle("Updates on WhatsApp", True),
        toggle("Loading help needed", False),
        notice("We check the details before a truck is sent."),
        button("Book this load"),
        button("Ask for a quote", secondary=True),
        customer_menu(0),
    ),
    screen(
        "track",
        "Trip map",
        appbar("Trip map", "Booking 2291 · to Sriperumbudur", "avatar", "TC"),
        map_view(3, route=True),
        progress("640 of 1,170 km", 0.55),
        row("Now", "Near Chitradurga"),
        row("Arrives", "Sat 14 Nov, 8:00 am", strong=True),
        section("What happened"),
        item("Back on the road", "Thu 12 Nov, 6:05 am"),
        item("Night stop, Hubballi", "Wed 11 Nov, 8:20 pm"),
        item("Loaded, 16 pallets", "Tue 10 Nov, 3:34 pm", badge="2 photos", tone="accent"),
        item("Truck reached Chakan", "Tue 10 Nov, 1:52 pm"),
        item("Driver accepted", "Tue 10 Nov, 10:12 am"),
        section("Trip and papers"),
        row("Truck", "3206 · 32 ft"),
        row("LR copy", "88214"),
        row("E-way bill", "Valid until 16 Nov"),
        row("Deliver by", "Sat 14 Nov, 10:00 am"),
        button("Download LR copy"),
        button("Report a problem", secondary=True),
        customer_menu(1),
    ),
    screen(
        "invoices",
        "Invoice register",
        appbar("Invoice register", "November · all branches", "avatar", "FN"),
        stat(
            ("Ready to send", "3"),
            ("Not paid yet", "₹38.4 lakh"),
            ("Late", "₹6.2 lakh"),
            ("Paid this month", "₹61.7 lakh"),
        ),
        chips("All", "Ready to send", "Not paid", "Late"),
        item("Tamhini Components", "Invoice 5521 · trip 4098", "₹14,500", badge="Ready to send"),
        item("Kumbharli Paper", "Invoice 5520 · trip 4093", "₹58,200", badge="Ready to send"),
        item("Ambenali Foods", "Invoice 5519 · trip 4090", "₹27,400", badge="Ready to send"),
        item(
            "Varandha Appliances",
            "Invoice 5517 · trip 4084",
            "₹81,000",
            badge="Due 24 Nov",
            tone="muted",
        ),
        item(
            "Malshej Dairy", "Invoice 5516 · trip 4079", "₹22,600", badge="Due 22 Nov", tone="muted"
        ),
        item("Ambenali Foods", "Invoice 5512 · October", "₹2,14,000", badge="Paid", tone="ok"),
        item("Varandha Appliances", "Invoice 5498 · trip 4012", "₹81,000", badge="Paid", tone="ok"),
        item(
            "Kumbharli Paper",
            "Invoice 5483 · trip 3962",
            "₹58,200",
            badge="12 days late",
            tone="warn",
        ),
        item("Tamhini Components", "Invoice 5478 · trip 3951", "₹68,500", badge="Paid", tone="ok"),
        section("Due this week"),
        row("Wed 11 Nov", "₹4.1 lakh"),
        row("Thu 12 Nov", "₹7.8 lakh"),
        row("Fri 13 Nov", "₹2.6 lakh"),
        row("Together", "₹14.5 lakh", strong=True),
        notice("3 invoices wait for you. Their PODs are checked."),
        button("Create invoice"),
        finance_menu(0),
    ),
    screen(
        "expiry",
        "What expires soon",
        appbar("What expires soon", "400 trucks, 600 drivers", "avatar", "CO"),
        stat(
            ("Expired", "2"),
            ("This week", "3"),
            ("Within 30 days", "31"),
            ("Papers on file", "3,214"),
        ),
        chips("All", "Trucks", "Drivers"),
        item("Truck 2045", "Insurance · Delhi", badge="Expired", tone="warn"),
        item("Truck 3390", "Pollution certificate · Chennai", badge="Expired", tone="warn"),
        item("Truck 1187", "National permit · Pune", badge="Fri 13 Nov", tone="warn"),
        item("Driver Joseph", "Driving licence · Chennai", badge="Sat 14 Nov", tone="warn"),
        item("Truck 2874", "Fitness certificate · Mumbai", badge="Sun 15 Nov", tone="warn"),
        item("Truck 0968", "Pollution certificate · Kolkata", badge="Tue 17 Nov", tone="muted"),
        item("Driver Imran", "Driving licence · Pune", badge="Wed 18 Nov", tone="muted"),
        item("Truck 3371", "Insurance · Mumbai", badge="Thu 19 Nov", tone="muted"),
        item("Driver Selvam", "Medical check · Chennai", badge="Fri 20 Nov", tone="muted"),
        item("Truck 2231", "National permit · Ahmedabad", badge="Sat 21 Nov", tone="muted"),
        section("By paper"),
        row("Permits", "9"),
        row("Insurance", "7"),
        row("Pollution certificates", "6"),
        row("Fitness certificates", "5"),
        row("Licences, medical checks", "6"),
        notice("2 papers have expired. Tell Delhi and Chennai before the next trip.", "warn"),
        button("Add a new paper"),
        finance_menu(3),
    ),
    screen(
        "branches",
        "Branch performance",
        appbar("Branch performance", "This week, all branches", "avatar", "OH"),
        stat(
            ("Trips", "486"),
            ("On time", "86%"),
            ("Trucks in use", "78%"),
            ("Revenue per truck", "₹74,000"),
        ),
        chart("Trips a day", "69 on average", 0.81, 0.88, 0.85, 0.95, 1, 0.82, 0.48),
        section("Branches"),
        item("Pune", "148 trips · trucks 81% in use", badge="91% on time", tone="ok"),
        item("Mumbai", "126 trips · trucks 79% in use", badge="88% on time", tone="ok"),
        item("Delhi", "82 trips · trucks 74% in use", badge="79% on time", tone="warn"),
        item("Chennai", "58 trips · trucks 76% in use", badge="84% on time", tone="muted"),
        item("Ahmedabad", "44 trips · trucks 80% in use", badge="90% on time", tone="ok"),
        item("Kolkata", "28 trips · trucks 69% in use", badge="77% on time", tone="warn"),
        progress("On time, goal 92%", 0.86),
        section("Why 68 trips were late"),
        row("Waiting at loading", "31"),
        row("Traffic and weather", "17"),
        row("Breakdowns", "12"),
        row("Papers missing", "8"),
        button("Download report"),
        manager_menu(0),
    ),
]

# ---- the interview --------------------------------------------------------------------------------

ABOUT = 25

UNDERSTOOD = [
    understood(
        "what",
        "What it does",
        "Customers book and track loads; your teams run the trips, trucks and bills",
        "you",
    ),
    understood(
        "for",
        "Who it is for",
        "Customers, dispatchers, drivers, and fleet, finance and compliance teams",
        "you",
    ),
    understood("size", "How big you are", "400 trucks, 600 drivers, six cities", "you"),
    understood("where", "Where", "Pune, Mumbai, Delhi, Chennai, Kolkata and Ahmedabad", "you"),
    understood("name", "Name", "TruckSetu", "you"),
]
UNCLEAR = ["How a customer pays for a load", "Who may see which data", "What has to be ready first"]

LEFT_OUT = {
    "Q-027": "Asked in Hinglish how a delivery is finished; Q-028 asks the same.",
    "Q-037": "Asked what is free for customers; the answer stands in the Brief.",
    "Q-062": "Asked again what is free for customers, like Q-037.",
    "Q-040": "Asked again which services to connect, like Q-033.",
    "Q-063": "Asked a third time which services to connect, like Q-033.",
    "Q-064": "Asked again what can wait, like Q-030.",
    "Q-066": "Asked for the brand's look; Q-090 asks for the same brand files.",
    "Q-093": "Asked again where people use it, like Q-004.",
    "Q-094": "Asked again who uses it, like Q-006.",
    "Q-095": "Asked again for the languages, like Q-004.",
}

START = ("trips", 3)

BATCHES = [
    [
        group(
            "What TruckSetu does",
            ask(
                "job",
                "Q-002",
                question="In your own words, what does TruckSetu help people get done?",
                why="Your words, not ours, decide what the plan is measured against.",
                says=(
                    "Customers book and track loads, dispatchers assign our own and hired trucks, drivers record "
                    "every trip with proof of delivery, and the office keeps trucks and drivers legal, maintained "
                    "and billed."
                ),
                or_says=(
                    "A fleet owner gives trips to drivers and sees where every truck is",
                    "Shippers find a truck for their load and follow it on a map",
                ),
                shows=("trips", 6, 1),
            ),
            ask(
                "start",
                "Q-004",
                question="Where will TruckSetu start, and which languages do your teams need?",
                why="It decides who uses the first version, and in which languages.",
                says=(
                    "We start in Pune and Mumbai, then roll out to Delhi, Chennai, Kolkata and Ahmedabad. Our "
                    "teams and drivers use English, Hindi and Marathi."
                ),
                or_says=(
                    "In Pune only, in Marathi and Hindi",
                    "In all six cities at once, in English and Hindi",
                ),
                shows=("hindi", 8, 1),
            ),
            ask(
                "screens",
                "Q-006",
                question="Who needs their own screens in TruckSetu?",
                why="A driver on the road and a finance team at a desk need different things.",
                options={
                    "A": ("Drivers, on their phone", "See their trips and update them on the road"),
                    "B": ("Dispatchers", "Assign loads and follow the trips"),
                    "C": ("Managers", "Look after branches, trucks and teams"),
                    "D": ("Finance and compliance", "Handle invoices, payments and permits"),
                },
                own="Customers need a portal to book and track loads, and fleet maintenance needs its own screens",
                shows=("trips", 9, 4),
            ),
        ),
        group(
            "How a load moves",
            ask(
                "kind",
                "Q-003",
                question="Will TruckSetu run your own trips, match loads with other people's trucks, or both?",
                why="Matching loads with strangers needs offers, ratings and checks. Your own trips do not.",
                options={
                    "A": ("Our own fleet and trips", "Run our own trucks and drivers"),
                    "B": (
                        "Loads for other truck owners",
                        "Bring people with freight to truck owners",
                    ),
                    "C": ("Both", "Our own trips, and loads for others"),
                },
                decide="Our own fleet and trips",
                shows=("trip", 5, 4),
            ),
            ask(
                "done",
                "Q-028",
                question="After a load is assigned, what has to happen before a delivery counts as complete?",
                why="This shows who controls dispatch and proof of delivery.",
                options={
                    "A": (
                        "Office assigns, driver confirms",
                        "The dispatcher picks the truck, the driver proves the delivery",
                    ),
                    "B": (
                        "Customer assigns, driver updates",
                        "The customer picks a truck, the driver sends updates",
                    ),
                    "C": (
                        "Truck owner assigns, office checks",
                        "The owner sends a driver, the office checks the proof",
                    ),
                },
                decide="Office assigns, driver confirms",
                shows=("proof", 9, 8),
            ),
        ),
    ],
    [
        group(
            "Money, services and sign-in",
            ask(
                "pay",
                "Q-029",
                question="When a load is delivered, who pays whom, and for what?",
                why="It shapes the price a customer sees, the invoice and the driver's settlement.",
                says=(
                    "The customer pays per load, by distance, weight and truck type, plus waiting time and extra "
                    "stops. Large customers get a monthly contract. We pay hired trucks per trip and settle our "
                    "own drivers."
                ),
                or_says=(
                    "Customers pay a fixed price for each trip",
                    "Shippers pay a monthly fee, and we pay truck owners per trip",
                ),
            ),
            ask(
                "services",
                "Q-033",
                question="Which services should TruckSetu connect to?",
                why="Each connection saves typing, and each one needs a contract and some setup.",
                options={
                    "A": ("GPS in the trucks", "Shows where each truck is"),
                    "B": ("FASTag", "Brings in the tolls of a trip"),
                    "C": ("E-way bill portal", "Shows which bills are valid, and until when"),
                    "D": ("GST e-invoice portal", "Registers your invoices"),
                    "E": ("Online payment", "Takes UPI and cards"),
                    "F": ("SMS and WhatsApp", "Sends messages to drivers and customers"),
                    "G": ("Tally", "Takes the figures into your accounts"),
                },
                shows=("status", 5, 2),
            ),
            ask(
                "sign-in",
                "Q-035",
                question="How should people sign in, and who uses which way?",
                why="Drivers rarely use email, and an office team rarely wants phone codes.",
                options={
                    "A": ("Phone number and a code", "Nothing to remember"),
                    "B": ("Email and password", "Usual for an office team"),
                    "C": ("Only with an invitation", "An admin sets up each person"),
                },
            ),
            ask(
                "accounts",
                "Q-036",
                question="Does each person get an account, or does a customer's company share one?",
                why="It decides who can book in a company's name, and who can see its invoices.",
                options={
                    "A": ("One account for each person", "Everyone signs in for themselves"),
                    "B": ("One account for each company", "Colleagues share the same sign-in"),
                    "C": ("An admin creates the accounts", "Nobody can register alone"),
                },
                decide="One account for each person",
            ),
        ),
        group(
            "The first version",
            ask(
                "first",
                "Q-030",
                question="What must be ready at launch, and what can wait?",
                why="A smaller first version is ready sooner and easier to learn.",
                options={
                    "A": (
                        "Booking and tracking for customers",
                        "Book loads, follow trips, see the POD",
                    ),
                    "B": (
                        "Dispatch and driver trips",
                        "Assign trucks, update trips, close deliveries",
                    ),
                    "C": ("Invoices and payments", "Bill customers, collect money, settle drivers"),
                    "D": ("Fleet care and compliance", "Truck upkeep, permits and driver papers"),
                    "E": (
                        "Branch figures and approvals",
                        "All branches side by side, roles and limits",
                    ),
                },
                shows=("status", 8, 3),
            ),
            ask(
                "problem",
                "Q-031",
                question="What is hardest today, from booking a load to settling the trip?",
                why="The first version should take away what hurts most.",
                or_says=(
                    "Dispatchers arrange every trip by phone",
                    "Finance waits for the trip papers before it can bill",
                ),
            ),
            ask(
                "success",
                "Q-032",
                question="How will you notice that TruckSetu works well?",
                why="What you want to measure has to be recorded from the first day.",
                options={
                    "A": ("Trucks are assigned faster", "Less time between booking and truck"),
                    "B": ("More loads arrive on time", "A larger share is delivered as promised"),
                    "C": ("Less office work", "Less time on invoices, papers and settlements"),
                    "D": ("Fewer billing mistakes", "Fewer wrong invoices to sort out"),
                    "E": ("Trucks stand still less", "More trips with the same trucks"),
                },
                shows=("trips", 11, 9),
            ),
        ),
    ],
    [
        group(
            "Goal, data and today's tools",
            ask(
                "goal",
                "Q-038",
                question="Which result matters most, and what change would count as success?",
                why="A number makes it possible to say later whether it worked.",
                says=(
                    "On-time delivery: from about 82% to 92% in six months. And the time a dispatcher spends "
                    "assigning a load: from 25 minutes to under 10."
                ),
                or_says=(
                    "A truck for every load within 30 minutes instead of 2 hours",
                    "Nine out of ten loads on time",
                ),
                shows=("status", 9, 6),
            ),
            ask(
                "sensitive",
                "Q-039",
                question="Which sensitive information will TruckSetu keep?",
                why="Each kind needs its own rules about who may see it and for how long it is kept.",
                options={
                    "A": ("IDs and driving licences", "Papers that show who a driver is"),
                    "B": ("Money details", "Invoices, payments, advances and settlements"),
                    "C": ("Vehicle papers", "Registration, insurance, permits and fitness"),
                    "D": ("Customer details", "Company names and GST numbers"),
                    "E": ("Trips and locations", "Routes, status and where a truck is"),
                },
                shows=("trip", 11, 9),
            ),
            ask(
                "today",
                "Q-041",
                question="What do your teams use today for bookings, trips, trucks and accounts?",
                why="We plan what has to be taken over, and what can stay as it is.",
                or_says=(
                    "Paper files and phone calls",
                    "One old transport program and many spreadsheets",
                ),
                shows=("trip", 13, 10),
            ),
        ),
    ],
    [
        group(
            "Words, brand and access",
            ask(
                "words",
                "Q-065",
                question="Which words should the screens use, and which should they avoid?",
                why="People learn an app faster when it speaks the way they do.",
                says=(
                    'Use "booking" for a customer order, "trip" for one run of a truck, "POD" for the signed '
                    'delivery photo, and "LR", "e-way bill" and "challan" for the papers. Avoid the word "parcel"; '
                    "we move full loads."
                ),
                or_says=(
                    'Simple Hindi, and "gaadi" instead of truck',
                    'Say "load", never "job" or "task"',
                ),
                shows=("trip", 16, 11),
            ),
            ask(
                "brand",
                "Q-090",
                question="Do you have a logo, colours or brand files for the app and the portals?",
                why="They decide how the screens look from the first day.",
                says=(
                    "Our colours are deep blue and orange; the logo is a truck-and-bridge mark. There is no full "
                    "brand guide yet."
                ),
                or_says=("Not yet, please suggest something", "I will send the logo later"),
                shows=("costs", 5, 1),
            ),
            ask(
                "access",
                "Q-089",
                question="Who may see or change driver IDs, vehicle papers, money details and trip locations?",
                why="Access rules are hard to add later, so they are planned first.",
                says=(
                    "Drivers: only their own trips and papers. Dispatchers and branch managers: their branch. Driver "
                    "IDs: only compliance and the group admin. Finance: invoices, no driver papers. Customers: only "
                    "their own bookings."
                ),
                or_says=(
                    "Only compliance changes licences; drivers upload their own",
                    "The office sees everything, drivers only their own trips",
                ),
                shows=("costs", 12, 1),
            ),
        ),
    ],
    [
        group(
            "People, and what comes first",
            ask(
                "people",
                "Q-092",
                question="What should we keep in mind about the people who use it?",
                why="It decides how big, how simple and how patient the screens are.",
                options={
                    "A": ("Some are new to apps", "They need very simple screens"),
                    "B": ("Some know apps well", "They want to be quick"),
                    "C": ("Some need large text", "It must be easy to read"),
                    "D": ("Several languages", "They switch between English, Hindi and Marathi"),
                },
                shows=("waiting", 11, 1),
            ),
            ask(
                "most",
                "Q-096",
                question="What matters most in the first version? Put the most important on top.",
                why="When two good choices compete, the plan favours what you put first.",
                options={
                    "A": ("Customers book and track loads", "They see where their load is"),
                    "B": ("Loads get a truck faster", "Less time for the dispatcher"),
                    "C": ("Drivers send updates and proof", "Every step, and photos of the POD"),
                    "D": ("Invoices and payments", "Customers are billed and pay online"),
                    "E": ("Less office work", "Fewer papers typed twice"),
                    "F": ("Customers see only their bookings", "Never those of another company"),
                    "G": ("Drivers see only their trips", "Never those of another driver"),
                    "H": ("Data stays in India", "Nothing is kept abroad"),
                },
                decide="Customers book and track loads",
                shows=("status", 9, 2),
            ),
        ),
    ],
]

SO_FAR = [
    so_far("name", "Name", "TruckSetu", "you", "idea"),
    so_far(
        "what",
        "People can",
        ["Book and track loads", "Run trips", "Send and pay bills"],
        "you",
        "idea",
    ),
    so_far("where", "Where it starts", "Pune and Mumbai, then four more cities", "you", "start"),
    so_far("words", "Languages", "English, Hindi and Marathi", "you", "start"),
    so_far(
        "apps",
        "Screens for",
        ["Drivers", "Dispatchers", "Managers", "Finance and compliance", "Customers"],
        "you",
        "screens",
    ),
    so_far("earn", "It earns", "Per load, or by monthly contract", "you", "pay"),
    so_far(
        "first", "First version", "Booking, tracking, dispatch, trips, invoices", "you", "first"
    ),
    so_far("goal", "Success", "On time: from 82% to 92% in six months", "you", "goal"),
    so_far("access", "Who sees what", "Only your own trips, branch or bookings", "you", "access"),
]

# ---- the Brief ------------------------------------------------------------------------------------

BRIEF = {
    "oneLine": (
        "Customers book and track freight loads, dispatchers give each load a truck and a driver, drivers record "
        "every trip, and the office keeps trucks, papers and money in order."
    ),
    # eighteen in the run; several were second names of the same people
    "roles": 11,
    "sections": [
        part(
            "idea",
            "The idea",
            line(
                "In one line",
                "Customers book and track loads; your teams run the trips, trucks and bills",
                "you",
                repeats="what",
            ),
            line("Name", "TruckSetu", "you", repeats="name"),
            line(
                "Your company",
                "400 trucks, 600 drivers and branches in six cities",
                "you",
                quote="a freight and fleet company in Pune with 400 trucks and 600 drivers",
                repeats="size",
            ),
            line(
                "Where it starts",
                "Pune and Mumbai first, then Delhi, Chennai, Kolkata and Ahmedabad",
                "you",
                quote="We start in Pune and Mumbai, then roll out to Delhi, Chennai, Kolkata and Ahmedabad",
                card="start",
            ),
            line(
                "What hurts today",
                "Bookings by phone and WhatsApp, customers who keep calling, trucks matched by hand, late papers",
                "you",
                quote="dispatchers lose time matching trucks",
                card="problem",
            ),
            line(
                "Your goal",
                "On time from about 82% to 92% in six months, and a truck assigned in under 10 minutes",
                "you",
                quote="from about 82% to 92% in six months",
                card="goal",
            ),
            line(
                "How you notice it",
                [
                    "Trucks are assigned faster",
                    "More loads arrive on time",
                    "Less office work",
                    "Trucks stand still less",
                ],
                "you",
                card="success",
            ),
            line("At launch", "A small pilot with a few dozen people", "typical"),
        ),
        part(
            "money",
            "How the money flows",
            line(
                "Customers pay",
                "Per load, by distance, weight and truck type",
                "you",
                quote="The charge depends on distance, weight and truck type",
                card="pay",
            ),
            line(
                "Extra charges",
                "Waiting time and extra stops, as agreed in the customer's rate card",
                "you",
                quote="a rate card per customer and surcharges for waiting time and extra stops",
            ),
            line(
                "Large customers",
                "One monthly contract instead of a price per load",
                "you",
                quote="Large customers get a monthly contract",
            ),
            line(
                "Hired trucks",
                "You pay their owners per trip",
                "you",
                quote="TruckSetu pays hired trucks per trip",
            ),
            line(
                "The app itself",
                "Costs customers nothing extra; it is part of the freight charge",
                "you",
                quote="nothing is billed separately for the app",
            ),
        ),
        part(
            "people",
            "Who uses it",
            line(
                "Screens for",
                [
                    "Drivers",
                    "Dispatchers",
                    "Managers",
                    "Finance and compliance",
                    "Fleet maintenance",
                    "Customers",
                ],
                "you",
                card="screens",
            ),
            line(
                "Customers",
                "Book loads, ask for a quote, follow trips, pay invoices and report damage",
                "file",
            ),
            line(
                "Customer admin",
                "Adds and removes the people of their own company",
                "you",
                quote="A customer admin can add and remove the users of their own company",
                card="accounts",
            ),
            line(
                "Dispatchers", "Give every booking a truck and a driver, and handle delays", "file"
            ),
            line("Drivers", "Accept trips, send updates, papers and costs from the road", "file"),
            line(
                "Fleet team and workshop",
                "Look after trucks, services, spare parts and tyres",
                "file",
            ),
            line("Finance", "Invoices, payments, driver advances and settlements", "file"),
            line("Compliance", "Licences, permits, insurance and e-way bills", "file"),
            line(
                "Managers",
                "Branch managers see their branch, the head office sees all of them",
                "file",
            ),
        ),
        part(
            "does",
            "What it does",
            line(
                "Matters most",
                "Booking and tracking, then faster dispatch, trip updates with proof, and invoices",
                "you",
                card="most",
            ),
            line(
                "At the start",
                "Booking, tracking, dispatch, driver trips, invoices and payments",
                "you",
                card="first",
                tag="First version",
            ),
            line(
                "Booking a load",
                "Pick-up, drop, material, weight and date, or a request for a quote",
                "file",
                tag="First version",
            ),
            line(
                "Tracking",
                "The truck on a live map, each step of the trip, and the proof of delivery",
                "file",
                tag="First version",
            ),
            line(
                "Dispatch",
                "Your own 400 trucks, and hired trucks from independent owners in peak season",
                "you",
                quote="hired trucks from independent owners in peak season",
                card="kind",
                tag="First version",
            ),
            line(
                "Trips",
                "Reached, loaded, on the way, delivered, with photos of the LR, the e-way bill and the POD",
                "file",
                tag="First version",
            ),
            line(
                "Driver costs",
                "Fuel, tolls and advances, and what the driver still gets",
                "file",
                tag="First version",
            ),
            line(
                "Invoices and payments",
                "Customers download invoices and pay online; finance keeps the overview",
                "file",
                tag="First version",
            ),
            line(
                "Claims",
                "Customers report damage or delay and follow the answer",
                "file",
                tag="First version",
            ),
            line(
                "Fleet care",
                "A record of every truck, planned services, workshop jobs, parts and tyres",
                "file",
                quote="can follow in the second version",
                tag="Later",
            ),
            line(
                "Compliance",
                "Reminders before a licence, permit or insurance ends",
                "file",
                tag="Later",
            ),
            line(
                "Branches",
                "Figures of all branches side by side, roles and approval limits",
                "file",
                tag="Later",
            ),
        ),
        part(
            "rules",
            "Your rules",
            line(
                "When a trip is closed",
                "After the driver sends the photo of the POD and the dispatcher confirms it",
                "you",
                quote="the dispatcher confirms it before the trip is closed",
                card="done",
            ),
            line(
                "Who sees what",
                [
                    "Drivers: only their own trips and papers",
                    "Dispatchers and branch managers: their branch",
                    "Finance: invoices and payments, no driver papers",
                    "Customers: only their own bookings and invoices",
                ],
                "you",
                card="access",
            ),
            line(
                "Driver IDs and licences",
                "Only for compliance and the group administrator",
                "you",
                quote="Only compliance and the group administrator can view driver IDs and licences",
            ),
            line(
                "Every change is noted",
                "Who changed a rate or an assigned trip, and when",
                "file",
                quote="audit trail of who changed what",
            ),
            line("Papers", "Kept for 8 years", "file", quote="documents are kept for 8 years"),
            line("Where data is kept", "Only in India", "file", quote="data stays in India"),
        ),
        part(
            "access",
            "Signing in",
            line(
                "Customers and drivers",
                "With a phone number and a code",
                "you",
                quote="Customers and drivers use phone codes",
                card="sign-in",
            ),
            line(
                "Staff",
                "With their work email, through the company's own sign-in",
                "you",
                quote="staff sign in through the company single sign-on with email",
            ),
            line(
                "Sensitive data",
                "IDs and licences, money details, vehicle papers, customer details, trips and locations",
                "you",
                card="sensitive",
            ),
        ),
        part(
            "services",
            "Connected services",
            line(
                "Services",
                [
                    "GPS in the trucks",
                    "FASTag tolls",
                    "E-way bill portal",
                    "GST e-invoice portal",
                    "Payment by UPI and card",
                    "SMS and WhatsApp",
                    "Tally",
                ],
                "you",
                card="services",
            ),
            line(
                "Used today",
                "Spreadsheets, Tally, a basic GPS portal, and driver papers in folders and WhatsApp",
                "you",
                quote="Driver documents are kept in folders and WhatsApp",
                card="today",
            ),
        ),
        part(
            "look",
            "Look and words",
            line(
                "Colours and logo",
                "Deep blue and orange; the logo shows a truck and a bridge",
                "you",
                card="brand",
            ),
            line(
                "Words to use",
                ["Booking", "Trip", "POD", "LR", "E-way bill", "Challan"],
                "you",
                note='Never "parcel": you move full loads.',
                quote="we move full loads",
                card="words",
            ),
            line(
                "Languages",
                "English, Hindi and Marathi",
                "you",
                quote="Our teams and drivers use English, Hindi and Marathi",
            ),
            line(
                "The people",
                "Some are new to apps; many drivers have mid-range phones and a weak network",
                "you",
                quote="Many drivers use mid-range Android phones with weak network on the road",
                card="people",
            ),
            line("Tone", "Calm and simple", "typical"),
        ),
    ],
    "assumptions": [
        assume(
            "On-time delivery is the main measure, time saved comes second",
            "Two of your answers did not quite fit together, so we followed your own words.",
            effect="With time saved first, the dispatch screens would come before the driver's.",
            important=True,
            source="ASM-017",
        ),
        assume(
            "Each person has an account, and a customer's people belong to one company",
            "You want customer admins to add colleagues, so a company needs more than one person.",
            effect="With one shared sign-in, nobody could tell who booked a load.",
            important=True,
            source="ASM-018",
        ),
        assume(
            "Every screen comes in English, Hindi and Marathi from the first day",
            "Your answers named two languages in one place and three in another.",
            effect="Two languages are quicker, but your Marathi drivers would have to wait.",
            important=True,
            source="ASM-019",
        ),
        assume(
            "A new customer can register at once, without waiting for your approval",
            "You did not say who may join, and this is the usual way.",
            effect="With an approval, your team checks the GST number before the first booking.",
            important=True,
            source="ASM-010",
        ),
        assume(
            "A person with the right role approves a refund before the money goes back",
            "A second look prevents wrong refunds.",
            effect="Without it, refunds are faster, and mistakes are too.",
            important=True,
            source="ASM-012",
        ),
        assume(
            "People agree before we keep their ID papers or money details",
            "The law asks for it, and drivers should know what is kept.",
            effect="Without this step, the app may be refused by the app stores.",
            important=True,
            source="ASM-016",
        ),
        assume(
            "The app feels calm and simple",
            "You did not mention a tone, and this suits people who work on the road.",
            effect="Another tone changes the words, the colours and the spacing.",
            important=True,
            source="ASM-005",
        ),
        assume(
            "A booking with missing details is held back before dispatch",
            "Asking the customer early saves a wasted truck.",
            source="ASM-011",
        ),
        assume(
            "Services are tried with sample data first, then connected for real",
            "Contracts with GPS, toll and payment companies take time.",
            source="ASM-008",
        ),
        assume(
            "You start with a pilot of a few dozen people",
            "You did not give a number, and it is a usual start before all six cities.",
            source="ASM-004",
        ),
        assume(
            "Most people use a phone",
            "Drivers do; the office teams get pages for a computer as well.",
            source="ASM-007",
        ),
        assume(
            "The app remembers the language a person has chosen",
            "Nobody wants to choose it again every morning.",
            source="ASM-013",
        ),
    ],
    "left_out": {
        "ASM-001": "The run wrote the app's own name as an app the person likes.",
        "ASM-002": "The kind of app: the person said it, nothing is assumed.",
        "ASM-006": "How full the screens are: too small to ask about.",
        "ASM-009": "One account per person: settled together with ASM-018.",
        "ASM-014": "A note for developers about how a feature is tested.",
        "ASM-015": "Consent for money details: shown together with ASM-016.",
    },
    # the run had two open questions, on FASTag and on the size of the pilot, with no text a person could answer
    "open": [],
    "lookup": [
        "What similar freight apps in India offer",
        "How customers book a load, follow it and report damage",
        "How dispatchers match loads, trucks and drivers",
        "How a photo of the POD is checked before a trip is closed",
        "Which papers a truck and a driver need, and when they end",
        "The rules for e-way bills and GST invoices",
        "How rate cards, waiting time and fuel surcharges work",
        "How GPS, FASTag, payment and message services are connected",
        "How hired trucks are found and paid in peak season",
        "The rules for customer and driver data",
    ],
}

# What each screen is called and what it is for: the same words in the Brief and in the plan. In the live interview
# 68 of the 132 screens stayed templates like "Truck register: status"; what they stand for comes from the copy of
# the Brief in which they were written out from the person's own facts. The wording is ours.
WHAT = {
    # account
    "sign-in": ("Sign in", "With a phone code, or with your work email"),
    "code": ("Enter your code", "Type the code from the message to get in"),
    "staff-sign-in": ("Staff sign-in", "Use the account you already have at work"),
    "confirm-you": ("Confirm it is you", "A code on your phone shows that it is really you"),
    "profile": ("Profile", "Your name, number and branch, and the way to settings"),
    "forgot": ("Forgot password", "Ask for a link to set a new password"),
    "new-password": ("New password", "Choose a new password and sign in again"),
    "settings": ("Settings", "Language, messages and your account in one place"),
    "messages": ("Message settings", "Choose which messages you get, and where"),
    "help": ("Help and support", "Common questions, and how to reach your branch"),
    "delete": ("Delete account", "See what is removed, then confirm"),
    "consent": ("Your data and your yes", "What we keep about you, and your agreement"),
    "permission": ("Permission explained", "Why the app needs your location or camera"),
    # customer bookings
    "bookings": ("Bookings", "All loads of your company, now and before"),
    "booking": ("Booking details", "One load: route, goods, truck, price and status"),
    "book": ("New booking", "Say what goes where and when, and see the price"),
    "booked": ("Booking submitted", "Your booking number, and what happens next"),
    "register": ("Register company", "Company name, GST number and address"),
    "company-users": ("Company users", "Colleagues who may book, track and pay"),
    "add-user": ("Add company user", "Invite a colleague and choose what they may do"),
    "quote": ("Request a quote", "Ask for a price before you book"),
    "claims": ("Claims", "Damage or delay you reported, and the answers"),
    "claim": ("Raise a claim", "Report damage or delay, with photos"),
    # trip tracking
    "tracked": ("Tracked bookings", "Your loads that are on the road right now"),
    "track": ("Trip map", "Where the truck is, and when it arrives"),
    "progress": ("Trip progress", "Every step of the trip, with its time"),
    "delivery-proof": ("Delivery proof", "The signed POD, its photos and the time"),
    # invoices for customers
    "my-invoices": ("My invoices", "What your company owes, and what it has paid"),
    "my-invoice": ("Invoice", "The trip, the charges and the tax of one invoice"),
    "pay": ("Pay invoice", "Pay by UPI or card, and get a receipt"),
    "paid": ("Payment result", "Whether the payment went through, and what is next"),
    # dispatch
    "board": ("Dispatch board", "The day's bookings and trips on one page"),
    "open-bookings": ("Open bookings", "Loads that still need a truck and a driver"),
    "to-assign": ("Booking to assign", "Check one load, then give it a truck or split it"),
    "assign": ("Assign truck and driver", "Pick a free truck and a driver for the load"),
    "availability": ("Branch availability", "Which trucks and drivers are free, and from when"),
    "delays": ("Delays and breakdowns", "Open problems on the road, by branch"),
    "reassign": ("Reassign trip", "Hand a trip to another truck or driver"),
    "assignment": ("Assignment details", "Who assigned what and when, for which booking"),
    "branch-trips": ("Branch trips", "Every trip of your branch, by date and status"),
    "awaiting": ("Awaiting acceptance", "Trips a driver has not said yes to"),
    "split": ("Split a load", "Share one heavy load between two or more trips"),
    "merge": ("Merge loads", "Put bookings that fit together on one truck"),
    "find-truck": ("Find a hired truck", "Search partners' trucks when your own are all out"),
    "find-driver": ("Find a driver", "Search by name or branch, and see who is free"),
    "check-proof": ("Check a delivery proof", "Look at the photos, then confirm or send them back"),
    "proofs": ("Proofs to check", "Delivered trips whose POD nobody has checked yet"),
    "problem": ("Handle a trip problem", "Note what happened, and set a new arrival time"),
    "driver-chat": ("Driver messages", "Write to the driver of one trip, or call"),
    "live-map": ("Live fleet map", "Where every truck on the road was last seen"),
    # driver trips
    "trips": ("My trips", "Your next trip, and the ones you have done"),
    "trip": ("Trip details", "Pick-up, drop, load, truck and papers of one trip"),
    "status": ("Trip status", "Say when you reached, loaded, left or delivered"),
    "documents": ("Trip documents", "LR, e-way bill and POD: what is sent, what is missing"),
    "document": ("Add a document", "Take a photo of the LR, the e-way bill or the POD"),
    "current": ("Current trip", "The trip you are on, and the one next step"),
    "offer": ("Accept a trip", "Where to, with what and by when, before you say yes"),
    "accepted": ("Trip accepted", "Your yes has arrived; next comes the pick-up"),
    "to-pickup": ("Drive to the pick-up", "The route, and a button for when you are there"),
    "to-drop": ("Drive to the drop", "The route to the customer with the load on board"),
    "alerts": ("Trip alerts", "New trips, changes, and papers that came back"),
    "proof": ("Proof of delivery", "Photos of the signed POD, and who received it"),
    "proof-status": ("Proof status", "Whether the office has checked your POD"),
    "show-bill": ("E-way bill", "The bill in large letters, to show at a checkpoint"),
    "paper-photo": ("Photo of a paper", "Look at a photo closely, and take it again"),
    "waiting": ("Waiting to send", "Updates kept on the phone until there is a network"),
    "timeline": ("Trip timeline", "Everything you recorded on a trip, step by step"),
    "past-trips": ("Trip history", "Find one of your earlier trips"),
    "past-trip": ("Completed trip", "One earlier trip, with its updates and its POD"),
    "office-chat": ("Dispatcher chat", "Read and answer what your dispatcher writes"),
    "driver-form": ("Add a driver", "Own or hired, branch, licence and language"),
    # driver costs
    "costs": ("Trip costs", "Your advance, what you spent and what is left"),
    "expense": ("Record expense", "Fuel, toll or repair, with a photo of the receipt"),
    "advance": ("Request advance", "Ask for money before or during a trip"),
    "incident": ("Report incident", "Tell the office about a breakdown or an accident"),
    # fleet
    "register-list": ("Truck register", "Find a truck by its number, own or hired"),
    "truck": ("Truck details", "Papers, services and downtime of one truck"),
    "edit-truck": ("Edit truck", "Correct the number, the type or the owner"),
    "vehicle-papers": ("Vehicle documents", "RC, insurance, fitness, permit and PUC"),
    "vehicle-paper": ("Document record", "One paper of a truck, and its end date"),
    "reminders": ("Expiry reminders", "Truck papers that end soon or have ended"),
    "renewals": ("Permit renewals", "Due, applied for or renewed, paper by paper"),
    "hired-trucks": ("Hired trucks", "Trucks of other owners, and whether their papers hold"),
    "fleet-overview": ("Fleet overview", "Trucks off the road, due services, parts and tyres"),
    "schedule": ("Maintenance schedule", "Services and workshop jobs in a calendar"),
    "job": ("Workshop job", "What is done on a truck, by whom, with which parts"),
    "plan-service": ("Plan maintenance", "Book a service and open a job card"),
    "usage": ("Fleet usage report", "Downtime, costs, spare parts and tyres by truck"),
    "off-road": ("Trucks off the road", "Which ones, why, and when they are back"),
    "breakdown": ("Breakdown job card", "Open a job for a truck that stopped on the road"),
    "parts-history": ("Spare parts history", "Which part went into which truck, and when"),
    "tyres": ("Tyre life", "When each tyre was changed, and after how many km"),
    "services-due": ("Services due", "Trucks whose service is late or coming up"),
    "workshop-board": ("Workshop board", "All jobs: planned, in work, waiting or done"),
    "mechanic": ("Assign a mechanic", "Give a job to someone, and say when it must be done"),
    "fuel": ("Fuel by truck", "Compare what each truck needs, and spot odd fills"),
    # workshop
    "my-jobs": ("My job cards", "The jobs given to you, with the truck and the day"),
    "parts-used": ("Parts used", "What you fitted, how many, and what it cost"),
    "tyre-change": ("Record tyre change", "Which wheel, which tyre, and the distance driven"),
    "close-job": ("Close job card", "Check the work, and send the truck back on the road"),
    # finance
    "money": ("Finance overview", "Trips to bill, invoices to chase, drivers to pay"),
    "invoices": ("Invoice register", "All invoices: ready to send, unpaid, late and paid"),
    "create-invoice": ("Create invoice", "Charges from the rate card, waiting time and stops"),
    "monthly": ("Monthly billing", "One invoice for all trips of a contract customer"),
    "rate-cards": ("Rate cards", "The agreed prices of each customer"),
    "edit-rate": ("Edit rate card", "Prices by distance, weight and truck type"),
    "tally": ("Export to Tally", "Send invoices and payments, and none of them twice"),
    "hired-payments": ("Hired truck payments", "What the owners of hired trucks still get"),
    "matching": ("Match payments", "Money that came in, and the invoice it pays"),
    "advances": ("Advance requests", "Drivers who ask for money, to approve or refuse"),
    "settle": ("Driver settlement", "Advances, costs and pay of one driver"),
    "receivables": ("Money still to come", "Unpaid invoices, sorted by how late they are"),
    # compliance
    "compliance": ("Compliance overview", "How many papers have ended, and which come first"),
    "papers": ("Compliance records", "Licences, permits, insurance and other papers"),
    "paper": ("Record details", "One paper: its dates, its photo and who checked it"),
    "add-paper": ("Add or renew a record", "The number, the new dates and a photo"),
    "expiry": ("What expires soon", "Papers that end soon or have ended, by date"),
    "licences": ("Licences, medical checks", "Drivers whose licence or medical check runs out"),
    "driver-file": ("Driver file", "ID, licence and medical check of one driver"),
    "truck-check": ("Truck papers check", "Whether every paper of a truck is valid today"),
    "bills": ("E-way bills", "Bills of all running trips, and when they end"),
    "compliance-alerts": ("Compliance alerts", "A message when a paper is about to end"),
    "archive": ("Document archive", "Trip and truck papers of the last 8 years"),
    "correct-paper": ("Correct a record", "Change a wrong number or date, or replace the photo"),
    "e-invoices": ("GST e-invoice check", "Invoices the GST portal has refused, and why"),
    # branches
    "branches": ("Branch performance", "Trips, on-time share, trucks in use, revenue"),
    "compare": ("Branch comparison", "The same figures of all branches, side by side"),
    "branch": ("One branch in detail", "How a single branch did, week by week"),
    "filters": ("Period and branches", "Choose the weeks and the branches you look at"),
    # organisation
    "organisation": ("Organisation overview", "Branches, people, services and language"),
    "branch-list": ("Branches", "All six branches, with address and manager"),
    "branch-setup": ("Branch details", "Change the address, the people or the status"),
    "staff": ("Staff and roles", "Who has which role in which branch"),
    "staff-access": ("Staff access", "Role, branch and approval limits of one person"),
    "history": ("Audit history", "Who changed what and when, also rates and trips"),
    "connections": ("Connected services", "GPS, FASTag, e-way bills, payments and Tally"),
    "connection": ("Service settings", "Switch a service on, and check that it works"),
    "language": ("Language settings", "Use the app in English, Hindi or Marathi"),
    "people": ("People", "Everyone in your branch, with role and contact"),
    "person": ("Person details", "What one person may see and approve"),
    "invite": ("Invite or edit a person", "Add a person, or change role, branch and limits"),
}

# The Brief's screens by area, with the run's own numbers.
BRIEF_AREAS = {
    "account": {1: "sign-in", 2: "code", 3: "staff-sign-in", 79: "confirm-you", 80: "profile"},
    "bookings": {
        4: "bookings",
        5: "booking",
        6: "book",
        7: "booked",
        8: "register",
        9: "company-users",
        10: "add-user",
        11: "quote",
        12: "claims",
        13: "claim",
    },
    "tracking": {14: "tracked", 15: "track", 16: "progress", 17: "delivery-proof"},
    "dispatch": {
        18: "board",
        19: "open-bookings",
        20: "to-assign",
        21: "assign",
        86: "find-driver",
        85: "find-truck",
        82: "awaiting",
        81: "branch-trips",
        91: "live-map",
        22: "availability",
        83: "split",
        84: "merge",
        25: "assignment",
        24: "reassign",
        23: "delays",
        89: "problem",
        90: "driver-chat",
        88: "proofs",
        87: "check-proof",
    },
    "trips": {
        26: "trips",
        27: "trip",
        28: "status",
        98: "proof",
        102: "waiting",
        93: "offer",
        94: "accepted",
        92: "current",
        95: "to-pickup",
        96: "to-drop",
        29: "documents",
        30: "document",
        101: "paper-photo",
        100: "show-bill",
        99: "proof-status",
        97: "alerts",
        106: "office-chat",
        103: "timeline",
        104: "past-trips",
        105: "past-trip",
    },
    "costs": {31: "costs", 32: "expense", 33: "advance", 34: "incident"},
    "finance": {
        45: "money",
        46: "invoices",
        47: "create-invoice",
        48: "monthly",
        53: "rate-cards",
        55: "edit-rate",
        57: "matching",
        60: "receivables",
        58: "advances",
        59: "settle",
        56: "hired-payments",
        54: "tally",
        49: "my-invoices",
        50: "my-invoice",
        51: "pay",
        52: "paid",
    },
    "fleet": {
        35: "fleet-overview",
        36: "register-list",
        37: "truck",
        38: "edit-truck",
        39: "vehicle-papers",
        40: "vehicle-paper",
        109: "reminders",
        110: "renewals",
        111: "hired-trucks",
        107: "off-road",
        118: "services-due",
        41: "schedule",
        43: "plan-service",
        120: "workshop-board",
        112: "breakdown",
        121: "mechanic",
        42: "job",
        113: "my-jobs",
        114: "parts-used",
        117: "tyre-change",
        119: "close-job",
        115: "parts-history",
        116: "tyres",
        108: "fuel",
        44: "usage",
    },
    "compliance": {
        122: "compliance",
        65: "expiry",
        61: "papers",
        62: "paper",
        63: "add-paper",
        64: "correct-paper",
        123: "licences",
        124: "driver-file",
        125: "truck-check",
        126: "bills",
        128: "e-invoices",
        127: "compliance-alerts",
        129: "archive",
    },
    "branches": {66: "branches", 67: "compare", 68: "branch", 69: "filters"},
    "organisation": {
        70: "organisation",
        71: "branch-list",
        72: "branch-setup",
        73: "staff",
        74: "staff-access",
        130: "people",
        131: "person",
        132: "invite",
        75: "history",
        76: "connections",
        77: "connection",
        78: "language",
    },
}

# Screens we have drawn; everything else is sketched by the site from its pattern.
DRAWN = {
    "trips": "trips",
    "trip": "trip",
    "status": "status",
    "waiting": "waiting",
    "proof": "proof",
    "costs": "costs",
    "language": "hindi",
    "open-bookings": "open-bookings",
    "assign": "assign",
    "book": "book",
    "track": "track",
    "invoices": "invoices",
    "expiry": "expiry",
    "branches": "branches",
}

BRIEF_SCREENS = [
    brief_page(f"SCR-{number:03}", id, area_id, *WHAT[id], preview=DRAWN.get(id))
    for area_id, pages in BRIEF_AREAS.items()
    for number, id in pages.items()
]

# ---- research -------------------------------------------------------------------------------------

# The run looked into 54 topics. Shown here: the ones an owner cares about, some of them joined. Not shown: what
# each record holds, maps, file storage, accounting, sign-in services, push messages, Bluetooth and health data
# (only a developer needs them, or they have nothing to do with trucks).
TOPICS = [
    topic("T-01", "Similar freight apps in India", "Features"),
    topic("T-13", "Booking and following a load", "Features"),
    topic("T-23", "Giving a load a truck and a driver", "Features", "T-37", "T-39"),
    topic("T-19", "What must be known before dispatch", "Rules"),
    topic("T-02", "Trip updates and proof of delivery", "Features", "T-29"),
    topic("T-03", "Papers of trucks and drivers", "Rules", "T-48"),
    topic("T-06", "E-way bills and other portals", "Services"),
    topic("T-08", "GST e-invoices", "Rules"),
    topic("T-10", "Records a transporter must keep", "Rules"),
    topic("T-11", "Rates and extra charges", "Payments"),
    topic("T-30", "Invoices and driver settlements", "Payments"),
    topic("T-04", "Services that show where a truck is", "Services"),
    topic("T-35", "FASTag tolls", "Services"),
    topic("T-28", "Claims for damage or delay", "Features"),
    topic("T-31", "Looking after the fleet", "Features", "T-45"),
    topic("T-46", "Working without a network", "Features"),
    topic("T-09", "Customer and driver data", "Rules"),
    topic("T-33", "What app stores say about location", "Rules"),
    topic("T-49", "Screens for sign-in, papers, bookings", "Screens", "T-50", "T-51"),
    topic("T-47", "How permit numbers look", "Rules"),
]

FACTS = [
    fact(
        "RI-003",
        "BlackBuck: shippers post loads, truck owners look for them",
        "The company earns with a subscription. Shippers write down what has to move, and truck operators look for a "
        "load that suits them.",
    ),
    fact(
        "RI-019",
        "Vahak: truck owners bid for a load",
        "A shipper puts up a load, chooses one of the offers and pays a part to book it. Tracking and cargo insurance "
        "come with bookings made in the app.",
    ),
    fact(
        "RI-096",
        "Tracking replaces the calls to the driver",
        "Without it, the office has to phone the driver to learn where the truck is. With it, the position can be looked up "
        "at any time.",
    ),
    fact(
        "RI-092",
        "A load counts as sent once the carrier says yes",
        "In one freight system the status changes on its own, as soon as the carrier accepts with a button.",
    ),
    fact(
        "RI-101",
        "The dispatcher takes a suggested driver, or any other",
        "One dispatch system offers fitting drivers first and still lets the dispatcher choose from the whole list.",
    ),
    fact(
        "RI-042",
        "Drivers have 30 minutes to answer",
        "At Uber Freight a driver has half an hour to accept or refuse a load from the dispatcher. If the "
        "driver does not answer, it is booked automatically.",
        under="T-23",
    ),
    fact(
        "RI-040",
        "Some dispatchers work without seeing prices",
        "One system has a role that does everything a dispatcher does, while prices and commissions stay hidden.",
        under="T-23",
    ),
    fact(
        "RI-205",
        "A load needs all its details before a driver gets it",
        "The places, the goods, the times, the reference numbers and the rules for the proof should be known before "
        "anyone is sent.",
    ),
    fact(
        "RI-225",
        "An e-way bill lasts one day for every 200 km",
        "Ordinary goods get a day for a distance of up to 200 km, and one more day for each further 200 km or a part "
        "of it.",
        under="T-06",
    ),
    fact(
        "RI-100",
        "The signed proof starts the invoice",
        "The driver collects the signature on the phone, the proof is stored with the load, and once it is confirmed "
        "the bill can go out.",
    ),
    fact(
        "RI-178",
        "No invoice while a paper is missing",
        "One system keeps a load out of billing until the problem with its papers is solved, or until someone "
        "overrules it.",
        under="T-02",
    ),
    fact(
        "RI-207",
        "Reminders 30, 7 and 1 day before a paper ends",
        "A service for Indian transporters warns its users a month, a week and a day before a document runs out.",
    ),
    fact(
        "RI-266",
        "A trip is stopped when a check before it fails",
        "If something is wrong with the papers before departure, the same service blocks the trip or marks it for "
        "someone to look at.",
    ),
    fact(
        "RI-299",
        "Goods worth more than ₹50,000 need an e-way bill",
        "Above this value the electronic bill has to exist before the goods are moved by road.",
    ),
    fact(
        "RI-298",
        "E-invoices are a duty above ₹5 crore of turnover",
        "A business of that size has to register the invoices it sends to other businesses with the government.",
        under="T-08",
    ),
    fact(
        "RI-217",
        "An e-invoice has to be reported within 30 days",
        "Since April 2025 the details must reach the government's portal within a month of the invoice's date.",
    ),
    fact(
        "RI-219",
        "Late e-invoices are refused",
        "An invoice that misses the time limit is turned down by the portal and does not count for GST.",
    ),
    fact(
        "RI-287",
        "Records are kept branch by branch",
        "A transporter notes which goods were moved, delivered or stored on the way, with the GST numbers of sender "
        "and receiver.",
    ),
    fact(
        "RI-203",
        "Waiting is charged by the hour",
        "Once the free time is over, it often costs from a few hundred to a few thousand rupees an hour, depending on "
        "the truck.",
    ),
    fact(
        "RI-234",
        "Fuel surcharges follow the diesel price",
        "Most Indian carriers add a percentage to the freight price and adjust it every month or every quarter.",
    ),
    fact(
        "RI-242",
        "Customers pay the GST on road freight themselves",
        "A registered business that receives a road transport service sends the tax to the government, not to the "
        "transporter.",
    ),
    fact(
        "RI-098",
        "Customers look up their invoices themselves",
        "In a customer portal people see at any hour how far a load is, when it should arrive and which invoices are "
        "open.",
    ),
    fact(
        "RI-108",
        "Driver pay is worked out from the trips",
        "The system takes the finished loads and calculates what a driver gets. Late or wrong pay costs trust.",
    ),
    fact(
        "RI-594",
        "Truck papers can be read from the VAHAN register",
        "A fleet service fetches the dates of registration, insurance, fitness, pollution check and permit through a "
        "paid provider.",
        under="T-03",
    ),
    fact(
        "RI-295",
        "Ask before you track a truck or a driver's phone",
        "A tracking company leaves it to its customers to get every permission that the law asks for.",
    ),
    fact(
        "RI-391",
        "FASTag tolls can be read from the bank statement",
        "One fleet service imports the statement to show what each toll really cost. It sells this as an extra.",
        under="T-35",
    ),
    fact(
        "RI-165",
        "What a claim for damage needs",
        "The number of the load, what was lost or broken, the amount, the invoice, the freight paper, and something "
        "that proves it.",
    ),
    fact(
        "RI-111",
        "A problem on the road needs a person and a next step",
        "A good fleet manager notes the reason, who takes care of it, what was decided and when to look at it again.",
    ),
    fact(
        "RI-727",
        "A truck is free, on a delivery or not available",
        "One planning screen shows these three states. The office can book a service or give the truck a trip on the "
        "same page.",
        under="T-31",
    ),
    fact(
        "RI-632",
        "Phones can store first and send later",
        "Ready-made technology keeps data on the phone, sends it once there is a network and sorts out what does not "
        "match.",
    ),
    fact(
        "RI-264",
        "Every data leak has to be reported",
        "India's data law makes no exception for small ones. It does not say how quickly the report must be made.",
    ),
    fact(
        "RI-858",
        "An app may not force people to share their location",
        "Apple does not allow an app to lock its features until somebody turns on location or tracking.",
    ),
]

ACTIVITIES = [
    search("T-01", "Which freight apps do shippers and truck owners in India use?"),
    read("RI-003", "How BlackBuck earns money with trucks"),
    read("RI-019", "Six truck booking platforms in India, side by side"),
    search("T-13", "How does a customer follow a load?"),
    search("T-23", "How does a load get a truck and a driver?"),
    read("RI-101", "How a dispatch system gives a load to a driver"),
    read("RI-042", "Uber Freight's help page for fleets"),
    search("T-19", "What has to be known before a truck is sent?"),
    search("T-02", "What happens between the delivery and the invoice?"),
    search("T-03", "Which papers does a truck need on the road?"),
    read("RI-207", "Checking the papers of transporters in India"),
    search("T-06", "When is an e-way bill needed?"),
    read("RI-225", "A guide to truck freight rates in India"),
    search("T-08", "Which invoices have to go through the GST portal?"),
    read("RI-217", "A complete guide to e-invoices under GST"),
    search("T-10", "Which records must a transporter keep?"),
    read("RI-287", "Questions and answers on transport from the GST Council"),
    search("T-11", "How are waiting time and fuel charged?"),
    search("T-30", "How are freight invoices and driver pay handled?"),
    search("T-04", "Which services show where a truck is?"),
    read("RI-295", "The terms of a fleet tracking service"),
    search("T-35", "How can FASTag tolls get into an app?"),
    search("T-28", "What does a claim for damage need?"),
    search("T-31", "How does an office keep 400 trucks ready?"),
    search("T-46", "How does an app work on a road without a network?"),
    search("T-09", "What does India's data law ask for?"),
    search("T-33", "What do the app stores say about location?"),
    read("RI-858", "Apple's rules for apps"),
    search("T-49", "How do others show sign-in, papers and bookings?"),
    search("T-47", "How does the number of a permit look?"),
]

CHANGES = [
    change(
        "answer-time",
        "rule",
        "Give drivers 30 minutes to answer, then hand the trip back",
        "A driver without a network stays silent. The dispatcher should know while there is time to ask another.",
        facts=("RI-042",),
        added="A trip offer ends after 30 minutes and goes back to the dispatcher.",
    ),
    change(
        "paper-reminders",
        "feature",
        "Remind your team 30, 7 and 1 day before a paper ends",
        "Renewing a permit takes time, and a truck without one stands still.",
        facts=("RI-207",),
        added="Reminders go out 30, 7 and 1 day before a licence, a permit or an insurance ends.",
    ),
    change(
        "hold-trip",
        "rule",
        "Hold a trip back when a paper of the truck or driver has expired",
        "It is better to find out in the yard than at a checkpoint.",
        facts=("RI-266", "RI-207"),
        added="A trip cannot start while a paper of its truck or driver has expired.",
    ),
    change(
        "proof-first",
        "rule",
        "Send an invoice only after the POD is checked",
        "The invoice then fits what was really delivered, and other systems do the same.",
        facts=("RI-100", "RI-178"),
        added="An invoice can be sent once the POD of its trip is checked.",
    ),
    change(
        "bill-runs-out",
        "check",
        "Warn the office when an e-way bill ends before the truck arrives",
        "The bill lasts one day for every 200 km, so a breakdown can use it up.",
        facts=("RI-225", "RI-299"),
        added="The office gets a warning when an e-way bill would end before the truck arrives.",
    ),
    change(
        "vahan",
        "feature",
        "Fill in truck papers from the government's VAHAN register",
        "It saves typing for 400 trucks, but needs a paid provider. By hand is enough to start.",
        facts=("RI-594",),
        suggested="leave",
        added="Truck papers are filled in from the VAHAN register through a paid provider.",
    ),
    change(
        "toll-statement",
        "feature",
        "Read the tolls of each trip from the FASTag statement",
        "It makes trip costs exact, but it is an extra service with its own price.",
        facts=("RI-391",),
        suggested="leave",
        added="The tolls of each trip are read from the FASTag bank statement.",
    ),
]

CONFLICTS = [
    "You want to see every trip on a live map. Apple does not allow an app to stop working when a driver keeps the "
    "location off. The plan therefore also takes updates without a position.",
]
GAPS = [
    "Similar apps in India: we found what some of them offer, but not enough to compare them closely.",
    "How others design sign-in, paper lists and booking pages: nothing certain, so these follow your answers.",
    "How a permit or fitness number looks: nothing certain, so the app does not check its form.",
]

# ---- the plan -------------------------------------------------------------------------------------

# What the visitor can put off. The run asks about 29 features, many of which overlap ("dispatch assignment" and
# "dispatch management"); here they are joined to 20. The run itself put everything into one version. We start from
# the person's words instead: "Fleet maintenance, compliance and branch dashboards can follow in the second version".
FEATURES = [
    feature("booking", "Booking loads and asking for a quote", "FTR-001", "FTR-007", "FTR-008"),
    feature("tracking", "Tracking on a map, with the proof", "FTR-010"),
    feature("payments", "Invoices to download and pay online", "FTR-011"),
    feature("claims", "Claims for damage or delay", "FTR-012"),
    feature("dispatch", "A truck and a driver for every load", "FTR-002", "FTR-013"),
    feature("road", "Delays, breakdowns and messages", "FTR-014"),
    feature("trips", "Trips on the driver's phone", "FTR-015"),
    feature("updates", "Updates from the road, also offline", "FTR-003", "FTR-016"),
    feature("papers", "Photos of LR, e-way bill and POD", "FTR-017"),
    feature("costs", "Driver costs and advances", "FTR-018"),
    feature("trucks", "Truck register with its papers", "FTR-019"),
    feature("billing", "Invoices from your rate cards", "FTR-005", "FTR-022"),
    feature("settlements", "Settlements and export to Tally", "FTR-023"),
    feature("roles", "Branches, roles and a log of changes", "FTR-025", "FTR-027", "FTR-029"),
    feature("connections", "Connected services", "FTR-028"),
    feature("languages", "English, Hindi and Marathi", "FTR-030"),
    feature(
        "services",
        "Services and job cards",
        "FTR-020",
        later="You said fleet care can follow in the second version.",
    ),
    feature(
        "workshop",
        "Spare parts, tyres, fuel and downtime",
        "FTR-004",
        "FTR-021",
        later="It belongs to fleet care, so it waits too.",
    ),
    feature(
        "compliance",
        "Driver papers and e-way bill checks",
        "FTR-006",
        "FTR-024",
        later="You said compliance can follow. Truck papers are watched from the start.",
    ),
    feature(
        "dashboards",
        "Branches side by side",
        "FTR-026",
        later="These figures say more once a few months of trips are in.",
    ),
]

OFFLINE = "Shows what was loaded last, and says that it may be out of date."

# The screens a visitor is most likely to open, written out. The parts and actions are the run's in plain words;
# its states were the same sentences for every screen, so those are ours.
WRITTEN = {
    "trips": {
        "parts": [
            must("Next trip", "Route, loading place and time, with a button to say yes"),
            should("Planned trips", "What comes after, with the day and the trip number"),
            should("Done", "Earlier trips, and whether their POD was checked"),
        ],
        "states": {
            "No trips": "Says that nothing is planned yet, and shows the number of your branch.",
            "No network": OFFLINE,
        },
        "actions": ["Accept the next trip", "Open a trip", "Write to the dispatcher"],
    },
    "offer": {
        "parts": [
            must("The trip", "Route, loading time, goods and weight"),
            must("Your answer", "Yes, or no with a reason"),
        ],
        "states": {
            "Given to someone else": "Says so, and leads back to your other trips.",
            "No network": "Keeps your answer on the phone and shows that the office does not have it yet.",
        },
        "actions": ["Accept the trip", "Say no, and why"],
    },
    "trip": {
        "parts": [
            must("Where and when", "Pick-up, extra stops, drop and times"),
            must("Load and truck", "Goods, weight and the number of the truck"),
            should("Papers", "LR copy, e-way bill and POD, and what is still missing"),
        ],
        "states": {
            "Not accepted yet": "Shows the trip with a button to say yes. Updates start after that.",
            "Changed by the office": "Marks what is new since you last looked.",
            "No network": "Everything you have opened before stays readable.",
        },
        "actions": ["Say that you have arrived", "Open the route in maps", "Add a paper"],
    },
    "status": {
        "parts": [
            must("Where the trip stands", "Reached, loaded, on the way or delivered"),
            must("Arrival", "The distance that is left, and the expected time"),
            should("Something happened", "Report a delay, a breakdown or an accident"),
        ],
        "states": {
            "No network": "Saves the update with its time, and sends it later.",
            "Location is off": "Sends the update without a place. The trip goes on as usual.",
            "A step is skipped": "Asks first, for example when delivered comes before loaded.",
        },
        "actions": [
            "Say that the truck is loaded",
            "Report a delay",
            "Go on to the proof of delivery",
        ],
        "research": [
            "Works without the location too, because an app may not force people to share it."
        ],
    },
    "proof": {
        "parts": [
            must("Photos", "The signed POD, page by page, and whether it can be read"),
            must("Received by", "Who took the load, and how many pallets"),
            should("Damage", "Switch it on to note what is broken or missing"),
        ],
        "states": {
            "Photo not clear": "Asks for a new one before anything is sent.",
            "Sent back by the office": "Shows the reason, and which page to take again.",
            "No network": "Keeps the photos safe and sends them later.",
        },
        "actions": ["Take a photo", "Send the proof", "Report damage"],
    },
    "waiting": {
        "parts": [
            must("Waiting", "Each update and photo, with the time it was made"),
            should("Sent today", "What has arrived, so that nobody sends it twice"),
        ],
        "states": {
            "Nothing waits": "Says that the office has everything.",
            "An update fails": "Keeps it, says why, and tries again by itself.",
        },
        "actions": ["Try to send now", "Look at a saved photo"],
    },
    "costs": {
        "parts": [
            must("Money left", "The advance, what you spent and what remains"),
            must("Your costs", "Each with its date, amount and whether it was checked"),
            should("Tolls", "Paid by the FASTag of the truck, so there is nothing to enter"),
        ],
        "states": {
            "No costs yet": "Explains what you can add, and which receipts you need.",
            "A cost was refused": "Says who refused it, and why.",
        },
        "actions": ["Add a cost", "Ask for an advance"],
    },
    "consent": {
        "parts": [
            must("What we keep", "Phone number, trips, places and ID papers, and for how long"),
            must("Your yes", "One for the account, and one for the location"),
        ],
        "states": {"You say no": "Explains what does not work without it, and what still does."},
        "actions": ["Agree", "Read more"],
        "research": [
            "Asks for the location separately, because the law wants a yes before tracking."
        ],
    },
    "book": {
        "parts": [
            must("Route", "Pick-up, drop and extra stops"),
            must("Load", "Goods, weight and the kind of truck"),
            must("Day and time", "When you want it to be picked up"),
            should("Price", "Worked out from your rate card before you book"),
        ],
        "states": {
            "Something is missing": "Names the field and what it needs. Nothing you typed is lost.",
            "Route not on your rate card": "Turns the booking into a request for a quote.",
            "No connection": "Keeps what you typed until you are online again.",
        },
        "actions": ["Book the load", "Ask for a quote", "Copy an earlier booking"],
        "research": ["Asks for the value of the goods: above ₹50,000 they need an e-way bill."],
    },
    "booking": {
        "parts": [
            must("The load", "Route, goods, weight and day"),
            must("Progress", "Submitted, confirmed, on the way, delivered"),
            should("Price and papers", "The charges, the LR copy and later the invoice"),
        ],
        "states": {
            "Not confirmed yet": "Says that a dispatcher is looking for a truck.",
            "Cancelled": "Shows who cancelled it, and why.",
        },
        "actions": ["Follow the truck", "Cancel before loading", "Book it again"],
    },
    "claim": {
        "parts": [
            must("The load", "Which booking it is about"),
            must("What happened", "Damage, loss or delay, in your own words"),
            must("Proof", "Photos, and the amount you ask for"),
        ],
        "states": {
            "No photos": "Sends the claim, and says that photos make it quicker.",
            "Sent": "Gives you a number, and says when you hear back.",
        },
        "actions": ["Add photos", "Send the claim"],
        "research": [
            "Asks for the amount, the invoice and photos, which a transporter needs to decide."
        ],
    },
    "track": {
        "parts": [
            must("Map", "Where the truck was last seen, and when"),
            must("Arrival", "The expected time, next to the time that was agreed"),
            should("What happened", "Loaded, night stop, back on the road, with photos"),
        ],
        "states": {
            "No position": "Shows the last known place and its time, not an empty map.",
            "Late": "Says how late and why, as soon as the dispatcher knows.",
            "Delivered": "Leads on to the signed POD.",
        },
        "actions": ["Download the LR copy", "Report a problem"],
    },
    "delivery-proof": {
        "parts": [
            must("Signed POD", "The photos, to read and to download"),
            should("Who and when", "Who received the load, at what time, and how many pallets"),
        ],
        "states": {
            "Not checked yet": "Shows the photos, and says that the office is still looking at them.",
            "Something is missing": "Offers to raise a claim for this load.",
        },
        "actions": ["Download the POD", "Raise a claim"],
    },
    "pay": {
        "parts": [
            must("What you pay", "Freight, extra charges, tax and the total"),
            must("How you pay", "UPI or card"),
            should("Earlier tries", "A payment that was refused or is still on its way"),
        ],
        "states": {
            "Refused": "Says why, and that no money was taken.",
            "Still on its way": "Asks you to wait, so that nobody pays twice.",
            "Already paid": "Shows the receipt instead.",
        },
        "actions": ["Pay", "Download the invoice"],
    },
    "open-bookings": {
        "parts": [
            must(
                "Bookings", "Route, kind of truck, weight and loading time, the most urgent first"
            ),
            should("Free trucks", "How many of each kind are free now"),
            should("Figures", "How many loads wait, and how long assigning takes"),
        ],
        "states": {
            "Nothing open": "Says that every load has a truck, and shows tomorrow's.",
            "Details missing": "Marks the booking, and asks the customer with one tap.",
            "Someone else has it": "Says who is working on this load.",
        },
        "actions": ["Assign a truck", "Ask the customer", "Show only today"],
    },
    "assign": {
        "parts": [
            must(
                "Trucks", "The free ones near the loading place, and whether their papers are valid"
            ),
            must("Drivers", "Who is free, rested and knows the road"),
            must("The load", "Goods, weight, stops and what the customer pays"),
        ],
        "states": {
            "No truck is free": "Offers hired trucks, and trucks of other branches.",
            "A paper ends on the way": "Warns you before the trip goes to the driver.",
            "The driver says no": "Brings the load back here, with the reason.",
        },
        "actions": ["Send it to the driver", "Look for a hired truck", "Split the load"],
    },
    "awaiting": {
        "parts": [
            must("Waiting for a yes", "Which driver was asked, and since when"),
            must("The driver", "Name, phone and language"),
        ],
        "states": {
            "No answer": "Suggests a call or another driver.",
            "Accepted": "Moves the trip to the trips on the road.",
        },
        "actions": ["Call the driver", "Ask another driver"],
    },
    "check-proof": {
        "parts": [
            must("Photos", "Large enough to read the stamp and the signature"),
            must("The trip", "What was loaded, and what was received"),
            should("Earlier tries", "What was sent back before, and why"),
        ],
        "states": {
            "Not readable": "Goes back to the driver with your reason.",
            "Damage reported": "Shows the driver's note next to the photo before you confirm.",
            "Confirmed": "Closes the trip and tells finance.",
        },
        "actions": ["Confirm and close the trip", "Send it back"],
    },
    "live-map": {
        "parts": [
            must("Map", "All trucks on the road, each with its trip"),
            should("Problems first", "Late trucks and breakdowns stand out"),
        ],
        "states": {"Old position": "Fades the truck, and says when it was last seen."},
        "actions": ["Open a trip", "Show one branch"],
    },
    "invoices": {
        "parts": [
            must("Invoices", "Customer, trip, amount and state, with the late ones easy to find"),
            must("Figures", "Ready to send, not paid, late, and paid this month"),
            should("Due this week", "What should come in, day by day"),
        ],
        "states": {
            "Refused by the GST portal": "Shows the reason, and opens the invoice to correct it.",
            "Nothing found": "Keeps your filter, and offers to clear it.",
        },
        "actions": ["Create an invoice", "Send a reminder", "Open an invoice"],
    },
    "create-invoice": {
        "parts": [
            must("Trip and customer", "The delivered trip, and who pays for it"),
            must("Charges", "Freight from the rate card, waiting time and extra stops"),
            should("E-invoice", "Its number from the GST portal, or why it was refused"),
        ],
        "states": {
            "No price agreed": "Asks for one, and offers to add it to the rate card.",
            "The portal is down": "Keeps the invoice ready, and tries again later.",
        },
        "actions": ["Save it as a draft", "Send the invoice"],
        "research": ["Can report an invoice to the GST portal, a duty above ₹5 crore of turnover."],
    },
    "edit-rate": {
        "parts": [
            must("Prices", "By distance, weight and kind of truck"),
            must("Extra charges", "Waiting time and extra stops"),
            should("Starts on", "The day from which the new price counts"),
        ],
        "states": {"Saved": "Keeps the old price in the log, with your name and the time."},
        "actions": ["Save the new price"],
        "research": [
            "Has a field for a fuel surcharge, which most carriers adjust monthly or quarterly."
        ],
    },
    "reminders": {
        "parts": [
            must("Papers", "Which truck, which paper, and its last day"),
            should("State", "Due, applied for or renewed"),
        ],
        "states": {"Nothing ends soon": "Says when the next paper is due."},
        "actions": ["Note that it is applied for", "Open the truck"],
    },
    "expiry": {
        "parts": [
            must("Papers", "Truck or driver, branch and last day, the most urgent first"),
            should("Figures", "Expired, this week, and within 30 days"),
        ],
        "states": {"Nothing ends soon": "Shows the next paper and its date."},
        "actions": ["Add a new paper", "Tell the branch"],
    },
    "branches": {
        "parts": [
            must("Figures", "Trips, on time, trucks in use and revenue per truck"),
            must("Branches", "The same figures, branch by branch"),
            should("Why trips were late", "The reasons, the most frequent first"),
        ],
        "states": {
            "Only a few trips": "Shows the figures, and says that a few trips prove little."
        },
        "actions": ["Choose the weeks", "Download the report"],
    },
    "history": {
        "parts": [must("Changes", "Who changed what and when, with the old and the new value")],
        "states": {"Nothing found": "Keeps your filter, and offers to clear it."},
        "actions": ["Show one person", "Show one trip or rate card"],
    },
    # drawn as a driver's phone in Hindi, which would look wrong on the page of a portal
    "language": {"preview": None},
}

# Nine screens the plan added; the numbers are the run's own.
ADDED = [
    "driver-form",
    "forgot",
    "new-password",
    "settings",
    "messages",
    "help",
    "delete",
    "consent",
    "permission",
]
NUMBERS = {id: f"SCR-{n:03}" for screens in BRIEF_AREAS.values() for n, id in screens.items()} | {
    id: f"SCR-S{n:03}" for n, id in enumerate(ADDED, 1)
}


def pages(*ids: str, **every) -> list[dict]:
    """The screens of an area; `every`: what holds for all of them."""
    return [
        page(
            id, NUMBERS[id], *WHAT[id], **{"preview": DRAWN.get(id), **every, **WRITTEN.get(id, {})}
        )
        for id in ids
    ]


PLAN = {
    "summary": (
        "Six apps for one company: customers book and follow loads, dispatchers give each load a truck and a driver, "
        "drivers send updates and proof from the road, and the office looks after trucks, papers and money."
    ),
    "apps": [
        {"id": "driver", "name": "Driver app", "kind": "phone"},
        {"id": "customer", "name": "Customer portal", "kind": "web"},
        {"id": "dispatch", "name": "Dispatch portal", "kind": "web"},
        {"id": "finance", "name": "Finance and compliance portal", "kind": "web"},
        {"id": "manager", "name": "Manager portal", "kind": "web"},
        {"id": "workshop", "name": "Workshop app", "kind": "phone"},
    ],
    # the run has sixteen: a team and its people ("finance team", "finance executive") are one role here
    "roles": [
        role(
            "customer", "Customer", "Book loads, follow them and pay for them", "ROL-001", "ROL-007"
        ),
        role(
            "customer-admin",
            "Customer admin",
            "Decide who in the company may book and pay",
            "ROL-008",
        ),
        role(
            "dispatcher",
            "Dispatcher",
            "Give every load a truck and a driver within minutes",
            "ROL-002",
        ),
        role("driver", "Driver", "Bring the load to its place and send the proof", "ROL-003"),
        role("branch-manager", "Branch manager", "Keep the trips of one branch on time", "ROL-010"),
        role(
            "fleet-manager",
            "Fleet manager",
            "Keep every truck ready, with valid papers",
            "ROL-004",
            "ROL-012",
            "ROL-018",
        ),
        role("mechanic", "Workshop mechanic", "Repair trucks, and note what was done", "ROL-013"),
        role(
            "finance",
            "Finance executive",
            "Send invoices, match payments and settle trips",
            "ROL-005",
            "ROL-014",
        ),
        role(
            "compliance",
            "Compliance officer",
            "See that no truck and no driver goes without valid papers",
            "ROL-006",
            "ROL-015",
        ),
        role(
            "operations",
            "Operations head",
            "Compare branches, and remove what slows them down",
            "ROL-016",
        ),
        role("group-admin", "Group administrator", "Decide who may see and change what", "ROL-017"),
    ],
    # The run has eleven areas. Three of them reach across apps and are split here: money (customers and finance),
    # fleet (the register, fleet care and the workshop). What can wait for the second version stands last.
    "areas": [
        area(
            "trips",
            "driver",
            "Trips",
            "Everything a driver needs, from saying yes to the signed POD",
            "MOD-005",
            *pages(
                "trips",
                "offer",
                "accepted",
                "current",
                "trip",
                "to-pickup",
                "to-drop",
                "status",
                "proof",
            ),
            *pages(
                "proof-status",
                "waiting",
                "documents",
                "document",
                "paper-photo",
                "show-bill",
                "alerts",
            ),
            *pages("office-chat", "timeline", "past-trips", "past-trip"),
        ),
        area(
            "costs",
            "driver",
            "Costs",
            "What a driver spends and gets in advance",
            "MOD-006",
            *pages("costs", "expense", "advance", "incident"),
        ),
        area(
            "bookings",
            "customer",
            "Bookings",
            "Where a customer books loads and reports damage",
            "MOD-002",
            *pages("bookings", "book", "booked", "booking", "quote", "claims", "claim", "register"),
            *pages("company-users", "add-user"),
        ),
        area(
            "tracking",
            "customer",
            "Tracking",
            "Where a load is, without calling anyone",
            "MOD-003",
            *pages("tracked", "track", "progress", "delivery-proof"),
        ),
        area(
            "invoices",
            "customer",
            "Invoices",
            "What a customer owes, and how it is paid",
            "MOD-008",
            *pages("my-invoices", "my-invoice", "pay", "paid"),
        ),
        area(
            "dispatch",
            "dispatch",
            "Dispatch",
            "From an open booking to a closed trip",
            "MOD-004",
            *pages(
                "board",
                "open-bookings",
                "to-assign",
                "assign",
                "find-driver",
                "find-truck",
                "awaiting",
            ),
            *pages(
                "branch-trips",
                "live-map",
                "availability",
                "split",
                "merge",
                "assignment",
                "reassign",
            ),
            *pages("delays", "problem", "driver-chat", "proofs", "check-proof"),
        ),
        area(
            "finance",
            "finance",
            "Finance",
            "From a delivered load to settled accounts",
            "MOD-008",
            *pages(
                "money",
                "invoices",
                "create-invoice",
                "monthly",
                "rate-cards",
                "edit-rate",
                "matching",
            ),
            *pages("receivables", "advances", "settle", "hired-payments", "tally"),
        ),
        area(
            "register",
            "manager",
            "Trucks",
            "Every truck, own or hired, and its papers",
            "MOD-007",
            *pages(
                "register-list",
                "truck",
                "edit-truck",
                "vehicle-papers",
                "vehicle-paper",
                "reminders",
            ),
            *pages("renewals", "hired-trucks"),
        ),
        area(
            "organisation",
            "manager",
            "Organisation",
            "Branches, people, rights and connected services",
            "MOD-011",
            *pages("organisation", "branch-list", "branch-setup", "staff", "staff-access"),
            *pages("people", "person", "invite", "driver-form", features=["roles"]),
            *pages("history", "connections", "connection", "language"),
        ),
        # the same in all six apps, so it stands once, and it never waits
        area(
            "account",
            "driver",
            "Account",
            "Signing in, your details and your data; the same in every app",
            "MOD-001",
            *pages(
                "sign-in", "code", "staff-sign-in", "confirm-you", "profile", "consent", features=[]
            ),
            *pages(
                "permission",
                "settings",
                "messages",
                "help",
                "forgot",
                "new-password",
                "delete",
                features=[],
            ),
        ),
        area(
            "compliance",
            "finance",
            "Compliance",
            "Licences, permits and e-way bills, before they end",
            "MOD-009",
            *pages(
                "compliance", "expiry", "papers", "paper", "add-paper", "licences", "driver-file"
            ),
            *pages("truck-check", "bills", "compliance-alerts", "archive"),
            *pages("correct-paper", "e-invoices", features=["compliance"]),
        ),
        area(
            "fleet",
            "manager",
            "Fleet care",
            "Services, workshop jobs, parts and tyres",
            "MOD-007",
            *pages(
                "fleet-overview",
                "off-road",
                "services-due",
                "schedule",
                "plan-service",
                "workshop-board",
            ),
            *pages("breakdown", "mechanic", "job", "parts-history", "tyres", "usage"),
            *pages("fuel", features=["workshop"]),
        ),
        area(
            "branches",
            "manager",
            "Branch figures",
            "How the six branches do, side by side",
            "MOD-010",
            *pages("branches", "compare", "branch", "filters", features=["dashboards"]),
        ),
        area(
            "workshop",
            "workshop",
            "Workshop",
            "What a mechanic sees on the phone",
            "MOD-007",
            *pages("my-jobs", "parts-used", "tyre-change", "close-job"),
        ),
    ],
    "journeys": [
        journey(
            "register-book",
            "Register and book",
            "The first load is booked without a phone call",
            ["customer", "customer-admin"],
            ("Enter your phone number", "sign-in"),
            ("Type the code", "confirm-you"),
            ("Look at your details", "profile"),
            ("Register the company", "register"),
            ("Say what goes where, and when", "book"),
            ("See the booking number", "booked"),
            exceptions=[
                "The GST number is not valid: the app says so before anything is saved.",
                "The route is not on your rate card: the booking becomes a request for a quote.",
            ],
        ),
        journey(
            "follow",
            "Follow a load",
            "Know where a load is without calling the branch",
            ["customer", "customer-admin"],
            ("Open your bookings", "bookings"),
            ("Pick a load", "booking"),
            ("See what is on the road", "tracked"),
            ("Find the truck on the map", "track"),
            ("Check each step of the trip", "progress"),
            ("Look at the signed POD", "delivery-proof"),
            exceptions=[
                "The truck has no network: the map shows its last place, and the time.",
                "The truck is late: the new time and the reason appear here.",
            ],
        ),
        journey(
            "pay",
            "Pay an invoice",
            "Pay in a minute, and find the receipt later",
            ["customer", "customer-admin"],
            ("Open your invoices", "my-invoices"),
            ("Check the charges", "my-invoice"),
            ("Pay by UPI or card", "pay"),
            ("See that it is paid", "paid"),
            exceptions=[
                "The payment is refused: no money is taken, and you can pay another way.",
                "The bank takes its time: the invoice waits, so that nobody pays twice.",
            ],
        ),
        journey(
            "claim",
            "Report damage",
            "Get an answer without a long exchange of letters",
            ["customer", "customer-admin"],
            ("Find the delivered load", "bookings"),
            ("Describe it and add photos", "claim"),
            ("Read the answer", "claims"),
            exceptions=["The claim is refused: the reason stands there, and you can reply."],
        ),
        journey(
            "assign",
            "Assign a load",
            "A truck and a driver in under 10 minutes",
            ["dispatcher", "branch-manager"],
            ("Pick the most urgent load", "open-bookings"),
            ("Check weight and dates", "to-assign"),
            ("Find a driver who is free", "find-driver"),
            ("Choose the truck and send the trip", "assign"),
            ("Wait for the driver's yes", "awaiting"),
            exceptions=[
                "Your own trucks are all out: search the hired ones.",
                "The load is too heavy for one truck: split it.",
            ],
        ),
        journey(
            "trouble",
            "Handle a breakdown",
            "The load moves on, and the customer knows",
            ["dispatcher", "branch-manager"],
            ("See who is in trouble", "delays"),
            ("Note what happened", "problem"),
            ("Write to the driver", "driver-chat"),
            ("Look for a free truck", "availability"),
            ("Hand the trip over", "reassign"),
            exceptions=["No truck is free: tell the customer the new time first."],
        ),
        journey(
            "deliver",
            "Complete a delivery",
            "Every trip ends with a POD that the office can use",
            ["driver"],
            ("Say yes to the trip", "offer"),
            ("Drive to the pick-up", "to-pickup"),
            ("Say that the truck is loaded", "status"),
            ("Drive to the customer", "to-drop"),
            ("Photograph the signed POD", "proof"),
            ("See that the trip is closed", "proof-status"),
            exceptions=[
                "No network: updates and photos wait on the phone and go out later.",
                "The photo cannot be read: the office sends it back with a reason.",
                "The truck breaks down: one report tells the office where you are.",
            ],
        ),
        journey(
            "get-money",
            "Note what a trip costs",
            "Drivers get their money back without paper",
            ["driver"],
            ("Open the costs of the trip", "costs"),
            ("Add diesel or a repair", "expense"),
            ("Ask for more advance", "advance"),
            exceptions=["The receipt is lost: add the cost without it, and say why."],
        ),
        journey(
            "bill",
            "Bill and settle",
            "Every delivered load is billed and settled",
            ["finance"],
            ("See which trips need a bill", "money"),
            ("Check what is still open", "invoices"),
            ("Create the invoice", "create-invoice"),
            ("Match the money that came in", "matching"),
            ("Settle with the driver", "settle"),
            ("Send it all to Tally", "tally"),
            exceptions=["The GST portal refuses an invoice: correct it and send it again."],
        ),
        journey(
            "renew",
            "Renew a truck paper",
            "No truck is stopped because of an old paper",
            ["fleet-manager"],
            ("See which papers end soon", "reminders"),
            ("Note that it is applied for", "renewals"),
            ("Add the new paper", "vehicle-paper"),
            exceptions=["The new permit is late: the truck stays marked, and dispatch sees it."],
        ),
        journey(
            "access",
            "Give someone access",
            "Everyone sees what they need, and nothing else",
            ["operations", "group-admin"],
            ("Open the organisation", "organisation"),
            ("Choose the branch", "branch-list"),
            ("Find the person", "staff"),
            ("Set role, branch and limits", "staff-access"),
            ("Check who changed what", "history"),
            exceptions=["Someone leaves: their access ends at once, and their entries stay."],
        ),
        journey(
            "repair",
            "Repair a truck",
            "A truck is back on the road sooner",
            ["fleet-manager", "mechanic"],
            ("See what is off the road", "off-road"),
            ("Open a job card", "breakdown"),
            ("Give it to a mechanic", "mechanic"),
            ("Note the parts that were fitted", "parts-used"),
            ("Send the truck back", "close-job"),
            exceptions=["A part is missing: the job waits, and the board says for what."],
        ),
        journey(
            "check-papers",
            "Check the papers",
            "Nobody drives with a paper that has ended",
            ["compliance"],
            ("See what has expired", "compliance"),
            ("Find the driver", "licences"),
            ("Open the driver's file", "driver-file"),
            ("Add the new licence", "add-paper"),
            ("See that the truck is clear too", "truck-check"),
        ),
    ],
    # the run has 30 kinds of records; these are the ones a person in the company would name
    "data": [
        record(
            "company",
            "Customer company",
            "A business that sends loads",
            ["Name", "GST number", "Address", "People"],
            [],
        ),
        record(
            "quote",
            "Quote request",
            "A load that someone wants a price for",
            ["Route", "Goods", "Weight", "Day"],
            ["Sent", "Being checked", "Answered", "Closed"],
        ),
        record(
            "booking",
            "Booking",
            "One load that a customer wants to have moved",
            ["Company", "Pick-up and drop", "Goods and weight", "Day"],
            ["Submitted", "Confirmed", "On the way", "Delivered", "Cancelled"],
        ),
        record(
            "trip",
            "Trip",
            "One truck and one driver on the road, with one or more loads",
            ["Bookings", "Truck", "Driver", "Expected arrival"],
            [
                "Waiting for a yes",
                "Accepted",
                "Reached",
                "Loaded",
                "On the way",
                "Delivered",
                "Closed",
            ],
        ),
        record(
            "update",
            "Trip update",
            "What a driver reports from the road",
            ["Trip", "What happened", "Time", "Place", "Note"],
            [],
        ),
        record(
            "trip-paper",
            "Trip paper",
            "The LR copy, the e-way bill or the POD",
            ["Trip", "Kind", "Number", "Photo"],
            ["Sent", "Confirmed", "Sent back"],
        ),
        record(
            "claim",
            "Claim",
            "Damage or delay that a customer reports",
            ["Booking", "What happened", "Amount", "Photos"],
            ["Sent", "Being checked", "Settled", "Refused"],
        ),
        record(
            "truck",
            "Truck",
            "Own or hired",
            ["Number", "Type", "Own or hired", "Branch", "Off the road since"],
            [],
        ),
        record(
            "driver",
            "Driver",
            "Who drives, own or hired",
            ["Name", "Phone", "Branch", "Language"],
            ["Free", "On a trip", "Not available", "No longer with you"],
        ),
        record(
            "truck-paper",
            "Truck paper",
            "RC, insurance, fitness, permit or PUC",
            ["Truck", "Kind", "Number", "Valid until"],
            ["Valid", "Ends soon", "Applied for", "Expired"],
        ),
        record(
            "cost",
            "Driver cost",
            "Fuel, a toll or a repair on a trip",
            ["Trip", "Kind", "Amount", "Receipt"],
            ["Sent", "Checked", "Settled"],
        ),
        record(
            "advance",
            "Advance",
            "Money for a driver before or during a trip",
            ["Trip", "Amount", "Asked on"],
            ["Asked", "Approved", "Refused", "Settled"],
        ),
        record(
            "invoice",
            "Invoice",
            "What a customer pays for one trip or for a month",
            ["Company", "Trips", "Freight and extras", "Tax", "Due on"],
            ["Draft", "At the GST portal", "Sent", "Partly paid", "Paid", "Refused by the portal"],
        ),
        record(
            "payment",
            "Payment",
            "Money that came in or went out",
            ["Invoice or advance", "Amount", "How it was paid", "Reference"],
            ["On its way", "Done", "Failed", "Matched"],
        ),
        record(
            "rate-card",
            "Rate card",
            "The prices agreed with one customer",
            [
                "Company",
                "Type of truck",
                "Distance and weight",
                "Waiting time",
                "Extra stop",
                "Valid from",
            ],
            [],
        ),
        record(
            "job",
            "Job card",
            "One service or repair of a truck",
            ["Truck", "Work", "Mechanic", "Parts"],
            ["Planned", "In work", "Waiting for parts", "Done"],
        ),
        record(
            "branch",
            "Branch",
            "One of your six offices",
            ["City", "Address", "Manager"],
            ["Planned", "Open", "Closed"],
        ),
        record(
            "log",
            "Log entry",
            "One change, and who made it",
            ["Who", "When", "Before", "After"],
            [],
        ),
    ],
    "differences": [
        "Settings, help, your agreement and deleting an account are in it although you did not ask: an app that people sign in to needs them.",
        "You asked for one app and portal. The plan has six: apps for drivers and the workshop, and portals for "
        "customers, dispatch, finance and managers.",
        "The truck register is planned on its own, apart from fleet care, because dispatch cannot work without it.",
        "Customers can cancel a booking until the truck sets off. You did not mention it.",
    ],
    # The run's own list was mostly lines from web pages; the check of the plan said so and named what a person has
    # to decide instead. The first five follow that check.
    "confirm": [
        (
            "E-invoices",
            "Was your turnover above ₹5 crore in any year since 2017-18? Then invoices to businesses must be e-invoices.",
        ),
        (
            "Confirming a booking",
            "Who confirms it: the branch, or the app itself as soon as a truck is found?",
        ),
        ("Location", "How do drivers agree to be tracked: in their contract, in the app, or both?"),
        (
            "Approval limits",
            "Up to which amount may a branch manager allow a discount or a refund?",
        ),
        (
            "Slow payments",
            "How long may a payment be on its way before the customer is asked to pay again?",
        ),
        (
            "Waiting time",
            "After how many hours does a customer pay for waiting? The drawings say four.",
        ),
        ("Hired trucks", "When do their owners get paid: after each POD, or once a month?"),
        (
            "Old data",
            "Which customers, trucks and rate cards should be copied from your spreadsheets and Tally?",
        ),
    ],
    "risks": [
        (
            "warning",
            "GPS, FASTag, the government portals and payments are tried with sample data first. Each one needs an "
            "account or a contract of yours before it works for real.",
        ),
        (
            "warning",
            "Some drivers will keep the location off. Then the map shows the last known place, and the office has to ask.",
        ),
        ("warning", "The Hindi and Marathi words need a check by people who speak them every day."),
        (
            "note",
            "The plan was checked by a second agent of the same kind. Let a person read the pages about money and access too.",
        ),
        (
            "note",
            "Research found little about how others design sign-in, booking and compliance pages, so these follow your answers.",
        ),
    ],
    "storeRules": [
        (
            "Apple",
            "The app asks before it uses the location, and it works without it.",
            "https://developer.apple.com/app-store/review/guidelines/",
        ),
        (
            "Google",
            "The app explains why it follows a trip while it is closed, before the phone asks.",
            "https://support.google.com/googleplay/android-developer/answer/9799150",
        ),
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
            "The review team gets a sign-in that works without a code on a phone.",
            "https://support.google.com/googleplay/android-developer/answer/15748846",
        ),
    ],
    "later": [(f["name"], f["later"]) for f in FEATURES if f["later"]],
    "look": {
        "words": ["Calm", "Clear", "Sturdy"],
        "accent": APP["accent"],
        "note": (
            "Deep blue, with orange only for what needs attention. Large type and strong contrast, so that a driver "
            "can read it in the sun and a dispatcher can scan a long list."
        ),
    },
    # What the second agent really found in this plan. It had 23 questions that stop the work and 164 remarks; most
    # are one line each for a developer. These six are the ones a person can answer or should know.
    "check": {
        "state": "needs_you",
        "items": [
            {
                "text": "Decide who answers a request for a quote and a claim. Customers can send both, but no role in "
                "your company may answer them yet.",
                "where": "Request a quote, Claims",
                "blocking": True,
            },
            {
                "text": "Choose where the position of a truck comes from: its GPS device or the driver's phone. The maps "
                "do not know yet.",
                "where": "Trip map, Live fleet map",
                "blocking": True,
            },
            {
                "text": "Finance cannot see yet what drivers ask for or spend, so nobody can approve an advance.",
                "where": "Advance requests",
                "blocking": False,
            },
            {
                "text": "Dispatchers and finance could change people's roles and limits. That is for the head office only.",
                "where": "Invite or edit a person",
                "blocking": False,
            },
            {
                "text": "The fleet team could open driver papers. You said only compliance and the group administrator may.",
                "where": "Compliance records",
                "blocking": False,
            },
            {
                "text": "Drivers and customers cannot choose their language yet, and the Marathi words are missing.",
                "where": "Language settings",
                "blocking": False,
            },
        ],
    },
    # 60 of the 420 files, every folder kept: what a person would open, and the screens that are drawn here
    # (not the branch figures: the run left them for later, so they have no file)
    "files": [
        ("AGENTS.md", 1),
        ("INDEX.md", 1),
        ("prefix.bundle.md", 1),
        ("apps/*", 6),
        ("modules/*", 11),
        *[(f"journeys/MOD-{n:03}-1.md", 1) for n in (2, 3, 4, 5, 6, 8)],
        *[(f"data-model/MOD-{n:03}-1.md", 1) for n in (2, 4, 5, 6, 7, 8)],
        ("global/copy/en/shared.json", 1),
        ("global/copy/hi/shared.json", 1),
        ("global/roles-and-access.md", 1),
        ("global/rules.md", 1),
        ("global/navigation.md", 1),
        ("global/design-direction.md", 1),
        ("global/glossary.md", 1),
        ("global/integrations.md", 1),
        ("global/personas.md", 1),
        ("global/behaviors.md", 1),
        ("global/tokens.dtcg.json", 1),
        ("contract/auth-matrix.json", 1),
        ("contract/openapi.yaml", 1),
        ("contract/resources/ent-004-1.yaml", 1),
        ("contract/schemas/ENT-004.json", 1),
        *[
            (f"screens/SCR-{n:03}.md", 1)
            for n in (6, 15, 19, 21, 26, 27, 28, 31, 46, 65, 78, 98, 102)
        ],
    ],
}

# The files whose text a visitor can open: the documents a person would read. Left out are the ones made for a
# program: the bundle that repeats other files, the app's words, the colour values and the interface description.
TEXTS = [
    "AGENTS.md",
    "INDEX.md",
    "apps/*.md",
    "modules/*.md",
    "journeys/*.md",
    "data-model/*.md",
    "global/*.md",
    "contract/auth-matrix.json",
    "screens/*.md",
]
