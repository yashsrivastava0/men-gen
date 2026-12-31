/* The research book (#/book/<run>): sheets on the left, the printed text on the right. A find number opens its trail:
   fact, quote, page and the search that found it. */
import { h, clear, untrusted, link, navLink } from "../lib/dom.js";
import { usd, formatDateTime } from "../lib/format.js";

const K = /(\bK\d+\b)/;

/* What was found and what it cost, with the person's yes to it. */
function yesCard(ctx, run, book) {
  const card = h("section", { class: "card book-yes" });
  const used = book.cost && book.cost.actual;
  const draw = (yes) => {
    clear(card);
    card.append(h("p", null, book.sheets.length + " sheets, resting on " + Object.keys(book.finds).length + " finds from the web."));
    if (used) card.append(h("p", { class: "muted small" }, used.model_calls + " model calls (" + usd(used.model_usd * 1e6) + "), " + used.searches + " searches (" + usd(used.search_usd * 1e6) + "), " + used.fallbacks + " without an answer."));
    if (yes) {
      card.append(h("p", { role: "status" }, h("strong", null, "You said yes to this research on " + formatDateTime(yes.at) + ".")));
      return;
    }
    const button = h("button", { type: "button", class: "btn btn-primary" }, "Yes, go on with this research");
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        draw(await ctx.api.post("/v1/research/runs/" + encodeURIComponent(run) + "/yes", {}));
      } catch {
        button.disabled = false;
        card.append(h("p", { class: "tone-bad", role: "alert" }, "Your yes was not saved. Please try again."));
      }
    });
    card.append(button);
  };
  draw(book.yes);
  return card;
}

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
  main.appendChild(yesCard(ctx, params.id, book));
  main.appendChild(h("div", { class: "book-cols" }, list, body));
  main.appendChild(trail);
  return null;
}
