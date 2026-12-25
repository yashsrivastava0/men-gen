/* Drawing the records of a research book. Generic on purpose: a line is any object with a text and a mark, so a new field of
   the book shows up without a change here. Addresses are counted the same way as the engine counts them (from 1). */
import { h, untrusted, link } from "../lib/dom.js";

const NUMBER = /^(K|Y|X|Q|D|J|H|E|Z|F|P|S|L|R|T|V|W)\d+$/;
const MARKS = { found: "Found", usual: "Usual", advice: "Our advice", package: "Our package" };
const LAYOUT_MARKS = { seen: "Seen", described: "Described", basic: "Basic structure" };
const ADDRESSES = ["url", "store_url", "help_url"];
const HIDDEN = ["id", "name", "schema"];

export function words(key) {
  const s = String(key).replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A number of the book as a button that opens it; other text stays text. */
export function number(value, book) {
  if (typeof value === "string" && NUMBER.test(value) && book.records.has(value)) {
    return h("button", { type: "button", class: "num-link", onclick: () => book.open(value) }, value);
  }
  return untrusted(value);
}

export function isLine(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v) && typeof v.text === "string" && typeof v.mark === "string";
}

function empty(v) {
  if (v === null || v === undefined || v === "" || v === false) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).every((k) => empty(v[k]));
  return false;
}

function field(key, value, address, book) {
  if (empty(value)) return null;
  if (ADDRESSES.indexOf(key) !== -1) return h("p", null, h("strong", null, words(key) + ": "), link(value));
  if (key === "mark" && LAYOUT_MARKS[value]) return h("p", null, h("span", { class: "chip" }, LAYOUT_MARKS[value]));
  if (typeof value !== "object") {
    return h("p", null, h("strong", null, words(key) + ": "), number(typeof value === "string" ? value : String(value), book));
  }
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    const numbers = value.every((v) => NUMBER.test(v));
    return h(
      "div",
      null,
      h("strong", null, words(key) + ": "),
      numbers ? value.map((v) => [number(v, book), " "]) : h("ul", null, value.map((v) => h("li", null, untrusted(v))))
    );
  }
  if (key === "zones") return h("section", { class: "book-field" }, h("h4", null, "Zones, top to bottom"), h("ul", null, value.map(zone)));
  return h("section", { class: "book-field" }, h("h4", null, words(key)), render(value, address, book));
}

/** One zone of a layout: its share of the height as the lead, then its components. */
function zone(z) {
  const part = (p) => [p.what, p.place, p.size, p.shape, p.content ? "holds: " + p.content : ""].filter(Boolean).join(", ");
  return h("li", null, h("strong", null, untrusted(z.name), ", " + z.from_pct + " to " + z.to_pct + "% of the height: "), untrusted((z.holds || []).map(part).join("; ")));
}

function line(v, address, book) {
  const lead = ["state", "name", "case", "moment", "what", "field", "word", "part", "option", "screen", "title"]
    .filter((k) => typeof v[k] === "string" && v[k])
    .map((k) => (k === "state" ? words(v[k]) : v[k]));
  const rest = Object.keys(v).filter((k) => ["text", "mark", "rests_on", "state", "name", "case", "moment", "what", "field", "word", "part", "option", "screen", "title", "id"].indexOf(k) === -1);
  return h(
    "div",
    { class: "book-line" },
    h(
      "p",
      null,
      lead.length ? h("strong", null, untrusted(lead.join(", ")), ": ") : null,
      untrusted(v.text),
      " ",
      h("span", { class: "chip mark-" + v.mark }, MARKS[v.mark] || v.mark),
      " ",
      (v.rests_on || []).map((n) => [number(n, book), " "]),
      h("button", { type: "button", class: "linkish why", title: "Where does this come from?", onclick: () => book.why(address) }, "why " + address)
    ),
    rest.map((k) => field(k, v[k], address + "." + k, book))
  );
}

export function render(value, address, book) {
  if (Array.isArray(value)) {
    return h("ol", null, value.map((item, i) => h("li", null, render(item, address + "." + (i + 1), book))));
  }
  if (value !== null && typeof value === "object") {
    if (isLine(value)) return line(value, address, book);
    const keys = Object.keys(value).filter((k) => HIDDEN.indexOf(k) === -1 || (k === "name" && !value.id));
    keys.sort((a, b) => (a === "open_points") - (b === "open_points")); // what is still open comes last, as in the printed book
    return h("div", null, keys.map((k) => field(k, value[k], address + "." + k, book)));
  }
  return number(String(value), book);
}
