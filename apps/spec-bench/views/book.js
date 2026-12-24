/* A build book: the sheets on the left, one sheet (or the second yes) in the middle, the trail on the right. */
import { h, setKids, untrusted, put, clear } from "../lib/dom.js";
import { arr, textOf } from "../lib/model.js";
import { groupFiles, nameOfFile, numberOfSheet, questionOf } from "../lib/book.js";
import { problemBanner, problemOf, loading, pageHead } from "./shared.js";
import { mountLooks } from "./book_looks.js";
import { createTrail } from "./book_trail.js";

const LINES_MAX = 2500;

export function mountBook(root, ctx, route) {
  const id = route.id;
  const path = ctx.api.runPath(id);
  let looks = null;
  let current = "";
  const trail = createTrail(ctx, id);
  const nav = h("nav", { class: "book-nav", "aria-label": "Sheets" }, loading());
  const middle = h("div", { class: "book-sheet" });
  clear(root);
  put(root, pageHead("Build book", "Sheets on the left, the trail on the right. Click a line to see where it comes from."), h("div", { class: "book" }, nav, middle, trail.box));

  const navButton = (label, key) =>
    h("button", { type: "button", class: "book-item", "data-fk": "sheet-" + key, "aria-current": key === current ? "true" : "false", onclick: () => open(key) }, untrusted(label));

  let groups = [];
  function drawNav() {
    setKids(
      nav,
      navButton("The second yes", ""),
      groups.map((g) => h("details", { open: g.title === "Start" || g.files.includes(current) }, h("summary", null, g.title + " (" + g.files.length + ")"), g.files.map((f) => navButton(nameOfFile(f), f))))
    );
  }
  async function list() {
    try {
      const tree = await ctx.api.get(path + "/pack/tree");
      groups = groupFiles(arr(tree && tree.files).map((f) => textOf(f.path)));
      drawNav();
    } catch (e) {
      setKids(nav, navButton("The second yes", ""), problemBanner(problemOf(e)));
    }
  }

  async function open(key) {
    current = key;
    if (looks) looks.stop();
    looks = null;
    drawNav();
    if (!key) {
      looks = mountLooks(middle, ctx, id, list);
      return;
    }
    setKids(middle, loading());
    let text;
    try {
      text = await ctx.api.text(path + "/pack/file" + ctx.api.q({ path: key }));
    } catch (e) {
      if (key === current) setKids(middle, problemBanner(problemOf(e)));
      return;
    }
    if (key !== current) return;
    const all = String(text).split("\n");
    const sheet = numberOfSheet(key);
    setKids(
      middle,
      h("h3", null, untrusted(key)),
      sheet ? h("button", { type: "button", class: "btn btn-small", "data-fk": "calls", onclick: () => trail.why(sheet) }, "The calls behind this sheet") : null,
      h(
        "div",
        { class: "book-lines" },
        all.slice(0, LINES_MAX).map((line) => {
          const question = questionOf(line, key);
          return question ? h("button", { type: "button", class: "book-line", dir: "auto", onclick: () => trail.why(question) }, line) : h("div", { class: "book-blank" }, line);
        })
      ),
      all.length > LINES_MAX ? h("p", { class: "muted" }, "The rest of this file is not shown here.") : null
    );
  }

  list();
  open("");
  return {
    stop() {
      if (looks) looks.stop();
    },
  };
}
