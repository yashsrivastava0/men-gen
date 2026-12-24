/* The research book (#/book/<run>): sheets on the left, the printed text on the right. A find number opens its trail:
   fact, quote, page and the search that found it. */
import { h, clear, untrusted, link, navLink } from "../lib/dom.js";

const K = /(\bK\d+\b)/;

export async function mount(main, ctx, params) {
  let book;
  try {
    book = await ctx.api.get("/api/runs/" + encodeURIComponent(params.id || "") + "/book");
  } catch (e) {
    main.appendChild(h("div", { class: "banner banner-bad", role: "alert" }, h("p", null, "There is no research book for this run."), navLink("#/runs", "Back to all runs", "btn")));
    return null;
  }
  const trail = h("aside", { class: "card book-trail", hidden: true, "aria-live": "polite" });
  const show = (id) => {
    const f = book.finds[id];
    clear(trail);
    trail.hidden = false;
    trail.append(
      h("p", null, h("strong", null, id + " " + f.app)),
      untrusted(f.fact, "", "p"),
      untrusted(f.quote, "", "blockquote"),
      h("p", null, link(f.url, f.page)),
      untrusted("Read " + f.read + (f.query ? ". Found by the search: " + f.query : ""), "muted", "p"),
      h("button", { type: "button", class: "btn btn-small", onclick: () => (trail.hidden = true) }, "Close")
    );
  };
  const words = (text) =>
    text.split(K).map((part, i) => (i % 2 && book.finds[part] ? h("button", { type: "button", class: "linkish", onclick: () => show(part) }, part) : part));

  const body = h("article", { class: "card book-text", dir: "auto" });
  const nodes = [];
  let table = null;
  for (const line of book.lines) {
    let node;
    if (line.k === "tr") {
      if (!table) body.appendChild((table = h("table", null)));
      node = h("tr", null, line.c.map((cell) => h("td", null, words(cell))));
      table.appendChild(node);
    } else {
      table = null;
      node = h(line.k === "li" ? "p" : line.k, line.k === "li" ? { class: "book-li book-li" + line.n } : null, words(line.t));
      body.appendChild(node);
    }
    nodes.push(node);
  }
  const list = h(
    "nav",
    { class: "card book-sheets", "aria-label": "Sheets" },
    book.sheets.map((s) => h("button", { type: "button", class: "linkish", onclick: () => nodes[s.line].scrollIntoView() }, untrusted(s.label)))
  );
  main.appendChild(h("h2", null, "Research book" + (book.label ? " (" + book.label + ")" : "")));
  main.appendChild(h("div", { class: "book-cols" }, list, body));
  main.appendChild(trail);
  return null;
}
