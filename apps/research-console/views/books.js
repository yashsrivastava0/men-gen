/* The research books: the list of runs that have one, then the book itself. Sheets stand on the left by part, the chosen one
   on the right; K, Y, X and Q numbers are links, and "why" on a line shows the way back to its pages and searches. All text
   comes from web pages and models, so it is only ever inserted as text. */
import { h, clear, untrusted, link, navLink } from "../lib/dom.js";
import { render, words } from "./book_lines.js";

const PARTS = [
  ["apps", "App profiles"], ["features", "Feature sheets"], ["paths", "Journey sheets"], ["screens", "Screen sheets"],
  ["layouts", "Layout references"], ["directions", "Look directions"], ["content", "Real content"], ["build_hints", "Build hints"],
  ["answers", "Answers"], ["figure_checks", "Figure checks"], ["offers", "Offers"], ["not_found", "Not found"],
  ["finds", "Finds"], ["sources", "Sources"],
];
const BANNERS = {
  "stand-in": "STAND-IN: stand-ins wrote the model's answers. It shows what the agent does, not how well the live models write.",
  mock: "MOCK: no model was asked. Placeholder text only.",
  "search-only": "SEARCH-ONLY: searched and read for real, no model. There are no sheets.",
};

function listOf(book, key) {
  return key === "directions" ? (book.look && book.look.directions) || [] : book[key] || [];
}

function label(record) {
  return record.id + " " + (record.name || record.title || record.screen || record.fact || record.what || "");
}

async function listView(root, ctx) {
  const body = await ctx.api.get("/api/books");
  clear(root);
  root.appendChild(h("h2", null, "Research books"));
  if (!body.books.length) {
    root.appendChild(h("p", { class: "muted" }, "No run has a book yet."));
    return;
  }
  root.appendChild(
    h("ul", { class: "plain-list" }, body.books.map((b) =>
      h("li", { class: "card" },
        navLink("#/books/" + b.run_id, b.run_id, "card-title"),
        h("p", null, untrusted(b.app)),
        h("p", { class: "muted" }, [b.made_on, b.label, b.status, b.sheets + " sheets", b.finds + " finds"].join(" · "))
      )))
  );
}

function trailPanel(data) {
  const show = (e) => {
    if (e.find) {
      const f = e.find;
      return h("li", null,
        h("p", null, h("strong", null, f.id + ": "), untrusted(f.fact)),
        h("figure", { class: "quote" }, h("blockquote", null, untrusted(f.quote)),
          h("figcaption", null, f.page.id + " ", link(f.page.url, f.page.title || f.page.url), " " + (f.page.date || ""))),
        f.search ? h("p", { class: "muted" }, "Search " + f.search.id + " (" + f.search.service + "): ", untrusted(f.search.query)) : null,
        f.question ? h("p", { class: "muted" }, "Question " + f.question.id + ": ", untrusted(f.question.text)) : null,
        f.orders.length ? h("p", { class: "muted" }, "Order: " + f.orders.map((o) => o.id + " " + o.name).join("; ")) : null);
    }
    if (e.page) return h("li", null, e.page.id + " ", link(e.page.url, e.page.title || e.page.url), " " + (e.page.date || ""));
    if (e.layout) {
      return h("li", null, e.layout.id + " (" + e.layout.mark + ") ", untrusted(e.layout.screen), " ",
        e.layout.page ? link(e.layout.page.url, e.layout.page.id) : null);
    }
    return h("li", null, e.order.id + " ", untrusted(e.order.name));
  };
  const searches = data.searches.filter(Boolean);
  return h("aside", { class: "card trail", "aria-label": "Where this comes from" },
    h("button", { type: "button", class: "btn btn-small", onclick: (e) => e.target.parentNode.remove() }, "Close"),
    h("h3", null, untrusted(data.title)),
    data.lines.length && !data.lines.some((x) => x.rests_on.length)
      ? h("p", null, "No page stands behind this: it is what is usual for this kind of app.") : null,
    data.evidence.length ? h("ul", { class: "plain-list" }, data.evidence.map(show)) : null,
    searches.length
      ? h("div", null, h("h4", null, "Searches for it"), h("ul", null, searches.map((s) => h("li", null, s.id + " ", untrusted(s.query))))) : null);
}

async function bookView(root, ctx, runId) {
  const base = "/api/books/" + encodeURIComponent(runId);
  const data = await ctx.api.get(base);
  const records = new Map();
  for (const [key] of PARTS) for (const r of listOf(data, key)) records.set(r.id, { part: key, record: r });
  const side = h("nav", { class: "book-side", "aria-label": "Parts of the book" });
  const main = h("div", { class: "book-main" });
  const trail = h("div", { class: "book-trail" });
  const history = [];
  let shown = "summary";

  function draw(id) {
    clear(main);
    clear(trail);
    if (history.length) {
      main.appendChild(h("button", { type: "button", class: "btn btn-small", onclick: () => draw((shown = history.pop())) }, "Back"));
    }
    if (id === "summary" || id === "must_have" || id === "look") {
      const value = id === "look" ? { all_do: data.look.all_do, nobody_does: data.look.nobody_does } : data[id];
      main.appendChild(h("h3", null, words(id)));
      main.appendChild(render(value, id, book));
    } else {
      const found = records.get(id);
      main.appendChild(h("h3", null, untrusted(label(found.record))));
      main.appendChild(render(found.record, id, book));
    }
  }

  const book = {
    records: records,
    open(id) {
      history.push(shown);
      shown = id;
      draw(id);
    },
    async why(address) {
      clear(trail);
      try {
        const t = await ctx.api.get(base + "/trail?address=" + encodeURIComponent(address));
        trail.appendChild(trailPanel(t));
      } catch (e) {
        trail.appendChild(h("p", { class: "banner banner-warn" }, "The way back could not be read."));
      }
      ctx.announce("Trail of " + address);
    },
  };

  const entry = (id, text) =>
    h("button", { type: "button", class: "side-item", onclick: () => book.open(id) }, untrusted(text));
  side.appendChild(entry("summary", "Summary"));
  side.appendChild(entry("must_have", "Must-have table"));
  side.appendChild(entry("look", "The look: what all and nobody does"));
  for (const [key, title] of PARTS) {
    const rows = listOf(data, key);
    if (!rows.length) continue;
    const open = ["features", "paths", "screens"].indexOf(key) !== -1;
    side.appendChild(h("details", { open: open, class: "details" },
      h("summary", null, title + " (" + rows.length + ")"),
      rows.map((r) => entry(r.id, label(r)))));
  }

  clear(root);
  const about = data.about;
  root.appendChild(h("h2", null, "Research book ", navLink("#/books", "all books", "linkish")));
  if (BANNERS[about.label]) root.appendChild(h("p", { class: "banner banner-warn" }, BANNERS[about.label]));
  root.appendChild(h("p", null, untrusted(about.app)));
  root.appendChild(h("p", { class: "muted" }, [about.run_id, about.status, about.made_on, about.size, about.place].filter(Boolean).join(" · ")));
  if (about.notes.length) root.appendChild(h("ul", null, about.notes.map((n) => h("li", null, untrusted(n)))));
  root.appendChild(h("div", { class: "book-grid" }, side, h("div", null, trail, main)));
  draw(shown);
}

export async function mount(root, ctx, params) {
  if (params.id) await bookView(root, ctx, params.id);
  else await listView(root, ctx);
  return null;
}
