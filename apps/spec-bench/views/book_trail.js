/* The trail of a build book, on the right: where a clicked line comes from ("book why"), and the run as a tree
   ("book trace"). Both arrive as plain text and are shown as plain text. */
import { h, setKids, untrusted } from "../lib/dom.js";
import { textOf } from "../lib/model.js";
import { problemOf, problemBanner, loading } from "./shared.js";

export function createTrail(ctx, id) {
  const box = h("aside", { class: "book-trail", "aria-label": "Trail" });
  const answer = h("div", { "aria-live": "polite" }, h("p", { class: "muted" }, "Click a line of a sheet to see where it comes from."));
  const tree = h("div", null);
  let asked = 0;

  async function read(path) {
    try {
      const got = await ctx.api.get(ctx.api.runPath(id) + path);
      return h("pre", { class: "book-pre", dir: "auto" }, textOf(got && got.text) || "Nothing was found.");
    } catch (e) {
      if (e && e.status === 404) return h("p", { class: "muted" }, "This app cannot show the trail here. In a terminal: python -m mde_spec_agent book why " + id + " NUMBER");
      return problemBanner(problemOf(e));
    }
  }
  async function why(question) {
    const mine = ++asked;
    setKids(answer, loading());
    const got = await read("/views/why" + ctx.api.q({ number: question }));
    if (mine === asked) setKids(answer, h("p", null, h("strong", null, "Why: "), untrusted(question)), got);
  }
  async function trace() {
    setKids(tree, loading());
    setKids(tree, await read("/views/trace"));
  }
  setKids(
    box,
    h("h3", null, "Trail"),
    answer,
    h("h3", null, "The run"),
    h("button", { type: "button", class: "btn", "data-fk": "book-trace", onclick: trace }, "Show the run as a tree"),
    tree
  );
  return { box: box, why: why };
}
