import type { PlanDoc } from "../types";
import { count } from "../wording";
import { capital, type Json, number, rows, text, texts } from "./json";

/*
 * Spec explains itself in the words of builders ("in feature depends on later fleet management"). The page
 * speaks to a person who has an idea and no use for those. Here every sentence Spec makes by its own code
 * gets plain words; one we do not know is counted in a general line, and its own words stay behind "Details".
 */

/** Our agents have names only among themselves. */
export const nameless = (line: string): string => line.replace(/\bCompass\b/g, "the Brief");

/** A sentence about the plan that a person can read once a few words are changed. */
export const plainly = (line: string): string =>
  capital(
    nameless(line)
      .replace(/\b(first|later)[- ]release(s?)\b/gi, "$1 version$2")
      .replace(/\bin one release\b/gi, "in one version")
      .replace(/\b(t)he front end builds\b/gi, "building starts")
      .replace(/\b(t)he front end\b/gi, "$1he build")
      .replace(/\b(t)(his|he) spec(ification)?\b/gi, "$1$2 plan")
      .replace(/ \(assumed\)/g, ""),
  );

const LANGUAGES = new Intl.DisplayNames(["en"], { type: "language" });
/** "en, hi and mr" → "English, Hindi and Marathi". */
const languages = (codes: string): string =>
  codes.replace(/\b[a-z]{2,3}(-[A-Z][A-Za-z]+)?\b/g, (code) => {
    if (code === "and") return code;
    try {
      return LANGUAGES.of(code) ?? code;
    } catch {
      return code;
    }
  });

/** These are counted right below the summary, where a person can open them. */
const COUNTED_BELOW =
  / ?\b\d+ (?:checks found a problem|things? needs? your confirmation|parts rest on an assumption)[^.]*\./g;

export const summaryOf = (line: string): string =>
  plainly(line.replace(COUNTED_BELOW, "").trim())
    .replace(/\bIt speaks ([^.]+)\./, (_, codes: string) => `It speaks ${languages(codes)}.`)
    .replace(/\b1 journeys are\b/g, "1 journey is")
    .replace(/\b1 more screens wait\b/g, "1 more screen waits")
    .replace(/\bcovers 1 features\b/g, "covers 1 feature");

// ---- what waits, and why ------------------------------------------------------------------------------

const WAITS: Record<string, string> = {
  "you moved its feature to later": "You put it off.",
  "its app would pass the screen limit": "The app would get more screens than a first version should have.",
  "Compass did not put it in the first release and no first-release journey needs it":
    "The Brief keeps it for later, and nothing in the first version needs it.",
  "it is not in the first release": "It is not in the first version.",
};

/** The view writes the reasons with a capital now and then. */
export function whyItWaits(line: string): string {
  const known = Object.entries(WAITS).find(([said]) => said.toLowerCase() === line.toLowerCase());
  return known ? known[1] : plainly(line);
}

// ---- checks that are still open -----------------------------------------------------------------------

/** The checks a person can picture, by the numbers Spec gives them; the first that fits counts. */
const CHECKS: readonly [codes: string, when: RegExp | null, words: string][] = [
  ["V-05", /names action/, "A step of a journey needs a button that its screen does not have yet"],
  ["V-05 V-44", null, "A journey is not written to its end yet"],
  ["V-04", null, "No way leads to this screen yet"],
  ["V-03 V-06 V-07 V-27 V-30 B-24", null, "A part of this leads to something that is not in the plan"],
  ["V-08", null, "It is not settled yet who may see or do this"],
  ["V-09 V-10 V-11", null, "What the app keeps about this is not complete"],
  ["V-13", null, "It is not said yet what this screen shows when it is empty or something fails"],
  ["V-14 V-22", null, "Some words are missing here"],
  ["V-16", null, "This may need more than the builder can do"],
  ["V-19", /without a screen/, "This has no screen yet"],
  ["V-19", null, "It is not clear what this screen is there for"],
  [
    "V-28",
    /depends on|only for later/,
    "This is in the first version but needs something that waits for later",
  ],
  ["V-28", /cap of/, "This app has more screens than a first version should have"],
  ["V-28", null, "This was put off without a reason you have seen"],
  ["V-29", null, "This has no screen of its own yet"],
  ["V-17 V-33 V-36 V-45", null, "This comes from the web, and the plan does not say from which finding"],
  ["V-35", null, "It is not said yet what happens when a service does not answer"],
  ["V-37", null, "This asks for something a phone cannot do"],
  ["V-40", null, "It is not written yet when this counts as done"],
];
const OTHER = "Some of our own checks of the plan's files are still open";

/** So many places are named; more are a number. */
const NAMED = 3;

function placed(words: string, places: readonly string[]): string {
  const names = [...new Set(places.filter(Boolean))];
  if (names.length === 0) return `${words}.`;
  const more = names.length - NAMED;
  // one more name is shorter than "and 1 more"
  const shown = more > 1 ? names.slice(0, NAMED) : names;
  const last = shown.at(-1) ?? "";
  if (more > 1) return `${words}: ${shown.join(", ")} and ${more} more.`;
  return `${words}: ${shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${last}` : last}.`;
}

/** Each kind of problem once, with where it is, and all of them in Spec's words. */
export function checksInWords(sent: unknown, total: unknown): { texts: string[]; details: string[] } {
  const groups = new Map<string, string[]>();
  const details = new Set<string>();
  for (const check of rows(sent)) {
    const code = text(check.code);
    const why = text(check.why);
    const where = capital(text(check.where));
    const known = CHECKS.find(
      ([codes, when]) => codes.split(" ").includes(code) && (when?.test(why) ?? true),
    );
    const words = known?.[2] ?? OTHER;
    // where a file of the plan is broken says nothing to a person
    groups.set(words, [...(groups.get(words) ?? []), ...(known ? [where] : [])]);
    details.add([where, why].filter(Boolean).join(": "));
  }
  const listed = rows(sent).length;
  const more = (number(total) ?? listed) - listed;
  if (more > 0) details.add(`and ${more} more`);
  // what we cannot say better comes last
  const last = [...groups].sort(([a], [b]) => Number(a === OTHER) - Number(b === OTHER));
  return { texts: last.map(([words, places]) => placed(words, places)), details: [...details] };
}

// ---- what is not as in the Brief ----------------------------------------------------------------------

type Says = (...parts: string[]) => string;
const DIFFERENCES: readonly [RegExp, Says][] = [
  [
    /^Changed: payments are needed in the first release because/,
    () =>
      "People pay inside the app, but the Brief leaves the real payment service for later. Until then a stand-in takes its place.",
  ],
  [
    /^Added: \d+ screens the app stores or sign-in require: (.+?)\.$/,
    (list) => `Added, because signing in or the app stores need them: ${list}.`,
  ],
  [
    /^Added: the structure was missing a screen, (.+?)\.$/,
    (name) => `Added: ${capital(name)}. The Brief did not have this screen.`,
  ],
  [
    /^Added: similar apps usually have (.+?)(?: \([^()]*\))?\.$/,
    (name) => `Added: ${name}. Similar apps usually have it.`,
  ],
  [
    /^Merged: two screens became one, (.+) now covers both \(.*\)\.$/,
    (name) => `Two screens became one: ${capital(name)}.`,
  ],
  [
    /^Split: (.+?): named like an app/,
    (name) => `${capital(name)} is a kind of user and also an app of its own.`,
  ],
  [
    /^\w+: (.+?) looks like a role name but owns screens/,
    (name) => `${capital(name)} stays an app, because it has screens of its own.`,
  ],
  [
    /^Dropped: (.+?) (?:is junk|is an app label|is not an app)/,
    (name) => `Left out: ${capital(name)}. It is not a kind of user or an app.`,
  ],
  [
    /^Changed: (.+?): no app is named for it/,
    (name) => `The Brief does not say which app is for ${name}, so every app is.`,
  ],
  [
    /^(?:Phased|Deferred): (.+?) comes in a later release because you chose/,
    (name) => `Later: ${capital(name)}. You put it off.`,
  ],
  [
    /^(?:Phased|Deferred): (.+?) comes in a later release because an app would pass/,
    (name) => `Later: ${capital(name)}. The app would get more screens than a first version should have.`,
  ],
  [
    /^(?:Phased|Deferred): (.+?) comes in a later release because /,
    (name) => `Later: ${capital(name)}. It is not in the first version you approved.`,
  ],
  [
    /^Pulled in: (.+?) moved into the first release because (.+)$/,
    (name, why) =>
      `In the first version after all: ${capital(name)}, because ${plainly(why).charAt(0).toLowerCase()}${plainly(why).slice(1)}`,
  ],
  [
    /^Changed: \S* ?'?(.+?)'? binds .+, which .+ may not see/,
    (name) => `Fewer people see ${name}: it shows something that is not for everybody.`,
  ],
];
const LINK = /^Added link: .+ -> (.+?) \(/;
const MORE = /^\.\.\. and (\d+) more of the same kind$/;
/** Signs that a line was written for a builder. */
const FOR_BUILDERS =
  /->|_|\b[A-Z]{2,4}-[A-Z]?\d+|\b(assumed|node|nodes|edge|entity|operation|operations|vocabulary|pattern|typed|flow \w+ step|drafted|gated)\b/;

export function differencesInWords(sent: unknown): { lines: string[]; details: string[] } {
  const lines: string[] = [];
  const reached: string[] = [];
  const details: string[] = [];
  let more = 0;
  for (const line of texts(sent)) {
    const link = LINK.exec(line)?.[1];
    if (link) {
      reached.push(capital(link));
      continue;
    }
    const rest = MORE.exec(line)?.[1];
    if (rest) {
      more += Number(rest);
      continue;
    }
    const known = DIFFERENCES.find(([when]) => when.test(line));
    if (known) lines.push(known[1](...(known[0].exec(line) ?? []).slice(1)));
    else if (FOR_BUILDERS.test(line)) details.push(line);
    else lines.push(plainly(line.replace(/^Changed: /, "")));
  }
  if (reached.length > 0) lines.push(placed("Nothing led to these screens, so they got a way in", reached));
  const open = details.length + more;
  if (open > 0)
    lines.push(`${count(open, "smaller difference")} ${open === 1 ? "is" : "are"} not told one by one.`);
  return { lines: [...new Set(lines)], details };
}

// ---- what can go wrong --------------------------------------------------------------------------------

/** Null: said better somewhere else on the page. */
const RISKS: readonly [RegExp, ((...parts: string[]) => string) | null][] = [
  // the check above the button has them one by one, and so has the list to confirm
  [/^\d+ checks found a problem/, null],
  [/^\d+ things need your confirmation/, null],
  [/^\d+ problems the independent check found/, null],
  [
    /^(\d+) checks found something worth a look/,
    (n) =>
      `${count(Number(n), "smaller point")} can still be better. ${n === "1" ? "It is" : "They are"} listed in the files of the plan.`,
  ],
  [
    /^(\d+) capability needs extra setup/,
    (n) =>
      `${count(Number(n), "feature")} ${n === "1" ? "needs" : "need"} extra setup, or a closer look by the app stores.`,
  ],
  [
    /^(\d+) capability cannot be built/,
    (n) => `${count(Number(n), "feature")} cannot be built with what we have today.`,
  ],
  [
    /^(\d+) parts could not be fully repaired/,
    (n) => `${count(Number(n), "part")} of the plan could not be finished as well as the rest.`,
  ],
  [
    /^(\d+) parts rest on an assumption/,
    (n) =>
      `${count(Number(n), "thing")} ${n === "1" ? "rests" : "rest"} on something we assumed and nobody confirmed.`,
  ],
  [
    /^The words in (.+?) were written by a model/,
    (codes) =>
      `The words in ${languages(codes)} were written by a computer. Someone who speaks the language should read them.`,
  ],
  [
    /^Payments mismatch: .*nobody can really pay yet/,
    () => "The first version has only a stand-in for paying, so nobody can really pay yet.",
  ],
  [/^Research was thin/, () => "The web said little, so some choices follow what is usual."],
  [/^The front end would be missing something it needs: (.+)$/, (what) => lacks(what)],
  [
    /^You chose everything in one release/,
    () => "Everything is in the first version, as you chose. That takes longer and leaves more rough edges.",
  ],
  [/^The first release moved parts/, () => "Some parts moved so that the first version works on its own."],
  [
    /^The reviewer comes from the same maker/,
    () => "The plan was checked by the same kind of AI that wrote it, so the check is not fully independent.",
  ],
];

/** Something is missing without which nothing can be built. */
export const lacks = (what: string): string =>
  `The plan lacks something the build cannot do without: ${what.charAt(0).toLowerCase()}${what.slice(1).replace(/\.$/, "")}.`;

const levelOf = (severity: unknown): PlanDoc["risks"][number]["level"] =>
  severity === "blocker" || severity === "warning" ? severity : "note";

export function risksInWords(sent: readonly Json[]): PlanDoc["risks"] {
  const told = new Map<string, PlanDoc["risks"][number]>();
  for (const risk of sent) {
    const line = text(risk.text);
    const known = RISKS.find(([when]) => when.test(line));
    if (!line || known?.[1] === null) continue;
    const words = known ? known[1]?.(...(known[0].exec(line) ?? []).slice(1)) : plainly(line);
    if (words && !told.has(words)) told.set(words, { text: words, level: levelOf(risk.severity) });
  }
  return [...told.values()];
}
