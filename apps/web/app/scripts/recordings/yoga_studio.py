"""Sunrise Yoga, the small example: what we took from the saved runs and what we changed.

Interview of 2026-11-10 (nine questions, seven shown), research of 2026-11-13, plan of 2026-12-23. The words
of the plan are good here, so every screen has its parts, states and actions; we only made them plainer.
Class names, teachers, times and prices in the drawings are invented. The plan run is our real planning engine,
but its answers were written by a coding assistant and not by the models of the product.
"""

from shapes import (
    appbar,
    area,
    ask,
    assume,
    brief_page,
    button,
    change,
    chips,
    could,
    fact,
    field,
    group,
    hero,
    item,
    journey,
    line,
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
    "compass": "docs/compass/research-inputs/quick-yoga-studio-bengaluru.json",
    "research": "docs/research-agent/outputs/claude-2026-11-13/small-yoga-bengaluru-2-with-effort-floor",
    "spec": "docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R",
}

CARD = {
    "slug": "yoga-studio",
    "title": "Sunrise Yoga",
    "about": "Booking app for a yoga studio",
    # word for word what the person typed; the run kept it in quotes, sentence by sentence
    "idea": (
        "I run a neighbourhood yoga studio in Bengaluru called Sunrise Yoga. I want an app where members can "
        "see the weekly class timetable, book a spot in a class, buy class packs and get reminders. I also "
        "need to manage classes and see who is coming."
    ),
    "size": "small",
    "keywords": [
        "yoga",
        "yoga studio",
        "studio",
        "pilates",
        "class",
        "class pack",
        "class timetable",
        "timetable",
        "book a class",
        "book a spot",
        "instructor",
        "teacher",
        "member",
        "membership",
        "fitness",
        "gym",
        "workout",
        "dance",
        "meditation",
        "waiting list",
    ],
    "on": "2026-11-10",
    "note": (
        "The questions, the Brief and the research are a saved run of our agents, shortened and tidied. The "
        "plan is from a test of our planner, with stand-in answers instead of a live model."
    ),
    "screens": ["timetable", "class", "packs", "schedule"],
    "heroScreen": "timetable",
}

# ---- drawings -------------------------------------------------------------------------------------

APP = {
    "appName": "Sunrise Yoga",
    "accent": "#33566b",
    "onAccent": "#ffffff",
    "look": {"round": 2},
}


def member_tabs(active: int) -> dict:
    return tabs(
        active,
        ("Timetable", "calendar"),
        ("Bookings", "check"),
        ("Packs", "star"),
        ("Profile", "user"),
    )


SCREENS = [
    screen(
        "timetable",
        "Weekly timetable",
        appbar("Weekly timetable", "Sunrise Yoga · Indiranagar", "avatar"),
        chips("Mon 16", "Tue 17", "Wed 18", "Thu 19", "Fri 20", active=1),
        section("Morning"),
        item("Sunrise Flow", "6:30 am · 60 min · Kavya", art="yoga", badge="Booked", tone="accent"),
        item("Gentle Hatha", "8:00 am · 45 min · Arjun", art="plant", badge="5 places", tone="ok"),
        item(
            "Prenatal Yoga", "10:00 am · 45 min · Nisha", art="heart", badge="4 places", tone="ok"
        ),
        section("Evening"),
        item("Core and Balance", "5:45 pm · 45 min · Arjun", art="dumbbell", badge="Cancelled"),
        item("Slow Vinyasa", "6:30 pm · 60 min · Kavya", art="yoga", badge="3 places", tone="ok"),
        item(
            "Yin and Breathing", "7:45 pm · 60 min · Nisha", art="plant", badge="Full", tone="warn"
        ),
        member_tabs(0),
    ),
    screen(
        "class",
        "Class details",
        appbar("Slow Vinyasa", "Class details · Tue 17 Nov"),
        hero("6:30 to 7:30 pm", "Indiranagar, for every level", "This evening", "yoga"),
        progress("13 of 16 places taken", 0.81),
        item("Kavya", "Also teaches Sunrise Flow", art="person"),
        section("If you book"),
        item("1 class from your pack", "Then 4 of 8 are left", art="ticket"),
        notice("Cancel by 2:30 pm and the class goes back to your pack."),
        section("Good to know"),
        row("Doors open", "6:15 pm"),
        row("Mats and blocks", "At the studio"),
        row("Water", "Bring your own"),
        button("Book my spot", "1 class"),
    ),
    screen(
        "packs",
        "Class packs",
        appbar("Class packs", "Sunrise Yoga · Indiranagar"),
        hero("5 classes left", "Use them until 12 January", "Your pack", "ticket"),
        section("Buy more classes"),
        item("4 classes", "1 month · ₹400 a class", "₹1,600", "plant"),
        item("8 classes", "2 months · ₹363 a class", "₹2,900", "yoga"),
        item("12 classes", "3 months · ₹325 a class", "₹3,900", "calendar"),
        section("For regulars"),
        item("Monthly unlimited", "Every class for 30 days", "₹4,500", "pass"),
        notice("You pay the studio by UPI or card. The app itself is free."),
        member_tabs(2),
    ),
    screen(
        "schedule",
        "Studio schedule",
        appbar("Studio schedule", "Tuesday 17 November", "avatar"),
        chips("Today", "Tomorrow", "This week"),
        stat(("Classes today", "5"), ("Places booked", "49 of 64")),
        section("Today", "Add a class"),
        item("Sunrise Flow", "6:30 am · Kavya", badge="11 of 14", tone="ok"),
        item("Gentle Hatha", "8:00 am · Arjun", badge="7 of 12", tone="ok"),
        item("Prenatal Yoga", "10:00 am · Nisha", badge="6 of 10", tone="ok"),
        item("Core and Balance", "5:45 pm · Arjun", badge="Cancelled"),
        item("Slow Vinyasa", "6:30 pm · Kavya", badge="13 of 16", tone="ok"),
        item("Yin and Breathing", "7:45 pm · Nisha · 2 waiting", badge="Full", tone="warn"),
        tabs(0, ("Schedule", "calendar"), ("Add class", "plus"), ("Profile", "user")),
    ),
    screen(
        "bookings",
        "My bookings",
        appbar("My bookings", "3 booked, 1 waiting", "avatar"),
        chips("Coming up", "Past"),
        section("This week"),
        item("Sunrise Flow", "Tue 17 Nov · 6:30 am", art="yoga", badge="Booked", tone="ok"),
        item(
            "Yin and Breathing",
            "Tue 17 Nov · 7:45 pm",
            art="plant",
            badge="1st in line",
            tone="warn",
        ),
        item("Prenatal Yoga", "Thu 19 Nov · 10:00 am", art="heart", badge="Booked", tone="ok"),
        item("Slow Vinyasa", "Fri 20 Nov · 6:30 pm", art="yoga", badge="Booked", tone="ok"),
        section("Cancelled"),
        item("Gentle Hatha", "Mon 16 Nov · 8:00 am", art="plant", badge="Credit returned"),
        notice("Cancel up to 4 hours before and the class goes back to your pack."),
        member_tabs(1),
    ),
    screen(
        "pay",
        "Pay for a pack",
        appbar("Pay for a pack", "You pay Sunrise Yoga"),
        item("8 classes", "Use them within 2 months", "₹2,900", "yoga"),
        section("Pay with"),
        chips("UPI", "Card"),
        field("Your UPI ID", "yourname@bank"),
        section("To pay"),
        row("8 classes", "₹2,900"),
        row("Valid until", "17 January"),
        row("App fee", "None"),
        row("Total", "₹2,900", True),
        notice("Your pack is ready as soon as the studio has the money."),
        button("Pay the studio", "₹2,900"),
        button("Choose another pack", secondary=True),
    ),
    screen(
        "purchase",
        "Your purchase",
        hero("Your pack is ready", "8 classes, until 17 January", "Your purchase", "ticket"),
        notice("Sunrise Yoga has received your payment.", "ok"),
        section("Receipt", "Send by email"),
        row("Pack", "8 classes"),
        row("Price per class", "₹363"),
        row("Paid with", "UPI"),
        row("Total", "₹2,900", True),
        section("Next classes with places", "See the week"),
        item("Slow Vinyasa", "Tue 17 Nov · 6:30 pm", art="yoga", badge="3 places", tone="ok"),
        item("Gentle Hatha", "Wed 18 Nov · 8:00 am", art="plant", badge="7 places", tone="ok"),
        item("Prenatal Yoga", "Thu 19 Nov · 10:00 am", art="heart", badge="5 places", tone="ok"),
        button("Book a class"),
    ),
    screen(
        "sign-in",
        "Sign in",
        hero("Good morning", "Classes and packs at Sunrise Yoga", "Sign in", "yoga"),
        chips("English", "ಕನ್ನಡ"),
        section("Sign in with your mobile"),
        field("Mobile number", "+91 98••• •••45"),
        button("Send me a code"),
        notice("We text you a 6-digit code. There is no password to remember."),
        section("Your studio"),
        item("Indiranagar, Bengaluru", "Show the way", art="map"),
        item("Call the studio", "Every day from 6 am to 9 pm", art="chat"),
        row("Privacy notice", "English · ಕನ್ನಡ"),
    ),
    screen(
        "editor",
        "Class editor",
        appbar("Class editor", "Tuesday 17 November"),
        field("Class", "Slow Vinyasa"),
        field("Starts", "6:30 pm"),
        field("Ends", "7:30 pm"),
        field("Instructor", "Kavya"),
        field("Places", "16"),
        toggle("Open for booking", True),
        notice("13 people have booked. They hear about every change."),
        button("Save changes"),
        button("Cancel this class", secondary=True),
    ),
    screen(
        "profile",
        "Profile",
        appbar("Profile", "Member since 2024", "avatar"),
        progress("5 of 8 classes left, until 12 January", 0.63),
        section("Next class"),
        item("Sunrise Flow", "Tue 17 Nov · 6:30 am", art="yoga", badge="Booked", tone="ok"),
        section("Account", "Sign out"),
        item("Name and number", "+91 98••• •••45", art="person"),
        item("Language", "English", art="chat"),
        item("Notifications", "Waiting list, changed classes", art="calendar"),
        item("Help and support", "Questions, or call the studio", art="book"),
        member_tabs(3),
    ),
    screen(
        # as a member sees it after choosing Kannada; the class names stay as the studio writes them
        "language",
        "Language",
        appbar("ಭಾಷೆ", "Language"),
        item("English", "This week, bookings, packs", art="chat"),
        item("ಕನ್ನಡ", "ಈ ವಾರ, ಬುಕಿಂಗ್, ಪ್ಯಾಕ್", art="chat", badge="ಆಯ್ಕೆಯಾಗಿದೆ", tone="accent"),
        notice("ನೀವು ಇದನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಬಹುದು."),
        section("ಈ ವಾರ"),
        chips("ಸೋಮ 16", "ಮಂಗಳ 17", "ಬುಧ 18", "ಗುರು 19", active=1),
        item("Sunrise Flow", "6:30 · 60 ನಿಮಿಷ", art="yoga", badge="3 ಸ್ಥಳ", tone="ok"),
        item("Gentle Hatha", "8:00 · 45 ನಿಮಿಷ", art="plant", badge="5 ಸ್ಥಳ", tone="ok"),
        item("Prenatal Yoga", "10:00 · 45 ನಿಮಿಷ", art="heart", badge="4 ಸ್ಥಳ", tone="ok"),
        tabs(
            3,
            ("ವೇಳಾಪಟ್ಟಿ", "calendar"),
            ("ಬುಕಿಂಗ್", "check"),
            ("ಪ್ಯಾಕ್", "star"),
            ("ಪ್ರೊಫೈಲ್", "user"),
        ),
    ),
    screen(
        "notifications",
        "Notification settings",
        appbar("Notification settings", "What we may send you"),
        notice("This phone allows messages from Sunrise Yoga.", "ok"),
        section("Your classes"),
        toggle("A spot on the waiting list is yours", True),
        toggle("A class is cancelled or moved", True),
        toggle("Another instructor takes over", False),
        section("Your packs"),
        toggle("A payment has arrived", True),
        toggle("A pack ends in a week", True),
        section("From the studio"),
        toggle("New classes on the timetable", False),
        button("Open phone settings", secondary=True),
    ),
]

# ---- the interview --------------------------------------------------------------------------------

ABOUT = 7

UNDERSTOOD = [
    understood(
        "what",
        "What it does",
        "Members see the weekly timetable, book classes and buy class packs",
        "you",
    ),
    understood("for", "Who it is for", "Members of the studio, and you", "you"),
    understood("where", "Where", "Bengaluru", "you"),
    understood("name", "Working name", "Sunrise Yoga", "you"),
]
UNCLEAR = ["How members pay", "What happens when someone cancels", "Who else needs the app"]

LEFT_OUT = {
    "Q-002": "Asked how members pay, like Q-026. Its answer about the monthly pass moved there.",
    "Q-025": "Asked for the idea again; the run dropped it before anyone saw it.",
}

START = ("timetable", 2)

BATCHES = [
    [
        group(
            "Paying for yoga classes",
            ask(
                "pay",
                "Q-026",
                own="Also a monthly unlimited pass for regulars",  # typed under Q-002
                shows=("packs", 8, 7),
            ),
        ),
        group(
            "Your studio",
            ask(
                "place",
                "Q-003",
                question="Where will Sunrise Yoga run, and which languages should members be able to use?",
                why="It sets where you launch and which languages members see in the app.",
                or_says=(
                    "Bengaluru first, other cities later, in English and Hindi",
                    "One studio, and English is enough",
                ),
                shows=("language", 3, 2),
            ),
            ask(
                "cancel",
                "Q-004",
                why="It decides what members read before they book, and how the studio counts attendance.",
                says=(
                    "A member can cancel up to 4 hours before and the credit goes back. Later, or a "
                    "no-show, loses it. If the class was full, the first person waiting gets the spot."
                ),
                or_says=(
                    "A class is only used up when the person really comes",
                    "Members can cancel until the class starts",
                ),
                shows=("class", 7, 6),
            ),
        ),
    ],
    [
        group(
            "Members and studio",
            ask(
                "launch",
                "Q-027",
                why="It separates the people who use the app from the people who pay for it.",
                says=(
                    "Only Indiranagar for now; a second studio may come later. Members pay the studio in the "
                    "app by UPI or card, and the app itself is free."
                ),
                or_says=(
                    "Two studios in Bengaluru; members pay at the desk and only book in the app",
                    "Several cities; members book, and the studio pays for the app",
                ),
                shows=("packs", 9, 8),
            ),
            ask(
                "team",
                "Q-028",
                # the run asked "Who besides members ...", and then offered "Members" first
                question="Who needs to use the Sunrise Yoga app, and what would each person use it for?",
                why="It tells us whether the studio team needs its own screens.",
                options={
                    "A": ("Members", "See the timetable, book classes and use class packs"),
                },
                shows=("schedule", 10, 2),
            ),
        )
    ],
    [
        group(
            "First version",
            ask(
                "used",
                "Q-030",
                why="It shapes the app around the places where people open it.",
            ),
            ask(
                "first",
                "Q-031",
                why="When two good choices compete, the plan favours what you put first.",
                decide="Class booking first, then the timetable, class packs and class management",
                shows=("timetable", 11, 3),
            ),
        )
    ],
]

SO_FAR = [
    so_far("name", "Working name", "Sunrise Yoga", "you", "idea"),
    so_far(
        "what",
        "Members can",
        ["See the timetable", "Book a spot", "Buy class packs"],
        "you",
        "idea",
    ),
    so_far("pay", "Members buy", "Class packs, or a monthly unlimited pass", "you", "pay"),
    so_far("where", "Where", "Indiranagar, in English and Kannada", "you", "place"),
    so_far("cancel", "Cancelling", "Free up to 4 hours before", "you", "cancel"),
    so_far("launch", "They pay by", "UPI or card, straight to the studio", "you", "launch"),
    so_far("for", "Who uses it", ["Members", "Owner", "Staff", "6 instructors"], "you", "team"),
    so_far("used", "Used", "At home, on the go and at the studio", "you", "used"),
    so_far("first", "First version", "Booking, timetable, packs, managing classes", "you", "first"),
]

# ---- the Brief ------------------------------------------------------------------------------------

BRIEF = {
    "oneLine": (
        "Sunrise Yoga members see the week's classes, book a spot and buy class packs, while the studio "
        "manages its timetable."
    ),
    "roles": 4,
    "sections": [
        part(
            "idea",
            "The idea",
            line(
                "In one line",
                "Members see the weekly timetable, book classes and buy class packs; the studio manages them",
                "you",
                repeats="what",
            ),
            line("Name", "Sunrise Yoga", "you", repeats="name"),
            line(
                "Where it starts",
                "One studio in Indiranagar, Bengaluru",
                "you",
                note="A second studio may come later.",
                quote="Only the Indiranagar studio for now",
                card="launch",
            ),
            line(
                "How the studio earns",
                "Packs of classes, and a monthly unlimited pass for regulars",
                "you",
                quote="a monthly unlimited pass for regulars",
                card="pay",
            ),
            line("At launch", "A small start with a few dozen people", "typical"),
        ),
        part(
            "people",
            "Who uses it",
            line(
                "People",
                ["Members", "The studio owner", "Studio staff", "6 instructors"],
                "you",
                card="team",
            ),
            line("Members", "Book a spot in a class and buy class packs", "you"),
            line("Owner and staff", "Manage classes and see who is coming", "you"),
            line(
                "Instructors",
                "See who has booked for their class, and nothing else",
                "you",
                quote="only need to see who has booked for their class",
            ),
            line(
                "Where they use it",
                ["Members: at home, on the go, at the studio", "Staff: at the studio"],
                "you",
                card="used",
            ),
        ),
        part(
            "does",
            "What it does",
            line(
                "Matters most",
                "Class booking first, then the timetable, class packs and class management",
                "you",
                card="first",
            ),
            line(
                "Weekly timetable", "The week's classes by day and time", "you", tag="First version"
            ),
            line("Class booking", "Members book a spot in a class", "you", tag="First version"),
            line(
                "Class packs", "Members buy packs of classes in the app", "you", tag="First version"
            ),
            line(
                "Class management",
                "The studio adds and changes classes",
                "you",
                tag="First version",
            ),
            line(
                "Reminders",
                "Members are reminded of booked classes",
                "you",
                quote="Reminders and the attendance list can come in the second version",
                tag="Later",
            ),
            line("Attendance list", "The studio sees who is coming", "you", tag="Later"),
        ),
        part(
            "rules",
            "Your rules",
            line(
                "Cancelling in time",
                "Up to 4 hours before the class, the credit goes back to the pack",
                "you",
                quote="A member can cancel up to 4 hours before the class and the credit goes back to their pack.",
                card="cancel",
            ),
            line(
                "Late, or not coming",
                "The credit is lost",
                "you",
                quote="A later cancellation or a no-show loses the credit.",
            ),
            line(
                "When a class is full",
                "The first person on the waiting list gets the spot and a notification",
                "you",
            ),
            line(
                "Paying",
                "In the app, straight to the studio, by UPI or card; the app is free for members",
                "you",
                quote="Each member pays the studio directly inside the app by UPI or card",
            ),
            line(
                "Payments at first",
                "Test payments while we build, the real payment service before launch",
                "typical",
            ),
        ),
        part(
            "look",
            "Look and language",
            line(
                "Languages",
                "English and Kannada",
                "you",
                quote="Members speak English and Kannada, so the app should be in both languages.",
                card="place",
            ),
            line("Tone", "Calm and simple", "typical"),
            line("Screens", "Neither empty nor crowded, made for phones", "typical"),
        ),
        part(
            "access",
            "Signing in",
            line("How", "Mobile number and a one-time code", "typical"),
            line("Accounts", "Everyone has their own", "typical"),
            line("Who may join", "Anyone, straight away", "typical"),
        ),
    ],
    "assumptions": [
        assume(
            "One app for everyone: members, staff and instructors",
            "Everyone only sees their own part, so a small studio does not need a second app.",
            effect="Two apps would mean two designs and two entries in the app stores.",
            important=True,
            source="ASM-006",
        ),
        assume(
            "People sign in with their mobile number and a one-time code",
            "It is the usual way in India, and there is no password to forget.",
            effect="With email, members would need a password or a link by mail.",
            important=True,
            source="ASM-008",
        ),
        assume(
            "Everyone has their own account; families do not share one",
            "A pack and its bookings then belong to one person.",
            effect="Shared accounts would need a way to say who is coming.",
            important=True,
            source="ASM-009",
        ),
        assume(
            "The app feels calm and simple",
            "You did not mention a tone, and this is the usual one for a yoga studio.",
            effect="Another tone changes the colours, the words and the spacing.",
            important=True,
            source="ASM-002",
        ),
        assume(
            "You start small, with a few dozen members",
            "You did not give a number, and this is a usual start for one studio.",
            important=False,
            source="ASM-001",
        ),
        assume(
            "Anyone can join; nobody has to approve new members",
            "Approving people by hand would be work for the studio.",
            important=False,
            source="ASM-010",
        ),
        assume(
            "The app always says whether a booking went through",
            "Members should never wonder if they have a spot.",
            important=False,
            source="ASM-011",
        ),
        assume(
            "Payments are only tested at first; real money comes before launch",
            "Usual while an app is being built.",
            important=False,
            source="ASM-012",
        ),
        assume(
            "Members get a receipt, and there is a way to give money back",
            "We noticed it while checking the screens: nobody had mentioned it.",
            important=False,
            source="ASM-013",
        ),
    ],
    "left_out": {
        "ASM-003": "How full the screens are: too small to ask about; the Brief says it as typical.",
        "ASM-005": "Mostly phones: the same.",
    },
    "open": [],
    "lookup": [
        "What similar yoga studio apps offer",
        "Which studio apps people in Bengaluru already use",
        "How members pay for packs in India",
        "How people sign in and get messages",
        "Rules about payments and personal data",
    ],
}

BRIEF_SCREENS = [
    brief_page(
        "SCR-001",
        "sign-in",
        "account",
        "Sign in",
        "Enter a mobile number and get a code",
        preview="sign-in",
    ),
    brief_page("SCR-002", "code", "account", "Enter your code", "Type the code from the message"),
    brief_page(
        "SCR-013",
        "language",
        "account",
        "Language",
        "Use the app in English or Kannada",
        preview="language",
    ),
    brief_page(
        "SCR-003",
        "timetable",
        "classes",
        "Weekly timetable",
        "This week's classes by day and time",
        preview="timetable",
    ),
    brief_page(
        "SCR-004",
        "class",
        "classes",
        "Class details",
        "Book a place, or join the waiting list when it is full",
        preview="class",
    ),
    brief_page(
        "SCR-005",
        "bookings",
        "classes",
        "My bookings",
        "See your bookings and cancel in time",
        preview="bookings",
    ),
    brief_page(
        "SCR-006",
        "reminders",
        "classes",
        "Class reminders",
        "Reminders for booked classes and waiting lists",
    ),
    brief_page(
        "SCR-007",
        "packs",
        "packs",
        "Class packs",
        "Compare packs and the monthly unlimited pass",
        preview="packs",
    ),
    brief_page(
        "SCR-008", "pay", "packs", "Pay for a pack", "Pay the studio by UPI or card", preview="pay"
    ),
    brief_page(
        "SCR-009",
        "purchase",
        "packs",
        "Your purchase",
        "See whether the payment went through",
        preview="purchase",
    ),
    brief_page(
        "SCR-010",
        "schedule",
        "studio",
        "Studio schedule",
        "All classes; open one to manage it",
        preview="schedule",
    ),
    brief_page(
        "SCR-011",
        "editor",
        "studio",
        "Class editor",
        "Add a class or change its details",
        preview="editor",
    ),
    brief_page(
        "SCR-012", "attendance", "studio", "Class attendance", "The members booked for a class"
    ),
]

# ---- research -------------------------------------------------------------------------------------

# The run looked into 15 topics. Not shown: T-10 (cancellation rules: it only found trains and airlines, see
# GAPS), T-12 (what a payment record holds) and T-14 (store rules for payments), which only a developer needs.
TOPICS = [
    topic("T-01", "Similar yoga studio apps", "Features"),
    topic("T-04", "How booking a class works", "Features"),
    topic("T-07", "What a timetable shows", "Screens"),
    topic("T-05", "Waiting lists and changes", "Rules"),
    topic("T-06", "How studios handle class packs", "Features"),
    topic("T-03", "What classes cost", "Features"),
    topic("T-08", "Taking UPI and cards", "Payments"),
    topic("T-02", "Sending codes and messages", "Services"),
    topic("T-13", "Personal data rules in India", "Rules"),
    topic("T-09", "Usual screens in yoga apps", "Screens"),
    topic("T-11", "Adding a class to a calendar", "Services"),
    topic("T-15", "Booking and payment screens", "Screens"),
]

FACTS = [
    fact(
        "RI-004",
        "One system runs classes, payments and the member app",
        "Glofox sells gyms and studios a single system: class schedule, memberships, billing, and an app for "
        "members under the studio's own name.",
    ),
    fact(
        "RI-005",
        "An Indian tool gives members and instructors their own apps",
        "Gymatrix, made for India, covers class schedules, members and fees, with one app for students and "
        "another for trainers.",
    ),
    fact(
        "RI-049",
        "Members want to book, cancel and queue without calling",
        "In the busy evening and weekend hours, people should manage a booking themselves and get a "
        "confirmation without anyone at the desk.",
    ),
    fact(
        "RI-058",
        "The next person claims a freed spot",
        "After a cancellation, studio software tells the next person on the list, who takes the spot without a "
        "round of phone calls.",
    ),
    fact(
        "RI-054",
        "What people look for in a timetable",
        "Name, level, start time and instructor should be readable at a glance, with the length and the way to "
        "book close by.",
    ),
    fact(
        "RI-061",
        "A freed spot is offered for a limited time",
        "In Gymflow a studio sets a time window per class: everyone waiting hears about the spot, and the first "
        "to take it has it.",
    ),
    fact(
        "RI-059",
        "Waiting lists keep people informed at each step",
        "Studios write when someone joins the list, moves up, is offered a spot, and when that offer runs out.",
    ),
    fact(
        "RI-034",
        "Staff can add or correct a pack by hand",
        "In Momoyoga the studio opens a member's profile, adds a pass, and can change its credits and its end "
        "date.",
    ),
    fact(
        "RI-075",
        "What a class really costs depends on use",
        "A Bengaluru price guide divides the price of a pass by the classes someone really expects to take, to "
        "compare offers fairly.",
    ),
    fact(
        "RI-164",
        "One payment service covers UPI and cards",
        "Razorpay takes UPI, cards, net banking and wallets, so both ways your members want to pay come "
        "together.",
    ),
    fact(
        "RI-090",
        "Payments in India need a second check",
        "The central bank asks banks for an extra confirmation, and for alerts by SMS and email, on every "
        "payment.",
    ),
    fact(
        "RI-130",
        "Sign-in codes can go out by SMS",
        "Infobip sends one-time codes by text message for other companies' apps, which is what your sign-in "
        "needs.",
    ),
    fact(
        "RI-193",
        "Under 18, a parent has to agree",
        "India's data law treats everyone under 18 as a child and wants a parent's or guardian's consent before "
        "their data is used.",
    ),
    fact(
        "RI-195",
        "The privacy notice can be read in Kannada",
        "Members must be able to read the notice in English or in any of the 22 languages the constitution "
        "lists.",
    ),
    fact(
        "RI-020",
        "Booked classes can go into the phone's calendar",
        "The Yoga Studio app lets people plan one class or a repeating one, and copies it to the calendar on "
        "their phone.",
    ),
    fact(
        "RI-173",
        "Google's calendar is open to other apps",
        "Google documents how an app can work with someone's calendar. The page does not say anything special "
        "about India.",
    ),
    fact(
        "RI-181",
        "Look at the last payment before paying again",
        "When paying stalls, people should first see whether the booking came through and whether the money is "
        "still on its way.",
    ),
    fact(
        "RI-189",
        "Show the cancellation rule before the booking",
        "The rule belongs next to the booking details, so members know it before they confirm.",
    ),
]

ACTIVITIES = [
    search("T-01", "Which apps do yoga studios in India use, and what do they cost?"),
    read("RI-004", "What Glofox offers gyms and studios"),
    read("RI-005", "Yoga studio software made for India"),
    search("T-04", "How does booking a yoga class work, step by step?"),
    read("RI-049", "A guide to booking software for yoga studios"),
    read("RI-058", "How a studio fills a spot after a cancellation"),
    search("T-07", "What does a good weekly class timetable show?"),
    read("RI-054", "How to build a class timetable that works"),
    read("RI-061", "Waiting lists and late cancellations in studio software"),
    search("T-05", "How do studios run a waiting list?"),
    read("RI-059", "Running a waiting list at a fitness studio"),
    search("T-06", "How do studios sell and correct class packs?"),
    read("RI-034", "Setting up passes and credits, step by step"),
    search("T-03", "What do yoga memberships cost in Bengaluru?"),
    read("RI-075", "Yoga class fees in Bengaluru, compared"),
    search("T-08", "Which payment services in India take UPI and cards?"),
    read("RI-164", "A list of payment services in India"),
    read("RI-090", "The central bank's rules for digital payments"),
    search("T-02", "Which services send sign-in codes by SMS in India?"),
    read("RI-130", "A message service's page about sign-in codes"),
    search("T-13", "Which personal data rules apply to a studio's members?"),
    read("RI-193", "A legal guide to data protection in India"),
    read("RI-195", "An explainer of India's data protection act"),
    search("T-09", "Which screens do yoga apps usually have?"),
    read("RI-020", "A yoga app's page about planning classes"),
    search("T-11", "How does an app add a class to someone's calendar?"),
    read("RI-173", "Google's guide to working with its calendar"),
    search("T-15", "What belongs on the booking and payment screens?"),
    read("RI-181", "What a yoga studio's app should tell its members"),
]

CHANGES = [
    change(
        "claim-time",
        "rule",
        "Give the next person on the waiting list a time limit to say yes",
        "Without a limit, a freed spot can stay empty because one person has not seen the message.",
        facts=("RI-058", "RI-061", "RI-059"),
        added="The next person on the waiting list has a set time to take a freed spot; then it goes to the one after.",
    ),
    change(
        "show-rule",
        "screen",
        "Show your 4-hour rule on the class page, before someone books",
        "Members then know what a late cancellation costs, and the studio has fewer arguments.",
        facts=("RI-189",),
        added="Class details says until when a member can cancel, right above the booking button.",
    ),
    change(
        "price-per-class",
        "field",
        "Show the price per class on every pack",
        "It makes packs easy to compare, also with the monthly unlimited pass.",
        facts=("RI-075",),
        added="Every pack shows what one class costs in it.",
    ),
    change(
        "phone-calendar",
        "feature",
        "Put booked classes into the phone's own calendar",
        "Handy, but your reminders already wait for the second version. This can come with them.",
        facts=("RI-020", "RI-173"),
        suggested="leave",
        added="Members can add a booked class to the calendar on their phone.",
    ),
]

# the two disagreements the run reported are about refunds for train tickets
CONFLICTS: list[str] = []
GAPS = [
    "Rules for cancelling: we only found trains and airlines, so your own 4-hour rule stands.",
    "How a monthly unlimited pass is usually limited: nothing we could use, so please decide it yourself.",
    "How Kannada text changes a screen: nothing found, so the plan leaves extra room for longer words.",
]

# ---- the plan -------------------------------------------------------------------------------------

EVERYONE = ["members", "owner", "staff", "instructors"]
OFFLINE = "Shows what was loaded last, and says that it may be out of date."

PLAN = {
    "summary": (
        "One phone app with 16 screens in 4 areas. Members see the week, book a spot and buy packs; the studio "
        "adds and changes classes. Reminders and the attendance list follow in the second version."
    ),
    "apps": [{"id": "app", "name": "Sunrise Yoga", "kind": "phone"}],
    "roles": [
        role("members", "Members", "Book a spot in a class and buy class packs", "ROL-002"),
        role("owner", "Studio owner", "Manage classes and see who is coming", "ROL-003"),
        role("staff", "Studio staff", "Keep the timetable right from day to day", "ROL-004"),
        role(
            "instructors", "Instructors", "See how many people have booked their class", "ROL-005"
        ),
    ],
    "areas": [
        area(
            "classes",
            "app",
            "Classes",
            "See the week, book a spot and keep track of it",
            "MOD-002",
            page(
                "timetable",
                "SCR-003",
                "Weekly timetable",
                "This week's classes by day and time",
                parts=[
                    must("The week", "Days to choose from, with the classes of the chosen day"),
                    must(
                        "Classes",
                        "Time, name and instructor, and whether the class is on or cancelled",
                    ),
                    could("Your own", "Classes you booked, or wait for, are marked"),
                ],
                states={
                    "No classes that day": "Says so and offers the next day that has some.",
                    "Class cancelled": "Stays in the list, marked as cancelled, and cannot be booked.",
                    "No connection": "Shows the last timetable and says that it may be out of date.",
                },
                actions=["Choose a day", "Open a class"],
                research=["Level and length are shown for every class"],
                preview="timetable",
            ),
            page(
                "class",
                "SCR-004",
                "Class details",
                "Everything about one class, and the way to book it",
                parts=[
                    must(
                        "The class",
                        "Day, time, instructor, places left, and whether it is still on",
                    ),
                    must(
                        "Your booking",
                        "Booked or waiting, your place in the line, and whether a credit came back",
                    ),
                    should(
                        "What it costs", "One class from your pack; nothing with the unlimited pass"
                    ),
                ],
                states={
                    "Class is full": "The button changes to joining the waiting list.",
                    "No classes left": "Offers the class packs and comes back here afterwards.",
                    "Class removed": "Says that it no longer exists and leads back to the timetable.",
                    "No connection": "The class can be read, but not booked or cancelled.",
                },
                actions=[
                    "Book my spot",
                    "Join the waiting list",
                    "Cancel my booking",
                    "See my bookings",
                ],
                preview="class",
            ),
            page(
                "bookings",
                "SCR-005",
                "My bookings",
                "Booked classes, waiting lists and cancellations",
                parts=[
                    must(
                        "Your classes",
                        "Class, time and status; for waiting lists also your place in the line",
                    ),
                    must("After cancelling", "Whether the class went back to your pack"),
                ],
                states={
                    "Nothing booked": "Leads to the weekly timetable.",
                    "Only part arrived": "Says what is missing and offers to try again.",
                    "No connection": OFFLINE,
                },
                actions=["Cancel a booking", "Open the class"],
                preview="bookings",
            ),
            page(
                "reminders",
                "SCR-006",
                "Class reminders",
                "Reminders for booked classes and waiting lists",
                later=True,
            ),
        ),
        area(
            "packs",
            "app",
            "Class packs",
            "Compare packs, pay the studio and see the result",
            "MOD-003",
            page(
                "packs",
                "SCR-007",
                "Class packs",
                "Compare packs and the monthly unlimited pass",
                parts=[
                    must(
                        "Packs",
                        "Name, price, number of classes or unlimited, and how long they are valid",
                    ),
                    could(
                        "Price per class", "So a pack is easy to compare with the unlimited pass"
                    ),
                ],
                states={
                    "No packs yet": "Says that the studio has not added any.",
                    "No connection": "Packs can be read, but not bought.",
                },
                actions=["Choose a pack"],
                preview="packs",
            ),
            page(
                "pay",
                "SCR-008",
                "Pay for a pack",
                "Check the amount and pay by UPI or card",
                parts=[
                    must("The pack", "What you buy and the amount"),
                    must("Ways to pay", "UPI and card"),
                    should("Your payment", "Whether it is on its way or did not go through"),
                ],
                states={
                    "Price changed": "Shows the new price; you agree before you pay.",
                    "Payment declined": "Nothing is charged, and you can try another way.",
                    "Payment on its way": "You cannot pay a second time while the first is open.",
                    "No connection": "Paying waits until you are online again.",
                },
                actions=["Pay the studio", "Check my payment"],
                research=["The last payment is checked before a new one starts"],
                preview="pay",
            ),
            page(
                "purchase",
                "SCR-009",
                "Your purchase",
                "Whether the payment went through, and what comes next",
                parts=[
                    must("The result", "Paid, still on its way or not paid, and what happens next"),
                    should("What you bought", "Pack, amount and how you paid"),
                    could("Your classes", "How many you have now, and until when"),
                ],
                states={
                    "Still on its way": "The pack is not ready yet; you can check again.",
                    "Not paid": "Offers to try again or to ask for help.",
                },
                actions=["Book a class", "Check again", "Try again", "Get help"],
                preview="purchase",
            ),
        ),
        area(
            "studio",
            "app",
            "Studio schedule",
            "The studio adds classes and sees how full they are",
            "MOD-004",
            page(
                "schedule",
                "SCR-010",
                "Studio schedule",
                "All classes with their instructor, places and status",
                parts=[
                    must(
                        "Classes",
                        "Title, time, instructor, places, and scheduled, cancelled or completed",
                    ),
                    could(
                        "Fullness", "Full classes and waiting lists stand out without opening them"
                    ),
                ],
                states={
                    "No classes yet": "Offers to add the first one.",
                    "Instructors": "Can look, but not change anything.",
                    "No connection": OFFLINE,
                },
                actions=["Add a class", "Change a class", "See who is coming"],
                preview="schedule",
            ),
            page(
                "editor",
                "SCR-011",
                "Class editor",
                "Add a class or change its time, instructor and places",
                parts=[
                    must("The class", "Title, start, end, instructor and number of places"),
                    should("Status", "Scheduled, cancelled or completed"),
                    could(
                        "Start from an earlier class",
                        "Only the day and the time are left to change",
                    ),
                ],
                states={
                    "Something does not fit": "Named next to the field, for example an end before the start.",
                    "Too few places": "You cannot go below the number of people already booked.",
                    "Changed by someone else": "Shows both versions and lets you choose.",
                },
                actions=["Add class", "Save changes", "Cancel this class", "Mark as completed"],
                preview="editor",
            ),
            page(
                "attendance",
                "SCR-012",
                "Class attendance",
                "Who booked, who came and who did not",
                later=True,
            ),
        ),
        area(
            "account",
            "app",
            "Account",
            "Signing in, language, messages and your own details",
            "MOD-001",
            page(
                "sign-in",
                "SCR-001",
                "Sign in",
                "Enter a mobile number and get a code",
                parts=[
                    must("Mobile number", "The only thing to fill in"),
                    should("How it works", "A code by text message, no password"),
                    should("A problem", "What went wrong, in plain words"),
                ],
                states={
                    "Code sent": "Says where it went and when you can ask for another.",
                    "Too many tries": "Says when you can try again.",
                },
                actions=["Send me a code"],
                preview="sign-in",
            ),
            page(
                "code",
                "SCR-002",
                "Enter your code",
                "Type the code from the message to get in",
                parts=[
                    must("The code", "Six digits"),
                    should("No code yet?", "Where it was sent, and when you can ask for another"),
                ],
                states={
                    "Code too old": "Offers a new one.",
                    "Wrong code": "Says that it does not fit, without saying more.",
                },
                actions=["Continue", "Send a new code", "Change the number"],
            ),
            page(
                "profile",
                "SCR-S001",
                "Profile",
                "Your name and number, and the way to everything else",
                parts=[
                    must("You", "Name, picture and mobile number"),
                    should("More", "Settings, help and your account"),
                ],
                states={"Not saved": "Keeps what you typed and offers to try again."},
                actions=["Change my details", "Sign out"],
                preview="profile",
            ),
            page(
                "settings",
                "SCR-S002",
                "Settings",
                "Language, messages and your account in one place",
                parts=[
                    must("Your choices", "Language and notifications"),
                    should("Account", "Sign out or delete it"),
                ],
                states={"Not saved": "The old choice comes back, with the reason."},
                actions=["Change a setting", "Open account"],
            ),
            page(
                "language",
                "SCR-013",
                "Language",
                "Use the app in English or Kannada",
                parts=[must("Languages", "English and Kannada, each written in its own letters")],
                states={"Not saved": "The old language comes back, with the reason."},
                actions=["Choose a language"],
                preview="language",
            ),
            page(
                "notifications",
                "SCR-S003",
                "Notification settings",
                "Choose which messages the app may send",
                parts=[
                    must("Messages", "Each kind, and whether it is on"),
                    should("This phone", "Whether it allows messages from the app at all"),
                ],
                states={"Turned off on the phone": "Explains it and opens the phone's settings."},
                actions=["Turn a message on or off", "Open phone settings"],
                preview="notifications",
            ),
            page(
                "help",
                "SCR-S004",
                "Help and support",
                "Common questions, and how to reach the studio",
                parts=[
                    must("Questions", "Short answers about booking, packs and paying"),
                    should("The studio", "How to call or write"),
                ],
                states={"No connection": "The answers can still be read."},
                actions=["Contact the studio"],
            ),
            page(
                "delete",
                "SCR-S005",
                "Delete account",
                "See what is removed, then confirm",
                parts=[
                    must(
                        "What goes", "What is deleted, what the law makes us keep, and until when"
                    ),
                    must("Are you sure?", "A last confirmation"),
                ],
                states={"Classes left in a pack": "Says that they are lost, before you confirm."},
                actions=["Delete my account", "Keep my account"],
            ),
        ),
    ],
    "journeys": [
        journey(
            "book",
            "Book a class",
            "Have a spot in a class, without calling the studio",
            ["members"],
            ("Find a class in the week", "timetable"),
            ("Check time, instructor and places", "class"),
            ("Book the spot", "class"),
            ("See it under my bookings", "bookings"),
            exceptions=[
                "The class is full: join the waiting list.",
                "No classes left in the pack: buy one first.",
                "Cancelled less than 4 hours before: the credit is lost.",
                "The connection drops: it only counts as booked once the studio has confirmed it.",
            ],
        ),
        journey(
            "buy",
            "Buy a class pack",
            "Have classes to book with",
            ["members"],
            ("Compare the packs", "packs"),
            ("Pay by UPI or card", "pay"),
            ("See that the pack is ready", "purchase"),
            exceptions=[
                "The payment fails: try again, or pay another way.",
                "The app closes while paying: the last payment is checked before a new one.",
                "The payment takes a while: the pack can be used as soon as the money has arrived.",
            ],
        ),
        journey(
            "run",
            "Run the timetable",
            "Keep the week right for everyone",
            ["owner", "staff"],
            ("Look at the week", "schedule"),
            ("Add a class or open one", "editor"),
            ("Save; members see it at once", "schedule"),
            exceptions=[
                "Fewer places than people already booked: not possible, and the app says why.",
                "A class is cancelled: it stays visible, marked as cancelled.",
            ],
        ),
        journey(
            "check",
            "Check who has booked",
            "Know how many people to expect",
            ["owner", "staff", "instructors"],
            ("Open the studio schedule", "schedule"),
            ("See places, booked and waiting", "schedule"),
            exceptions=["The list of names comes with the second version."],
        ),
    ],
    "data": [
        record(
            "class",
            "Class",
            "One class on the timetable",
            ["Title", "Starts", "Ends", "Instructor", "Places"],
            ["Scheduled", "Cancelled", "Completed"],
        ),
        record(
            "booking",
            "Booking",
            "One member's spot in a class, or place on its waiting list",
            ["Class", "Booked at", "Place in the line", "Cancelled at", "Credit returned"],
            ["Booked", "Waiting", "Cancelled", "Came", "Did not come"],
        ),
        record(
            "pack",
            "Class pack",
            "What the studio sells",
            ["Name", "Number of classes", "Unlimited", "Price", "Months valid"],
            [],
        ),
        record(
            "payment",
            "Payment",
            "One try to pay for a pack",
            ["Pack", "Amount", "UPI or card"],
            ["On its way", "Paid", "Failed"],
        ),
        record(
            "bought",
            "Member's pack",
            "A pack that belongs to a member",
            ["Pack", "Payment", "Classes left", "Valid until"],
            [],
        ),
    ],
    "differences": [
        "Reminders wait for the second version, as you said.",
        "The attendance list waits too. Until then the schedule shows how many people booked, not who.",
        "Five screens were added that the app stores expect: Profile, Settings, Notifications, Help and Delete account.",
        "Instructors can look at the studio schedule, but not change it.",
    ],
    # the run asked 24 questions; these are the ones an owner can and should answer, money first
    "confirm": [
        ("Payment service", "Which payment service should take UPI and cards for the studio?"),
        ("Paying", "A pack can be used only once the money has arrived. Is that right?"),
        ("Prices", "Which packs do you sell, at what price, and how long are they valid?"),
        (
            "Unlimited pass",
            "May a member book as many classes a day as they like with the monthly pass?",
        ),
        (
            "Instructors",
            "At first they see how many people booked, not the names. Is that enough until the second version?",
        ),
        ("Waiting list", "How long does the next person have to take a freed spot?"),
        ("Slow payments", "How long should the app wait before a payment counts as failed?"),
        ("Bookings", "One booking per member and class: may someone also book for a friend?"),
    ],
    "risks": [
        (
            "warning",
            "Payments are only tested in the first build. Nobody can pay for real until a payment service is connected.",
        ),
        ("warning", "The Kannada words need a check by someone who speaks it every day."),
        (
            "note",
            "Research found little about unlimited passes, so that part follows only what you said.",
        ),
        ("note", "Messages on the phone need an extra step with Apple and Google before launch."),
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
            "The app has a privacy policy, and the review team gets an account to try it with.",
            "https://developer.apple.com/app-store/review/guidelines/",
        ),
        (
            "Google",
            "The store page says which data the app collects and why.",
            "https://support.google.com/googleplay/android-developer/answer/10787469",
        ),
        (
            "Google",
            "The app asks before it sends notifications.",
            "https://developer.android.com/develop/ui/views/notifications/notification-permission",
        ),
    ],
    "later": [
        ("Class reminders", "You said they can come in the second version."),
        ("Class attendance", "Until then, the studio schedule shows how many people booked."),
    ],
    "look": {
        "words": ["Calm", "Simple", "Kind"],
        "accent": APP["accent"],
        "note": (
            "Quiet slate blue, round corners and plenty of air. The app speaks like the person at the studio "
            "desk, and never hurries anyone."
        ),
    },
    # the check of a finished plan by a second agent does not run for an app of this size
    "check": {"state": "not_run", "items": []},
}

# The plan is small enough to show the text of every file. The people in its sample data are made up.
TEXTS = ["*"]
