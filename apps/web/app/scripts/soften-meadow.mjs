/**
 * Makes the out-of-focus meadow (public/meadow/{day,night}-soft.webp) from the two photographs, once:
 *
 *   node scripts/soften-meadow.mjs
 *
 * Half the photographs' size, blurred by 9 px, 21 to 27 KB each (a lower quality showed blocks in the
 * sky). Blurring them live behind a page cost 5 frames a second and jumped
 * (docs/frontend/research-2026-12-23/README.md). Uses the browser that
 * Playwright drives (Edge on Windows), so no image library is needed.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const folder = new URL("../public/meadow/", import.meta.url);
const SIZE = { width: 836, height: 470 };
const BLUR = 9;
const QUALITY = 0.96;

const browser = await chromium.launch(process.platform === "win32" ? { channel: "msedge" } : {});
const page = await browser.newPage();
for (const name of ["day", "night"]) {
  const photo = `data:image/webp;base64,${(await readFile(new URL(`${name}.webp`, folder))).toString("base64")}`;
  const soft = await page.evaluate(
    async ({ photo, size, blur, quality }) => {
      const img = new Image();
      img.src = photo;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const c = canvas.getContext("2d", { alpha: false });
      c.imageSmoothingQuality = "high";
      // the plain picture first, so the edges of the blurred one never fade to black
      c.drawImage(img, 0, 0, size.width, size.height);
      c.filter = `blur(${blur}px)`;
      for (let i = 0; i < 3; i++) c.drawImage(img, 0, 0, size.width, size.height);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    },
    { photo, size: SIZE, blur: BLUR, quality: QUALITY },
  );
  const file = new URL(`${name}-soft.webp`, folder);
  await writeFile(file, Buffer.from(soft, "base64"));
  console.log(fileURLToPath(file), Math.round((soft.length * 0.75) / 1024), "KB");
}
await browser.close();
