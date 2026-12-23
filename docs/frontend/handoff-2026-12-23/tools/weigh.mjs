// node weigh.mjs [label]   what each page of the BUILT site loads (gzip), from a tiny static server on port 5198
// Serves build/client itself (no vite), gzips like a real host, and lists the scripts per page.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const root = join(app, "build/client");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".avif": "image/avif" };
const cache = new Map();
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = join(root, path);
  if (!existsSync(file) || statSync(file).isDirectory()) file = existsSync(join(file, "index.html")) ? join(file, "index.html") : join(root, "__spa-fallback.html");
  const type = TYPES[extname(file)] ?? "application/octet-stream";
  let body = cache.get(file);
  if (!body) {
    const raw = readFileSync(file);
    body = /javascript|css|html|json|svg/.test(type) ? { data: gzipSync(raw), gz: true } : { data: raw, gz: false };
    cache.set(file, body);
  }
  res.writeHead(200, { "content-type": type, ...(body.gz ? { "content-encoding": "gzip" } : {}), "content-length": body.data.length });
  res.end(body.data);
});
await new Promise((ok) => server.listen(5198, "127.0.0.1", ok));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });

async function weigh(name, path, signedIn, act) {
  const ctx = await browser.newContext({ viewport: { width: 1528, height: 732 } });
  const page = await ctx.newPage();
  if (signedIn)
    await page.addInitScript(() => {
      if (localStorage.getItem("mobigen-ui")) return;
      localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
    });
  const seen = [];
  page.on("response", async (r) => {
    const u = new URL(r.url());
    if (u.port !== "5198") return;
    const len = Number(r.headers()["content-length"] ?? 0);
    seen.push({ file: u.pathname.split("/").pop() || "/", type: r.headers()["content-type"], len, at: Date.now() });
  });
  await page.goto(`http://127.0.0.1:5198${path}`, { waitUntil: "load" });
  const loaded = Date.now();
  await page.waitForTimeout(2500);
  if (act) await act(page);
  const sum = (list, re) => list.filter((s) => re.test(s.type)).reduce((n, s) => n + s.len, 0) / 1000;
  const js = seen.filter((s) => /javascript/.test(s.type));
  const before = js.filter((s) => s.at <= loaded + 50);
  console.log(`\n${name}  ${path} -> ${new URL(page.url()).pathname}`);
  console.log(`  scripts ${sum(js, /./).toFixed(1)} KB in ${js.length} files (${sum(before, /./).toFixed(1)} KB until load), css ${sum(seen, /css/).toFixed(1)}, fonts ${sum(seen, /font/).toFixed(1)}, pictures ${sum(seen, /image/).toFixed(1)}`);
  console.log(`  ${js.sort((a, b) => b.len - a.len).slice(0, 16).map((s) => `${s.file.replace(/-[\w-]{8}\.js$/, "")} ${(s.len / 1000).toFixed(1)}`).join(", ")}`);
  await ctx.close();
}

await weigh("Homepage", "/", false);
await weigh("Projects", "/app", true);
await weigh("Example, Brief", "/examples/yoga-studio/brief", false);
await weigh("Example, Build", "/examples/table-ordering/build", false);
await browser.close();
server.close();
