// Pure helpers of scripts/import-reference.mjs (unit-tested in tests/unit/reference-import.test.ts).

/** The light a picture belongs to, from words in its file name or folder; day when nothing says. */
export function phaseFromName(name) {
  const n = name.toLowerCase();
  if (/(night|moon|dark|stars?)\b/.test(n)) return "night";
  if (/(dawn|morning|sunrise)\b/.test(n)) return "dawn";
  if (/(golden|sunset|evening|dusk)\b/.test(n)) return "golden";
  return "day";
}

/** A wide landscape big enough to fill a screen: a candidate for the meadow background. */
export function isBackgroundCandidate(img) {
  const aspect = img.width / img.height;
  return img.width >= 1200 && aspect >= 1.4 && aspect <= 2.4;
}

/**
 * Picks one background per light. Prefers pictures from the meadow prototype (path mentions
 * meadow or breeze), then the larger one. Returns { day, dawn?, golden?, night? }; day falls back
 * to the best candidate of any light so there is always one.
 */
export function pickBackgrounds(images) {
  const candidates = images.filter(isBackgroundCandidate);
  const score = (img) => (/(meadow|breeze)/i.test(img.path) ? 1e9 : 0) + img.width * img.height;
  const byScore = candidates.slice().sort((a, b) => score(b) - score(a));
  const picked = {};
  for (const img of byScore) {
    const phase = phaseFromName(img.path);
    if (!picked[phase]) picked[phase] = img;
  }
  if (!picked.day && byScore[0]) picked.day = byScore[0];
  return picked;
}

/**
 * The horizon from per-row colour means (top to bottom, 0..255): the first row after which most
 * of the next rows are clearly green (meadow) rather than blue (sky). Returns 0..1 from the top,
 * clamped to 0.35..0.85; 0.6 when nothing clear is found.
 */
export function horizonFromRows(rows) {
  const green = rows.map((r) => r.g - r.b > 6 && r.g >= r.r * 0.8);
  const span = Math.max(4, Math.round(rows.length * 0.05));
  for (let i = Math.round(rows.length * 0.2); i < rows.length - span; i++) {
    let n = 0;
    for (let k = 0; k < span; k++) if (green[i + k]) n++;
    if (n / span >= 0.85) return Math.min(0.85, Math.max(0.35, i / rows.length));
  }
  return 0.6;
}

/** Data URIs of pictures inside an HTML, CSS or JS text: [{ mime, base64 }]. */
export function dataUrisIn(text) {
  const found = [];
  const re = /data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) found.push({ mime: m[1], base64: m[2] });
  return found;
}
