// Drives the real Compass (mock mode) from an idea to an approved Brief and saves every raw answer.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
const IDEA = process.argv[3] ?? "An app for my bakery in Pune so customers can order custom cakes and pick them up";
const BUDGET = process.argv[4] ?? "budget_quick";
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8110";
const H = {
  authorization: "Bearer dev-token",
  "x-tenant-id": "website",
  "x-user-id": "visitor",
  "content-type": "application/json",
};
const save = (name, body) => writeFileSync(`${OUT}/${name}.json`, JSON.stringify(body, null, 1));
async function call(method, path, body) {
  const t = Date.now();
  const res = await fetch(BASE + path, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  console.log(method, path, res.status, `${Date.now() - t}ms`, text.length);
  return { status: res.status, body: json };
}
const types = (r) => (r.body.events ?? []).map((e) => e.type).join(",");

const s = await call("POST", "/v1/compass/sessions", { mode: "guided", locale: "en", user_label: "" });
save("01-session", s);
const id = s.body.id;
const root = `/v1/compass/sessions/${id}`;
const b = await call("POST", `${root}/events`, { event_id: "p1-size", type: "command", name: BUDGET });
save("02-size", b);
console.log(types(b));
const i = await call("POST", `${root}/events`, { event_id: "p1-idea", type: "user_message", text: IDEA, input_mode: "text" });
save("03-idea", i);
console.log(types(i));

let n = 0;
let last = i;
for (let round = 0; round < 6; round += 1) {
  const batch = [...last.body.events].reverse().find((e) => e.type === "question_batch");
  if (!batch) break;
  const cards = batch.payload.groups.flatMap((g) => g.cards ?? g.questions ?? []);
  const answers = cards.map((c, k) => {
    if (c.type === "pick_many" || c.type === "priority" || c.type === "look_signals")
      return { card_id: c.id, action: "answer", value: c.options.slice(0, 2).map((o) => o.id), custom_text: null };
    if (c.type === "choose_one") return { card_id: c.id, action: "answer", value: c.options[0]?.id ?? null, custom_text: null };
    if (c.type === "confirm" || c.type === "quick_form")
      return { card_id: c.id, action: "answer", value: Object.fromEntries(c.options.map((o) => [o.id, o.label])), custom_text: null };
    if (k % 2) return { card_id: c.id, action: "skip", value: null, custom_text: null };
    return { card_id: c.id, action: "answer", value: "Customers choose the size and the date", custom_text: null };
  });
  n += 1;
  last = await call("POST", `${root}/events`, { event_id: `p1-a${n}`, type: "batch_answer", batch_id: batch.payload.batch_id, answers });
  save(`04-answers-${n}`, last);
  console.log(types(last));
}
for (const [name, path] of [
  ["05-session", ""],
  ["06-brief", "/brief"],
  ["07-view", "/brief/view"],
  ["08-structure", "/structure"],
  ["09-history", "/history?after=0&limit=200"],
  ["10-qa", "/qa"],
  ["11-versions", "/brief/versions"],
])
  save(name, await call("GET", root + path));
const view = await call("GET", `${root}/brief/view`);
const h = view.body;
console.log("footer", JSON.stringify(h.footer), h.header?.version, h.brief_hash);
const stale = await call("POST", `${root}/gate`, { type: "approve_all", event_id: "p1-stale", version: 1, brief_hash: h.brief_hash });
save("12-gate-stale", stale);
const gate = await call("POST", `${root}/gate`, { type: "approve_all", event_id: "p1-ok", version: h.header.version, brief_hash: h.brief_hash });
save("13-gate", gate);
save("14-export", await call("GET", `${root}/export`));
save("15-history", await call("GET", `${root}/history?after=0&limit=200`));
save("16-handoff", await call("GET", `${root}/handoff`));
console.log("session", id);

