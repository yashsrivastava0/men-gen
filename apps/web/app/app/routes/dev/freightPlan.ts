import { hashOf } from "~/session/hash";
import type {
  Access,
  PlanApp,
  PlanArea,
  PlanData,
  PlanDoc,
  PlanJourney,
  PlanOutline,
  PlanRole,
  PlanScreen,
  ScreenPattern,
} from "~/session/types";

/**
 * A plan as large as they get: a freight company with two phone apps and three web portals, 120 screens.
 * No recorded example is that big, so this one is written by hand, for looking at the map and for tests.
 */

const ROLES: PlanRole[] = [
  { id: "driver", name: "Drivers", goal: "Get the load there and get paid" },
  { id: "owner", name: "Owner-operators", goal: "Keep one truck busy" },
  { id: "carrier", name: "Carrier office", goal: "Keep a small fleet busy" },
  { id: "shipper", name: "Shippers", goal: "Know where the goods are" },
  { id: "warehouse", name: "Warehouse staff", goal: "Load and unload on time" },
  { id: "dispatcher", name: "Dispatchers", goal: "Keep every load moving" },
  { id: "safety", name: "Safety team", goal: "Only legal trucks and rested drivers" },
  { id: "finance", name: "Finance", goal: "Bill right and pay on time" },
  { id: "admin", name: "Administrators", goal: "Give people the right access" },
];

type AreaSource = [name: string, purpose: string, roles: string, screens: string[]];

/** Each screen: name | pattern | purpose. "~" waits for a later version, "+" was added after the research. */
const APPS: [app: PlanApp, areas: AreaSource[]][] = [
  [
    { id: "drive", name: "Driver app", kind: "phone" },
    [
      [
        "Trips",
        "Everything a driver needs from the pick-up to the last signature",
        "driver owner",
        [
          "Today|status|The trip of the day, with the next thing to do on top",
          "My trips|list|Trips ahead and trips done",
          "Trip details|detail|Addresses, times, goods and contacts of one trip",
          "Route|map|The way for this truck, with stops and low bridges",
          "Arrive at a stop|confirmation|Say that you are there; the clock for waiting time starts",
          "Load check|form|Seal number, temperature and photos before leaving",
          "Report a problem|form|A delay, damage or a breakdown, with a photo",
          "Proof of delivery|form|Signature and photos at the last stop",
          "+Rest breaks|status|Hours driven, hours left and the next break",
        ],
      ],
      [
        "Load board",
        "Loads a driver can take",
        "driver owner",
        [
          "Find a load|search|Loads near you, by day, weight and price",
          "Loads on the map|map|The same loads, where they start",
          "Load details|detail|What it is, where it goes and what it pays",
          "Make an offer|form|A price of your own, with a time limit",
          "My offers|list|Offers sent, accepted and turned down",
          "Saved searches|settings|Tell me when a load like this comes up",
        ],
      ],
      [
        "Documents",
        "Papers for the road and for the office",
        "driver owner",
        [
          "My documents|list|Licence, medical card and truck papers, with their end dates",
          "Scan a document|form|Photograph a paper; the page finds its edges",
          "Bill of lading|detail|The paper of this load, ready to show",
          "+Papers for an inspection|list|Everything an officer can ask for, also without a signal",
          "Expiring soon|notifications|What has to be renewed in the next 60 days",
        ],
      ],
      [
        "Pay",
        "What was earned and when it comes",
        "driver owner",
        [
          "Earnings|report|This week, last week and the year",
          "Payout details|detail|One payment and the trips in it",
          "+Get paid today|checkout|Money the same day, for a fee that is shown first",
          "Expenses|form|Fuel, tolls and repairs, with the receipt",
        ],
      ],
      [
        "Account",
        "Who is driving, and how to reach them",
        "driver owner",
        [
          "Sign in|auth|A code by text message",
          "Set up your profile|onboarding|Licence, truck and bank details, step by step",
          "Profile|profile|Name, photo, languages and home base",
          "My truck|detail|Type, weight, height and equipment",
          "Notifications|settings|What may ring at night and what may not",
          "Messages|chat|Dispatch, in one thread per trip",
          "Help|list|Answers, and a person to call",
          "~Refer a driver|form|Invite a colleague and see what became of it",
        ],
      ],
    ],
  ],
  [
    { id: "ship", name: "Shipper app", kind: "phone" },
    [
      [
        "Bookings",
        "From a question about the price to a truck at the door",
        "shipper warehouse",
        [
          "Home|dashboard|What is moving today and what needs an answer",
          "New shipment|form|What, from where, to where and by when",
          "Quote|confirmation|The price, what is in it and how long it holds",
          "Pay or put on account|checkout|Card, transfer or a monthly bill",
          "My shipments|list|Open, delivered and cancelled",
          "Book it again|form|The same lane with a new date",
        ],
      ],
      [
        "Tracking",
        "Where the goods are",
        "shipper warehouse",
        [
          "Live tracking|map|The truck, the stops and the time it arrives",
          "Shipment details|detail|Goods, papers, contacts and every event",
          "Share the tracking|confirmation|A link for the customer that ends by itself",
          "Delivery proof|detail|Signature, photos and temperature",
        ],
      ],
      [
        "Dock",
        "The hour at the warehouse door",
        "warehouse",
        [
          "Dock calendar|calendar|Which truck comes to which door, and when",
          "Check a truck in|form|Number plate, seal and driver",
          "Goods received|form|Count, damage and photos",
        ],
      ],
      [
        "Account",
        "The company and its people",
        "shipper",
        [
          "Sign in|auth|With the company's address",
          "Company profile|profile|Addresses, opening hours and contacts",
          "Team|list|Who may book and who may only look",
          "Invoices|list|Open and paid, to download",
          "Notifications|settings|Which delays are worth a message",
        ],
      ],
    ],
  ],
  [
    { id: "tower", name: "Control tower", kind: "web" },
    [
      [
        "Live map",
        "All trucks at once",
        "dispatcher safety",
        [
          "Live map|map|Every truck with its load, late ones first",
          "Truck on the map|detail|Speed, stops, driver and hours left",
          "Weather and roads|map|Closures and storms on today's routes",
          "+Risk on the route|report|Places where loads were stolen, by hour",
        ],
      ],
      [
        "Loads",
        "From open to delivered",
        "dispatcher",
        [
          "Load board|list|Open loads, the most urgent on top",
          "Plan a load|form|Truck, driver and times, with a check of the hours",
          "Suggested matches|list|Trucks that are close, free and allowed",
          "Load details|detail|Everything about one load, with its history",
          "Split a load|form|Two trucks for one order",
          "Tender a load|form|Offer it to several carriers at once",
          "Week plan|calendar|Loads by day and lane",
        ],
      ],
      [
        "Exceptions",
        "What went wrong and who is on it",
        "dispatcher safety",
        [
          "Open problems|list|Late, damaged, missing papers",
          "One problem|detail|What happened, who was told and what comes next",
          "Call list|list|Who to ring, in which order",
          "New arrival time|form|Tell the shipper and the dock in one step",
          "Claims|list|Damage and loss with their papers",
        ],
      ],
      [
        "Fleet",
        "Trucks, trailers and drivers",
        "dispatcher safety",
        [
          "Trucks|list|Where each one is and when it is due for service",
          "Truck details|detail|Papers, service and past trips",
          "Drivers|list|Free, on the road or resting",
          "Driver details|detail|Licence, hours, trips and notes",
          "Hours of service|report|Who comes close to the limit today",
          "Service calendar|calendar|Workshop dates by truck",
        ],
      ],
      [
        "People and roles",
        "Who may do what",
        "admin",
        [
          "Users|list|Everyone with access, and when they last came",
          "Invite someone|form|An address, a role and an end date",
          "Roles|settings|What each role sees and may change",
          "Record of changes|list|Who changed what, and when",
        ],
      ],
      [
        "Reports",
        "How it is going",
        "dispatcher finance admin",
        [
          "On time|report|Pick-ups and deliveries, by lane and carrier",
          "Empty miles|report|Distance without a load, by truck",
          "Carbon|report|Emissions by shipment, for customers who ask",
          "Export|form|The numbers as a file",
        ],
      ],
    ],
  ],
  [
    { id: "carry", name: "Carrier portal", kind: "web" },
    [
      [
        "Onboarding and compliance",
        "Only carriers with valid papers get a load",
        "carrier safety",
        [
          "Register a carrier|onboarding|Company, licence number and insurance",
          "Insurance and authority|status|What is valid, what is missing",
          "Agreement|confirmation|Read and sign the terms",
          "Bank details|form|Where the money goes, checked by a second person",
          "Safety rating|report|The public rating and what it is made of",
          "+Fraud check|status|Does the company exist, and is it who it says",
        ],
      ],
      [
        "Offers",
        "Loads for this carrier",
        "carrier",
        [
          "Loads for you|search|Lanes you know, trucks you have",
          "Offer details|detail|Times, weight, price and rules",
          "Bids|list|Sent, won and lost",
          "Accept a load|confirmation|Truck and driver, then it is yours",
        ],
      ],
      [
        "Settlements",
        "Getting paid",
        "carrier finance",
        [
          "Settlements|list|Every load with its state of payment",
          "Settlement details|detail|Price, extras and what was taken off",
          "Quick pay|checkout|Two days instead of thirty, with the fee",
          "Tax papers|list|By year, to download",
        ],
      ],
      [
        "Drivers and vehicles",
        "The carrier's own fleet",
        "carrier",
        [
          "Drivers|list|Licence, phone and state",
          "Add a driver|form|They get the driver app by text message",
          "Vehicles|list|Trucks and trailers with their papers",
          "Add a vehicle|form|Number plate, size and insurance",
          "Who drives what|calendar|This week, by truck",
        ],
      ],
    ],
  ],
  [
    { id: "money", name: "Finance desk", kind: "web" },
    [
      [
        "Billing",
        "Invoices to shippers",
        "finance",
        [
          "To bill|list|Delivered loads without an invoice",
          "Invoice|detail|Lines, extras and papers",
          "Send invoices|confirmation|Many at once, after a look",
          "Credit limits|list|How much each shipper may owe",
          "Reminders|settings|When we ask, and how",
          "Match payments|status|Money that came in, and what it was for",
        ],
      ],
      [
        "Payouts",
        "Money to drivers and carriers",
        "finance",
        [
          "Payout run|status|Who gets what on Friday",
          "Payout details|detail|One payment, line by line",
          "Hold a payout|form|With a reason, seen by the carrier",
          "Failed payments|list|Wrong account, closed account",
        ],
      ],
      [
        "Disputes",
        "When the numbers do not agree",
        "finance dispatcher",
        [
          "Open disputes|list|By age and amount",
          "One dispute|chat|Both sides and the papers",
          "Decide|form|Pay, share or refuse, with a reason",
        ],
      ],
      [
        "Reports",
        "For the month and the year",
        "finance admin",
        [
          "Margin|report|By lane, customer and month",
          "Money owed|report|By age, both ways",
          "Month end|status|What is still open before the books close",
          "Tax|report|By state and quarter",
          "~Forecast|report|Next month from booked loads",
          "~Customs files|list|Papers for loads that cross a border",
          "~Fuel tax by state|report|Miles and fuel, state by state",
          "~Partner accounts|settings|Bookkeeping systems that read our numbers",
        ],
      ],
    ],
  ],
];

const PARTS: Partial<Record<ScreenPattern, string[]>> = {
  list: [
    "Search|Finds a name, a number or a place",
    "Filters|By state, day and person",
    "One line per entry|What it is, its state and the next date",
    "Sort by urgency|Late ones first",
  ],
  detail: [
    "Header|Name, state and the one thing to do next",
    "Facts|Times, places, weight and price",
    "Papers|Everything attached, to open and to add",
    "History|Who changed what",
    "Contacts|A tap calls",
  ],
  form: [
    "Fields|Only what is needed here, with examples",
    "Photo|From the camera or the gallery",
    "Check before sending|Says what is missing, at the field",
  ],
  map: [
    "Map|With what matters now on top",
    "List under the map|The same things to read",
    "Follow|Keeps one truck in the middle",
  ],
  dashboard: [
    "Numbers of the day|Three, not ten",
    "Needs an answer|With a button each",
    "On the way|The next arrivals",
  ],
  report: [
    "Chart|With its unit and its period",
    "Table|The same numbers to read",
    "Compare|With the time before",
  ],
  status: [
    "Where it stands|A line with what is done",
    "What is missing|With a way to fix it",
    "History|Every change with its time",
  ],
  chat: ["Messages|Newest at the bottom", "Papers|Shown between the messages", "Who is here|Names and roles"],
};
const ANY_PARTS = [
  "Title|Says where you are",
  "Main part|What this screen is for",
  "Next step|One clear button",
];

const ACTIONS: Partial<Record<ScreenPattern, string[]>> = {
  list: ["Open an entry", "Filter the list", "Search"],
  detail: ["Call the contact", "Add a paper", "Share it"],
  form: ["Send it", "Save it for later"],
  map: ["Open a truck", "Show only late ones"],
  checkout: ["Pay", "Choose another way to pay"],
  confirmation: ["Confirm", "Go back and change it"],
  auth: ["Get a code", "Use another number"],
  report: ["Change the period", "Download the numbers"],
};

const STATES = [
  { name: "Empty", text: "Nothing here yet. It says what will appear and how to start." },
  { name: "Loading", text: "The shape of the page shows at once, the content follows." },
  { name: "Offline", text: "Shows what was there last, with the time, and sends changes later." },
  { name: "No access", text: "Says which role can see this and who to ask." },
];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** `written`: with what each screen holds; without, as the outline names them. */
function outlineOf(written: boolean): PlanOutline {
  const areas: PlanArea[] = [];
  const screens: PlanScreen[] = [];
  for (const [app, list] of APPS)
    for (const [name, purpose, roles, lines] of list) {
      const areaId = `${app.id}.${slug(name)}`;
      const roleIds = roles.split(" ");
      areas.push({ id: areaId, appId: app.id, name, purpose, roleIds });
      for (const line of lines) {
        const [title = "", pattern = "list", about = ""] = line.replace(/^[~+]/, "").split("|");
        const kind = pattern as ScreenPattern;
        const parts = (PARTS[kind] ?? ANY_PARTS).map((part, i) => {
          const [partName = "", text = ""] = part.split("|");
          return { name: partName, text, importance: i < 2 ? "must" : i < 4 ? "should" : "could" } as const;
        });
        screens.push({
          id: `${areaId}.${slug(title)}`,
          areaId,
          name: title,
          purpose: `${about}.`,
          pattern: kind,
          roleIds,
          release: line.startsWith("~") ? "later" : "first",
          featureIds: [featureOf(areaId, title)],
          ...(written ? { parts, states: STATES, actions: ACTIONS[kind] ?? ["Go on", "Go back"] } : {}),
          ...(written && line.startsWith("+")
            ? {
                fromResearch: [
                  "Three of the five apps we looked at have it, and drivers ask for it in reviews.",
                ],
              }
            : {}),
        });
      }
    }
  return { apps: APPS.map(([app]) => app), roles: ROLES, areas, screens, journeys: JOURNEYS };
}

const JOURNEYS: PlanJourney[] = [
  {
    id: "deliver",
    name: "Drive a load from A to B",
    goal: "The goods arrive and the papers are right the first time",
    roleIds: ["driver", "owner"],
    steps: [
      { text: "Opens the app and sees the trip of the day.", screenId: "drive.trips.today" },
      { text: "Reads the addresses and the times.", screenId: "drive.trips.trip-details" },
      { text: "Follows the route for this truck.", screenId: "drive.trips.route" },
      { text: "Arrives; the waiting time starts to count.", screenId: "drive.trips.arrive-at-a-stop" },
      { text: "Notes the seal and takes photos.", screenId: "drive.trips.load-check" },
      { text: "Hands the goods over at the ramp." },
      { text: "Gets a signature.", screenId: "drive.trips.proof-of-delivery" },
      { text: "Sees what the trip pays.", screenId: "drive.pay.earnings" },
    ],
    exceptions: [
      "No signal at the ramp: the signature is kept and sent later.",
      "Goods are damaged: a photo and a note go to dispatch at once.",
    ],
  },
  {
    id: "book",
    name: "Book a truck",
    goal: "A price within a minute, a truck within the hour",
    roleIds: ["shipper"],
    steps: [
      { text: "Says what has to go where.", screenId: "ship.bookings.new-shipment" },
      { text: "Sees the price and what is in it.", screenId: "ship.bookings.quote" },
      { text: "Pays or puts it on the account.", screenId: "ship.bookings.pay-or-put-on-account" },
      { text: "Dispatch plans the load.", screenId: "tower.loads.plan-a-load" },
      { text: "Watches the truck come.", screenId: "ship.tracking.live-tracking" },
      { text: "Opens the proof of delivery.", screenId: "ship.tracking.delivery-proof" },
    ],
    exceptions: ["Nobody takes the load: dispatch calls and offers another day."],
  },
  {
    id: "late",
    name: "Deal with a late truck",
    goal: "The customer hears it from us first",
    roleIds: ["dispatcher"],
    steps: [
      { text: "The map shows a truck that will be late.", screenId: "tower.live-map.live-map" },
      { text: "Opens the problem.", screenId: "tower.exceptions.one-problem" },
      { text: "Writes to the driver.", screenId: "drive.account.messages" },
      {
        text: "Sends the new time to the shipper and the dock.",
        screenId: "tower.exceptions.new-arrival-time",
      },
      { text: "The dock moves the slot.", screenId: "ship.dock.dock-calendar" },
    ],
  },
  {
    id: "carrier",
    name: "Bring a new carrier on",
    goal: "From the first form to the first load in a day",
    roleIds: ["carrier", "safety"],
    steps: [
      { text: "Registers the company.", screenId: "carry.onboarding-and-compliance.register-a-carrier" },
      { text: "We check that it is who it says.", screenId: "carry.onboarding-and-compliance.fraud-check" },
      { text: "Adds the insurance.", screenId: "carry.onboarding-and-compliance.insurance-and-authority" },
      { text: "Signs the agreement.", screenId: "carry.onboarding-and-compliance.agreement" },
      { text: "Adds drivers and trucks.", screenId: "carry.drivers-and-vehicles.add-a-driver" },
      { text: "Takes the first load.", screenId: "carry.offers.accept-a-load" },
    ],
  },
  {
    id: "money",
    name: "Bill a load and pay for it",
    goal: "Nothing delivered stays unbilled",
    roleIds: ["finance"],
    steps: [
      { text: "Finds the delivered loads.", screenId: "money.billing.to-bill" },
      { text: "Checks the lines.", screenId: "money.billing.invoice" },
      { text: "Sends the invoices.", screenId: "money.billing.send-invoices" },
      { text: "Matches the money that came in.", screenId: "money.billing.match-payments" },
      { text: "Starts the payout to carriers.", screenId: "money.payouts.payout-run" },
    ],
  },
];

const DATA: PlanData[] = [
  {
    id: "load",
    name: "Load",
    plain: "Something that has to go from one place to another.",
    fields: ["What it is", "Weight", "Pick-up", "Delivery", "Price", "Rules"],
    states: ["Open", "Offered", "Planned", "On the way", "Delivered", "Billed"],
  },
  {
    id: "trip",
    name: "Trip",
    plain: "One truck and one driver, with one or more loads.",
    fields: ["Driver", "Truck", "Stops", "Hours left"],
    states: ["Planned", "Started", "At a stop", "Finished"],
  },
  {
    id: "carrier",
    name: "Carrier",
    plain: "A company that drives for us.",
    fields: ["Licence number", "Insurance", "Safety rating", "Bank details"],
    states: ["Registered", "Checked", "Active", "On hold"],
  },
  {
    id: "invoice",
    name: "Invoice",
    plain: "What a shipper owes for one or more loads.",
    fields: ["Loads", "Extras", "Due date"],
    states: ["Draft", "Sent", "Paid", "Overdue"],
  },
  {
    id: "paper",
    name: "Document",
    plain: "A paper with an end date: a licence, an insurance, a bill of lading.",
    fields: ["Kind", "Belongs to", "Valid until", "Photo"],
    states: ["Missing", "Uploaded", "Checked", "Expired"],
  },
];

/** What an area offers as one thing that can wait; screens marked "~" have features of their own. */
const featureOf = (areaId: string, title: string) =>
  outlineLater.has(title) ? `f.${slug(title)}` : `f.${areaId}`;

const outlineLater = new Set(
  APPS.flatMap(([, areas]) => areas.flatMap(([, , , lines]) => lines))
    .filter((line) => line.startsWith("~"))
    .map((line) => line.slice(1).split("|")[0] ?? ""),
);

/** The outline as it is first known: names and places, nothing written yet. */
export const freightOutline = (): PlanOutline => outlineOf(false);

export function freightReleases() {
  const outline = outlineOf(false);
  const appName = new Map(outline.apps.map((a) => [a.id, a.name]));
  const area = (id: string) => {
    const a = outline.areas.find((x) => x.id === id);
    return { id: `f.${id}`, name: a ? `${a.name} (${appName.get(a.appId)})` : id };
  };
  const waits = [
    ["f.refer-a-driver", "Refer a driver", "Nobody asked for it in the interview."],
    ["f.forecast", "Forecast", "It needs a year of your own numbers first."],
    ["f.customs-files", "Customs files", "You said that loads across the border come next year."],
    ["f.fuel-tax-by-state", "Fuel tax by state", "Your bookkeeper does it today, four times a year."],
    ["f.partner-accounts", "Partner accounts", "It depends on which bookkeeping system you choose."],
    [
      "f.ship.dock",
      "Dock (Shipper app)",
      "It only helps when the warehouses use it too, and two of five would.",
    ],
    [
      "f.money.disputes",
      "Disputes (Finance desk)",
      "Fewer than ten a month: the message thread is enough at first.",
    ],
  ] as const;
  const later = waits.map(([id, name, why]) => ({
    id: id as string,
    name: name as string,
    why: why as string,
  }));
  const waiting = new Set(later.map((f) => f.id));
  return { first: outline.areas.map((a) => area(a.id)).filter((f) => !waiting.has(f.id)), later };
}

const about = (n: number, text: string) => ({ id: `c${n}`, about: "", text });

export function freightPlan(version = 1): PlanDoc {
  const outline = outlineOf(true);
  const access = outline.areas.map((a) => ({
    areaId: a.id,
    levels: ROLES.map((r): Access => {
      if (a.roleIds.includes(r.id)) return "full";
      return r.id === "admin" || (r.id === "dispatcher" && a.appId !== "money") ? "some" : "none";
    }),
  }));
  const plan = {
    ...outline,
    version,
    summary: "Two phone apps and three web portals for loads, carriers and money.",
    data: DATA,
    access,
    differences: [
      "The dock calendar is part of the shipper app and not an app of its own: warehouse staff asked for one sign-in.",
      "Drivers see their hours on the first screen. The Brief had them under Account.",
      "Carriers sign the agreement before they see prices, because our insurance asks for it.",
    ],
    confirm: [
      about(
        1,
        "Drivers get paid on Fridays. Same-day pay costs them 1.5 %, and they see it before they say yes.",
      ),
      about(
        2,
        "A carrier without valid insurance cannot take a load, also when the insurance ends tomorrow.",
      ),
      about(3, "Waiting time at a stop is free for the first two hours and 60 dollars an hour after that."),
      about(4, "Shippers can cancel without a fee until the truck is on its way."),
      about(5, "The place of a truck is kept for 90 days, then only the route stays."),
      about(6, "Dispatch may change a price by 10 % on its own; more needs Finance."),
      ...Array.from({ length: 28 }, (_, i) =>
        about(
          7 + i,
          `Rule ${i + 1} for ${outline.areas[i % outline.areas.length]?.name.toLowerCase()}: the usual choice for freight companies of your size.`,
        ),
      ),
    ],
    risks: [
      {
        text: "Following drivers in the background needs a good reason in both app stores. We say why on the first screen that asks.",
        level: "warning",
      },
      {
        text: "Hours of service come from a device in the truck. Which one your carriers use decides how long this takes.",
        level: "blocker",
      },
      {
        text: "Map prices grow with the number of trucks: about 0.4 cents for every place we show.",
        level: "note",
      },
    ],
    storeRules: [
      {
        store: "App Store",
        text: "Say in plain words why the app follows the driver when it is closed.",
        url: "https://developer.apple.com/app-store/review/guidelines/",
      },
      {
        store: "Google Play",
        text: "Following in the background needs a short film that shows what it is for.",
        url: "https://support.google.com/googleplay/android-developer/",
      },
    ],
    later: [
      { name: "Refer a driver", why: "Nobody asked for it in the interview." },
      { name: "Forecast", why: "It needs a year of your own numbers first." },
      { name: "Customs files", why: "Loads across the border come next year." },
      { name: "Fuel tax by state" },
      { name: "Partner accounts" },
    ],
    added: [
      { id: "r1", text: "Same-day pay for drivers. Four of five apps offer it." },
      {
        id: "r2",
        text: "A fraud check for new carriers. Stolen company names are the most common trick in freight.",
      },
      { id: "r3", text: "Papers for an inspection that open without a signal." },
      { id: "r4", text: "Rest breaks on the first screen." },
    ],
    notes: [],
    look: { words: ["calm", "clear at night"], accent: "#2563a8" },
    check: {
      state: "needs_you",
      items: [
        {
          id: "v1",
          text: "Two screens say how long a price holds, and they do not agree: 30 minutes in the shipper app, one hour at dispatch.",
          where: "Quote",
          blocking: true,
        },
        {
          id: "v2",
          text: "Nobody can see the claims of a carrier that was put on hold.",
          where: "Claims",
          blocking: false,
        },
      ],
    },
    files: [
      { path: "README.md", size: 900 },
      { path: "plan/overview.md", size: 2100 },
      { path: "plan/roles.md", size: 1400 },
      ...outline.areas.flatMap((a) => [
        { path: `screens/${a.appId}/${slug(a.name)}/area.md`, size: 700 },
        ...outline.screens
          .filter((s) => s.areaId === a.id)
          .map((s) => ({
            path: `screens/${a.appId}/${slug(a.name)}/${slug(s.name)}.md`,
            size: 600 + s.name.length * 40,
          })),
      ]),
      ...outline.journeys.map((j) => ({ path: `journeys/${slug(j.name)}.md`, size: 800 })),
      ...DATA.map((d) => ({ path: `data/${slug(d.name)}.md`, size: 500 })),
    ],
  } satisfies Omit<PlanDoc, "hash">;
  return { ...plan, hash: hashOf(plan) };
}
