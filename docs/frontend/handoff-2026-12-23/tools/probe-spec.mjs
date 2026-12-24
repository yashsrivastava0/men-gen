// Drives the real Spec (offline, mock) from an approved Compass export to an approved plan; saves every raw answer.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const [, , exportPath, OUT, all] = process.argv;
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8130";
const save = (name, body) => writeFileSync(`${OUT}/${name}.json`, JSON.stringify(body, null, 1));
async function call(method, path, body, raw) {
  const t = Date.now();
  const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json" }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  console.log(method, path, res.status, `${Date.now() - t}ms`, text.length, text.length < 500 ? text : "");
  return { status: res.status, body: json };
}
for (let k = 0; k < 40; k += 1) {
  try { await fetch(`${BASE}/api/health`); break; } catch { await new Promise((r) => setTimeout(r, 1000)); }
}
save("health", await call("GET", "/api/health"));
const up = await call("POST", "/api/inputs/upload", null, readFileSync(exportPath, "utf8"));
save("upload", up);
const id = up.body.id ?? up.body.input?.id;
save("preview", await call("POST", "/api/preview", { compass_id: id, offline: true }));
const run = await call("POST", "/api/runs", { compass_id: id, offline: true });
save("run", run);
save("run-again", await call("POST", "/api/runs", { compass_id: id, offline: true }));
const rid = run.body.run_id;
async function follow(after) {
  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/runs/${rid}/events?after=${after}`, { headers: { accept: "text/event-stream" } });
  const events = [];
  let buf = "";
  const dec = new TextDecoder();
  outer: for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const frame = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = frame.split("\n").find((l) => l.startsWith("data: "));
      if (!data) continue;
      const e = JSON.parse(data.slice(6));
      events.push(e);
      const d = JSON.stringify(e.data);
      console.log(`  +${Date.now() - t0}ms`, e.seq, e.type, e.step, d.length > 220 ? `${d.slice(0, 220)}…` : d);
      if (e.type === "gate.opened" || e.type.startsWith("run.p") || e.type === "run.failed" || e.type === "run.approved") break outer;
    }
  }
  return events;
}
let events = await follow(0);
let snap = await call("GET", `/api/runs/${rid}`);
save("snapshot-1", snap);
if (snap.body.status === "paused_g15") {
  save("g15", await call("GET", `/api/runs/${rid}/views/g15`));
  await call("POST", `/api/runs/${rid}/g15`, { decision: "approve", moves: [], everything_in_one_release: false });
  events = [...events, ...(await follow(events.at(-1).seq))];
  snap = await call("GET", `/api/runs/${rid}`);
  save("snapshot-2", snap);
}
if (!snap.body.status.startsWith("await")) console.log("STATUS", JSON.stringify(snap.body).slice(0, 900));
for (const v of ["g15", "g2", "graph", "data", "needs"]) save(`view-${v}`, await call("GET", `/api/runs/${rid}/views/${v}`));
for (const v of ["tree", "manifest", "tasks", "budget", "checks", "selfcheck", "verify"]) save(`pack-${v}`, await call("GET", `/api/runs/${rid}/pack/${v}`));
const g2 = JSON.parse(readFileSync(`${OUT}/view-g2.json`, "utf8")).body;
save("g2-stale", await call("POST", `/api/runs/${rid}/g2`, { decision: "approve", content_hash: "0".repeat(64) }));
save("g2-plain", await call("POST", `/api/runs/${rid}/g2`, { decision: "approve", content_hash: g2.content_hash }));
if (all) save("g2-ack", await call("POST", `/api/runs/${rid}/g2`, { decision: "approve", content_hash: g2.content_hash, acknowledge_blockers: true }));
save("g2-twice", await call("POST", `/api/runs/${rid}/g2`, { decision: "approve", content_hash: g2.content_hash, acknowledge_blockers: true }));
save("snapshot-3", await call("GET", `/api/runs/${rid}`));
const res = await fetch(`${BASE}/api/runs/${rid}/events?after=0`);
save("events", (await res.text()).split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6))));
console.log("run", rid);
