// Imports the owner's reference pictures (ChatGPT's meadow prototype) into public/reference/,
// so the website can show the exact picture as its background ("Reference picture" in the light
// menu) beside the living meadow drawn in code.
//
//   node scripts/import-reference.mjs [folder]
//
// folder: ChatGPT's prototype folder, or the whole data/design-references folder (default: the
// main checkout's data/design-references). Every picture is read, also the ones embedded in the
// prototype's HTML as data URIs; the widest landscape becomes the meadow (one per light when the
// file names say morning, golden hour or night; otherwise the day picture is graded per light),
// its horizon is measured, and everything is converted to WebP with the installed Chrome.
// Writes public/reference/meadow-<light>-<width>.webp, extra-<n>.webp and manifest.json.
// Nothing in the source folder is changed.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { dataUrisIn, horizonFromRows, pickBackgrounds } from "./reference-lib.mjs";

const APP = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(APP, "public", "reference");

function mainCheckout() {
  const list = execFileSync("git", ["worktree", "list", "--porcelain"], { cwd: APP, encoding: "utf8" });
  return (
    list
      .split("\n")
      .find((l) => l.startsWith("worktree "))
      ?.slice(9) ?? resolve(APP, "../../..")
  );
}

const source = resolve(process.argv[2] ?? join(mainCheckout(), "data", "design-references"));
if (!existsSync(source)) {
  console.error(
    `No folder at ${source}.\nCopy ChatGPT's prototype folder there (or pass its path) and run this again.`,
  );
  process.exit(1);
}

const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const TEXT = new Set([".html", ".htm", ".css", ".js", ".mjs"]);

// 1. collect every picture: files, and data URIs inside the prototype's text files
const found = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path);
    else if (MIME[extname(name).toLowerCase()])
      found.push({
        path: relative(source, path),
        mime: MIME[extname(name).toLowerCase()],
        base64: readFileSync(path).toString("base64"),
      });
    else if (TEXT.has(extname(name).toLowerCase()) && st.size < 64 * 1024 * 1024)
      for (const [i, d] of dataUrisIn(readFileSync(path, "utf8")).entries()) {
        found.push({ path: `${relative(source, path)}#image-${i + 1}`, ...d });
      }
  }
};
walk(source);
const seen = new Set();
const unique = found.filter((f) => {
  const h = createHash("sha256").update(f.base64).digest("hex");
  if (seen.has(h)) return false;
  seen.add(h);
  return true;
});
if (unique.length === 0) {
  console.error(`No pictures found under ${source}.`);
  process.exit(1);
}

// 2. measure and convert with Chrome
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const measure = (img) =>
  page.evaluate(async ({ mime, base64 }) => {
    const blob = await (await fetch(`data:${mime};base64,${base64}`)).blob();
    const bmp = await createImageBitmap(blob);
    const w = 160;
    const h = Math.max(1, Math.round((bmp.height * w) / bmp.width));
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext("2d");
    ctx.drawImage(bmp, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const rows = [];
    for (let y = 0; y < h; y++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      rows.push({ r: r / w, g: g / w, b: b / w });
    }
    return { width: bmp.width, height: bmp.height, rows };
  }, img);
const encode = (img, width) =>
  page.evaluate(
    async ({ mime, base64, width }) => {
      const blob = await (await fetch(`data:${mime};base64,${base64}`)).blob();
      const bmp = await createImageBitmap(blob);
      const w = Math.min(width, bmp.width);
      const h = Math.round((bmp.height * w) / bmp.width);
      const c = new OffscreenCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, w, h);
      const out = await c.convertToBlob({ type: "image/webp", quality: 0.86 });
      const bytes = new Uint8Array(await out.arrayBuffer());
      let s = "";
      for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return { w, h, base64: btoa(s) };
    },
    { ...img, width },
  );

try {
  const measured = [];
  for (const img of unique) {
    try {
      measured.push({ ...img, ...(await measure(img)) });
    } catch {
      console.warn(`  skipped (cannot decode): ${img.path}`);
    }
  }
  const backgrounds = pickBackgrounds(measured);
  if (!backgrounds.day) {
    console.error("No wide landscape picture found (at least 1200 px wide) to use as the meadow.");
    process.exit(1);
  }

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const images = {};
  for (const [phase, img] of Object.entries(backgrounds)) {
    images[phase] = [];
    // 960 for phones, then the picture's own width (or 1920 and 2560 when it is larger)
    const widths = [...new Set([960, 1920, 2560].map((w) => Math.min(w, img.width)))];
    for (const width of widths) {
      const out = await encode(img, width);
      const file = `meadow-${phase}-${out.w}.webp`;
      writeFileSync(join(OUT, file), Buffer.from(out.base64, "base64"));
      images[phase].push({ w: out.w, src: `/reference/${file}` });
    }
  }
  const used = new Set(Object.values(backgrounds));
  const extras = [];
  for (const img of measured) {
    if (used.has(img) || img.width < 48 || img.height < 48 || extras.length >= 24) continue;
    const out = await encode(img, 800);
    const file = `extra-${extras.length + 1}.webp`;
    writeFileSync(join(OUT, file), Buffer.from(out.base64, "base64"));
    extras.push({ src: `/reference/${file}`, w: out.w, h: out.h, from: img.path });
  }
  const day = backgrounds.day;
  const manifest = {
    version: 1,
    source: relative(resolve(APP, "../../.."), source).startsWith("..")
      ? source
      : relative(resolve(APP, "../../.."), source),
    importedAt: new Date().toISOString(),
    width: day.width,
    height: day.height,
    horizon: Number(horizonFromRows(day.rows).toFixed(3)),
    images,
    extras,
  };
  writeFileSync(join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Imported from ${source}`);
  for (const [phase, img] of Object.entries(backgrounds))
    console.log(`  ${phase.padEnd(6)} meadow: ${img.path} (${img.width} x ${img.height})`);
  console.log(
    `  horizon at ${Math.round(manifest.horizon * 100)} % from the top; ${extras.length} other pictures`,
  );
  console.log(
    `Wrote ${relative(APP, OUT)}/. Build, then pick "Reference picture" in the light menu (or add ?background=reference).`,
  );
} finally {
  await browser.close();
}
