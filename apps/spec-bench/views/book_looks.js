/* The second yes of a build book: three looks to pick from, offers, open points, what differs, what is not
   settled, then "Update the plan" or the yes. All text is inserted as text; a drawing is only a picture. */
import { h, svg, setKids, untrusted, drawing, keepFocus } from "../lib/dom.js";
import { arr, textOf } from "../lib/model.js";
import { usd, usdRange } from "../lib/format.js";
import { banner, card, bullets, chip, problemBanner, problemOf, loading } from "./shared.js";

const POLL_MS = 800;
const WRITING = ["queued", "running"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const SAID = { "/g2": "Approved.", "/take-back": "The change is taken back. The plan waits for your yes." };
const RELATION = { inside: "Stays inside what was chosen.", read_differently: "Reads the same wish differently.", bolder: "Goes a step further than what was chosen." };

export function mountLooks(box, ctx, id, onChanged) {
  let gone = false;
  let page = null;
  let problem = null;
  let busy = false;
  let dark = false;
  let look = 0;
  let asked = ""; // the change whose cost was asked for last
  let cost = null;
  const offers = new Map();
  const answers = new Map();
  const path = ctx.api.runPath(id);
  setKids(box, loading());

  async function load() {
    try {
      page = (await ctx.api.get(path + "/views/looks")) || {};
    } catch (e) {
      problem = problemOf(e);
    }
    if (!look && page) look = page.chosen_look || page.picked_look || page.recommended_look || 0;
    draw();
  }

  /** Opened while the book is being written again: wait for it like after pressing the button. */
  async function start() {
    await load();
    if (!page || !WRITING.includes(page.status)) return;
    busy = true;
    draw();
    await follow().catch(() => null);
    busy = false;
    await load();
  }

  /** The book is written again after a change: ask until it waits for the yes. */
  async function follow() {
    for (;;) {
      const snap = await ctx.api.get(path);
      if (gone || !snap || !WRITING.includes(snap.status)) return;
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }

  const changes = () => ({
    offers: Object.fromEntries(arr(page.offers).filter((o) => offers.has(o.id) && offers.get(o.id) !== !!o.taken).map((o) => [o.id, offers.get(o.id)])),
    answers: Object.fromEntries(Array.from(answers).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)),
  });

  /** What the change that is ticked now would cost, asked once for each different change. */
  async function askCost(body) {
    const key = JSON.stringify([body.offers, body.answers]);
    if (key === asked) return;
    asked = key;
    cost = null;
    let got = null;
    try {
      got = await ctx.api.post(path + "/changes/preview", body);
    } catch (e) {
      return; // the agent says no by itself when the change is sent
    }
    if (key !== asked || gone) return;
    cost = got;
    draw();
  }

  /** Why the change cannot start, in the agent's words; "" when it can. */
  const refusal = () => {
    const blocked = cost && cost.live && cost.live.blocked;
    return blocked ? textOf(blocked.message) + " " + textOf(blocked.fix) : "";
  };
  function costLine() {
    if (!cost || !cost.estimate) return null;
    if (cost.mode === "offline") return h("p", { class: "muted" }, "This run is offline: writing it again costs nothing.");
    if (refusal()) return banner(refusal(), "bad");
    return h("p", { class: "muted" }, "Writing it again costs " + usdRange(cost.estimate.low_micros, cost.estimate.high_micros) + ". " + usd(cost.remaining_micros) + " is left for this run.");
  }

  async function send(to, body) {
    busy = true;
    problem = null;
    draw();
    try {
      const got = await ctx.api.post(path + to, body);
      if ((got && got.rerun) || to === "/resume") await follow();
      if (to !== "/take-back") {
        offers.clear();
        answers.clear();
      }
      asked = "";
      cost = null;
      await load();
      onChanged();
      ctx.announce(page && page.can_take_back ? "The change stopped before the new plan was finished." : SAID[to] || "The plan was written again.");
    } catch (e) {
      problem = problemOf(e);
      // the book changed since it was shown: say so, and show the new one
      if (e && e.status === 409) {
        await load();
        problem = problemOf(e);
      }
    }
    busy = false;
    draw();
  }

  const swatches = (l) =>
    h(
      "ul",
      { class: "swatches" },
      arr(l.colours)
        .filter((c) => HEX.test(dark ? c.dark : c.light))
        .map((c) => {
          const colour = dark ? c.dark : c.light;
          const words = textOf(c.role) + " " + colour + (c.yours ? " (the person's colour)" : "");
          return h("li", { title: words }, svg("svg", { viewBox: "0 0 20 20", width: 20, height: 20, "aria-hidden": "true" }, svg("rect", { x: 1, y: 1, width: 18, height: 18, rx: 9, fill: colour, stroke: "currentColor" })), h("span", { class: "sr-only" }, words));
        })
    );

  function oneLook(l, locked) {
    const families = [...new Set(arr(l.typefaces).flatMap((t) => arr(t.families).map(textOf)))];
    const src = l.drawing ? l.drawing + (dark ? "&dark=true" : "") : "";
    return h(
      "div",
      { class: "look" + (l.number === look ? " look-picked" : "") },
      h(
        "label",
        { class: "look-head" },
        h("input", { type: "radio", name: "look", "data-fk": "look-" + l.number, checked: l.number === look, disabled: locked, onchange: () => { look = l.number; draw(); } }),
        h("strong", null, untrusted(l.name)),
        l.recommended ? chip("recommended", "ok") : null
      ),
      h("p", null, untrusted(textOf(l.sentence || l.idea).replace(textOf(l.name) + ": ", ""))),
      RELATION[l.relation] ? h("p", { class: "muted" }, RELATION[l.relation]) : null,
      drawing(src, "The main screen in " + textOf(l.name), "look-drawing"),
      swatches(l),
      families.length ? h("p", { class: "muted" }, "Letters: ", untrusted(families.join(", "))) : null,
      arr(l.spoilers).length ? h("details", null, h("summary", null, "What would spoil it"), bullets(arr(l.spoilers).map((s) => textOf(s.would_spoil) + " Better: " + textOf(s.better)))) : null
    );
  }

  const offerRow = (o, locked) =>
    h(
      "li",
      null,
      h("label", null, h("input", { type: "checkbox", "data-fk": "offer-" + o.id, checked: offers.has(o.id) ? offers.get(o.id) : !!o.taken, disabled: locked, onchange: (e) => { offers.set(o.id, e.target.checked); draw(); } }), " ", h("strong", null, untrusted(o.title)), " ", h("span", { class: "muted" }, o.id)),
      h("p", null, untrusted(o.what), o.why ? h("span", { class: "muted" }, " ", untrusted(o.why)) : null)
    );

  function point(p, locked) {
    const said = answers.has(p.id) ? answers.get(p.id) : "";
    const option = (text, value, fk) => h("label", { class: "choice" }, h("input", { type: "radio", name: p.id, "data-fk": fk, checked: said === value, disabled: locked, onchange: () => { answers.set(p.id, value); draw(); } }), " ", untrusted(text));
    return h(
      "fieldset",
      null,
      h("legend", null, untrusted(p.question), " ", h("span", { class: "muted" }, p.id)),
      option((p.stand_in || "Leave it as planned") + " (ready answer)", "", p.id + "-ready"),
      arr(p.options).map((o, i) => option(o.text + (o.changes ? " (" + o.changes + ")" : ""), o.text, p.id + "-" + i)),
      h("input", { type: "text", "data-fk": p.id + "-own", "aria-label": "Own answer to " + textOf(p.question), placeholder: "Own answer", value: arr(p.options).some((o) => o.text === said) ? "" : said, maxlength: 2000, disabled: locked, onchange: (e) => { answers.set(p.id, e.target.value); draw(); } })
    );
  }

  const holes = (list) =>
    h(
      "ul",
      null,
      list.map((x) =>
        h("li", null, untrusted(x.text), arr(x.details).length ? h("details", null, h("summary", null, textOf(x.code) + ", " + arr(x.details).length + " places"), bullets(arr(x.details).map((d) => textOf(d.where) + ": " + textOf(d.text)))) : null)
      )
    );

  /** A change that ended without a new book: the plan on this page is the one from before it. */
  const unfinished = () =>
    h(
      "div",
      { class: "banner banner-warn", role: "status" },
      h("p", null, "The change stopped before the new plan was finished. This page shows the plan from before the change. Take the change back, and that plan waits for your yes again. It costs nothing."),
      h("button", { type: "button", class: "btn", "data-fk": "take-back", disabled: busy, onclick: () => send("/take-back", {}) }, "Take the change back"),
      page.status === "partial" ? h("button", { type: "button", class: "btn btn-primary", "data-fk": "go-on", disabled: busy, onclick: () => send("/resume", {}) }, "Go on with the change") : null
    );

  function draw() {
    if (gone) return;
    if (!page) {
      setKids(box, problem ? problemBanner(problem) : loading());
      return;
    }
    const approved = page.status === "approved";
    const locked = busy || approved || page.status !== "awaiting_g2";
    const { offers: o, answers: a } = changes();
    const changed = Object.keys(o).length + Object.keys(a).length;
    const looks = arr(page.looks);
    const change = { content_hash: page.content_hash, offers: o, answers: a, ...(look ? { look: look } : {}) };
    if (changed && !locked) askCost(change);
    keepFocus(box, () =>
      setKids(
        box,
        h("h3", null, "The second yes"),
        page.in_short ? h("p", null, untrusted(page.in_short)) : null,
        page.research_note ? h("p", { class: "muted" }, untrusted(page.research_note)) : null,
        busy ? banner("The plan is being written again…", "info") : null,
        problem ? problemBanner(problem) : null,
        page.can_take_back && !busy ? unfinished() : null,
        looks.length
          ? [
              h("button", { type: "button", class: "btn btn-small", "data-fk": "dark", "aria-pressed": String(dark), onclick: () => { dark = !dark; draw(); } }, "Show dark"),
              h("div", { class: "looks", role: "radiogroup", "aria-label": "Looks" }, looks.map((l) => oneLook(l, locked))),
            ]
          : h("p", { class: "muted" }, "This book has no looks."),
        card("What will be built", bullets(page.will_be_built)),
        card("Different from what was approved", bullets(page.differs, "Nothing differs.")),
        card("Offers", arr(page.offers).length ? h("ul", { class: "plain-list" }, arr(page.offers).map((x) => offerRow(x, locked))) : h("p", { class: "muted" }, "No offers.")),
        card("Open points", arr(page.open_points).length ? arr(page.open_points).map((x) => point(x, locked)) : h("p", { class: "muted" }, "No open points.")),
        arr(page.answered).length ? card("Answered", bullets(arr(page.answered).map((x) => textOf(x.question) + " " + textOf(x.answer)))) : null,
        arr(page.holes).length ? card("What is not settled yet", holes(arr(page.holes))) : null,
        arr(page.second_read).length ? card("Checked by a second reader", bullets(page.second_read)) : null,
        approved
          ? banner("Approved with look " + textOf(page.chosen_look) + ".", "ok")
          : h(
              "div",
              { class: "row" },
              changed
                ? h("button", { type: "button", class: "btn btn-primary", "data-fk": "update", disabled: locked || !!refusal(), onclick: () => send("/changes", change) }, "Update the plan (" + changed + ")")
                : h("button", { type: "button", class: "btn btn-primary", "data-fk": "yes", disabled: locked, onclick: () => send("/g2", { decision: "approve", content_hash: page.content_hash, ...(look ? { look: look } : {}) }) }, look ? "Yes: build it with look " + look : "Yes: build it"),
              h("span", { class: "muted" }, "Version " + String(page.content_hash || "").slice(0, 8)),
              changed ? costLine() : null
            )
      )
    );
  }

  start();
  return {
    stop() {
      gone = true;
    },
  };
}
