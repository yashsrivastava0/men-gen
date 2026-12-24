import type { RecordedSoFar } from "~/demo/recordings/types";
import type { Card, CardType, SizeId, UnderstoodItem } from "~/session/types";

/**
 * For /dev/questions only: the kinds of questions no recording has (a look, a yes or no, a form, a
 * file), and the longest ones our agents really asked (docs/compass/research-inputs).
 */
export interface QuestionSet {
  size: SizeId;
  about: number;
  answered: number;
  idea: string;
  understood: UnderstoodItem[];
  unclear: string[];
  groups: { title: string; cards: Card[] }[];
  soFar: RecordedSoFar[];
}

const card = (id: string, type: CardType, question: string, rest: Partial<Card> = {}): Card => ({
  id,
  type,
  question,
  options: [],
  allowOther: true,
  allowDecide: true,
  allowSkip: true,
  ...rest,
});

/** "Label – explanation" lines, as short as the content below allows. */
const options = (lines: string[]) =>
  lines.map((line, i) => {
    const [label = "", description] = line.split(" – ");
    return { id: `o${i + 1}`, label, ...(description ? { description } : {}) };
  });

const line = (id: string, label: string, value: string | string[], after = "idea"): RecordedSoFar => ({
  id,
  label,
  value,
  source: "you",
  after,
});

const told = (what: string, who: string, where: string, name: string): UnderstoodItem[] => [
  { id: "what", label: "What it does", value: what, source: "you" },
  { id: "for", label: "Who it is for", value: who, source: "you" },
  { id: "where", label: "Where", value: where, source: "you" },
  { id: "name", label: "Working name", value: name, source: "assumed" },
];

const FREIGHT = {
  idea: "TruckSetu books full truck loads for companies in Maharashtra and Gujarat. Customers book and follow their loads, dispatch assigns trucks, drivers upload proof of delivery and finance sends the invoices.",
  understood: told(
    "Companies book trucks and follow their loads; drivers prove each delivery",
    "Customer companies, dispatch, drivers and finance",
    "Maharashtra and Gujarat",
    "TruckSetu",
  ),
  unclear: ["Who may see which loads", "Which services it connects to", "What people pay for"],
};

const KINDS: QuestionSet = {
  size: "medium",
  about: 12,
  answered: 0,
  idea: "A market where farmers around Nashik sell vegetables and grapes in bulk to restaurants and shops.",
  understood: told(
    "Farmers sell vegetables and grapes in bulk; a local partner delivers",
    "Farmers, restaurants, small grocery shops and drivers",
    "Around Nashik",
    "Nashik Produce Market",
  ),
  unclear: ["How it should look", "Whether you have a logo"],
  groups: [
    {
      title: "How it looks",
      cards: [
        card("look", "look", "Which look fits your market best?", {
          why: "Every screen will follow it. You can change it later.",
          options: [
            {
              id: "field",
              label: "Fresh",
              description: "Green, round, airy",
              look: { accent: "#2f7a3b", round: 2, density: "calm" },
            },
            {
              id: "ledger",
              label: "Ledger",
              description: "Blue, sharp, full",
              look: { accent: "#1f4fa3", round: 0, density: "full" },
            },
            {
              id: "night",
              label: "Night market",
              description: "Dark with amber",
              look: { accent: "#f0a63a", onAccent: "#231501", round: 1, density: "balanced", dark: true },
            },
          ],
        }),
        card("logo", "file", "Do you have a logo, colours or brand files for the app?", {
          why: "Existing brand materials can guide how the screens look.",
          allowOther: false,
        }),
      ],
    },
    {
      title: "Selling and paying",
      cards: [
        card("cash", "confirm", "Should buyers be able to pay in cash when it arrives?", {
          why: "Cash needs a way to record who paid the driver.",
          options: options(["Yes", "No"]),
          allowOther: false,
        }),
        card("where", "form", "Where will people use it?", {
          why: "Places change which services and habits matter.",
          fields: [
            { id: "country", label: "Country", placeholder: "India" },
            { id: "places", label: "Cities or area", placeholder: "Nashik, Pune" },
            { id: "languages", label: "Languages", placeholder: "Marathi, Hindi, English" },
          ],
          allowOther: false,
        }),
        card("minimum", "choose_one", "What is the smallest order you would deliver?", {
          why: "It decides what the cart lets people send.",
          options: options(["5 kg", "10 kg", "25 kg"]).map((o, i) =>
            i === 1 ? { ...o, suggested: true, reason: "Most markets like yours start here" } : o,
          ),
          decideAs: "10 kg",
        }),
        card("matters", "rank", "What matters most in the first version?", {
          options: options(["Listing produce", "Ordering in bulk", "Paying online", "Following a delivery"]),
          decideAs: "Listing produce, Ordering in bulk, Paying online, Following a delivery",
        }),
      ],
    },
  ],
  soFar: [
    line("name", "Working name", "Nashik Produce Market"),
    line("can", "People can", ["List produce", "Order in bulk", "Pay online"]),
    line("look", "It looks", "Fresh", "look"),
    line("logo", "Your brand", "A logo", "logo"),
    line("cash", "Cash", "Yes, on delivery", "cash"),
    line("where", "Where", "Nashik and Pune", "where"),
    line("minimum", "Smallest order", "10 kg", "minimum"),
    line("first", "First version", "Listing, ordering, paying", "matters"),
  ],
};

const LONG: QuestionSet = {
  ...FREIGHT,
  size: "large",
  about: 25,
  answered: 11,
  groups: [
    {
      title: "Access and connected services",
      cards: [
        card(
          "sign-in",
          "open",
          "Which sign-in should customers, restaurant staff, delivery agents and admins use: phone and code, email and password, or an admin-created account?",
          {
            why: "You named these sign-in methods; we need to know which roles use each one.",
            examples: [
              "Customers: phone and code; staff: admin-created",
              "All roles: phone and code",
              "Admins: email and password; agents: admin-created",
            ],
            decideAs: "Customers: phone and code; staff: admin-created",
          },
        ),
        card("outcome", "rank", "For TruckSetu’s first version, which outcome matters most?", {
          why: "This will help focus the first release on what matters most.",
          options: options([
            "Customer load booking and tracking – Customers can book loads and follow their trips.",
            "Faster load assignment – Reduce the time dispatchers spend matching trucks and drivers.",
            "Trip updates and delivery proof – Drivers record trip progress and upload delivery proof.",
            "Invoices and payments – Finance manages customer invoices and payments.",
            "Less time on admin",
            "Customers see only their own bookings",
            "Drivers see only their own trips",
            "Data stays in India",
          ]),
          decideAs:
            "Customer load booking and tracking, Trip updates and delivery proof, Invoices and payments",
        }),
        card(
          "services",
          "pick_many",
          "Which services already named for TruckSetu should connect to bookings, trips, billing, or accounting?",
          {
            why: "This helps distinguish required working connections from features that may be handled manually.",
            options: options([
              "GPS telematics – Live truck location",
              "FASTag – Toll data for trips",
              "E-way bill portal – E-way bill validity and records",
              "GST e-invoice portal – GST invoicing",
              "Payment gateway – UPI and card payments",
              "SMS and WhatsApp – Notifications to users",
              "Tally – Accounting exports",
            ]),
            decideAs: "GPS telematics, E-way bill portal, Payment gateway, SMS and WhatsApp",
          },
        ),
        card(
          "accounts",
          "choose_one",
          "For TruckSetu, should people have individual accounts, share a business account, or have accounts created by an admin?",
          {
            why: "This determines how customer companies and TruckSetu teams manage access.",
            options: options([
              "Individual accounts – Each person signs in separately",
              "Shared business accounts – People use a company account",
              "Admin-created accounts – An admin sets up each user",
            ]),
          },
        ),
        card(
          "proof",
          "choose_one",
          "Load assign hone ke baad, delivery complete maan-ne ke liye kya hona chahiye?",
          {
            language: "hi-Latn",
            why: "Isse pata chalega ki dispatch aur delivery proof ka flow kiske control mein rahega.",
            options: options([
              "Office assigns; driver confirms delivery – Dispatcher assigns the truck, and the driver provides delivery proof.",
              "Customer assigns; driver updates status",
              "Truck owner assigns; office checks proof – The fleet owner assigns the driver, and office staff verify delivery proof.",
            ]),
          },
        ),
        card("pay", "open", "How do guests pay?", {
          examples: ["Card or phone wallet, at the table", "At the counter"],
        }),
      ],
    },
  ],
  soFar: [
    line("name", "Working name", "TruckSetu"),
    line("does", "It does", ["Load booking", "Truck assignment", "Delivery proof", "Invoices"]),
    line("for", "For", "Customer companies, dispatch, drivers and finance"),
    line("area", "Where", "Maharashtra and Gujarat, with two offices"),
    line("apps", "Apps", "A web portal for the office, a phone app for drivers"),
    line("languages", "Languages", "English, Hindi and Marathi"),
    line("earns", "It earns", "A price per load, monthly contracts for regulars"),
    line("trucks", "Trucks", "Own trucks and partner fleets"),
    line("trips", "Trips", "About 120 a day, up to 300 in season"),
    line("offline", "Without signal", "Drivers keep working, it sends later"),
    line("documents", "Documents", "E-way bill, LR copy, proof of delivery"),
    line("sign-in", "Signing in", "Phone and code; staff by an admin", "sign-in"),
    line("first", "Matters most", "Booking and tracking", "outcome"),
    line("services", "Connects to", "GPS, e-way bills, payments", "services"),
    line("accounts", "Accounts", "Each person their own", "accounts"),
    line("proof", "Done when", "The driver uploads the proof", "proof"),
    line("pay", "Paying", "UPI or bank transfer", "pay"),
    line("rules", "Rules", "Data stays in India", "later"),
    line("reports", "Reports", "Daily, for each customer", "later"),
    line("start", "First version", "Ten customers, forty drivers", "later"),
  ],
};

export const SETS: Record<string, QuestionSet> = { kinds: KINDS, long: LONG };
