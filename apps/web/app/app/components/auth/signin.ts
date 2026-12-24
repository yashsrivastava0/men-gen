/**
 * Rules of the example sign-in (no account, no password, nothing leaves the browser). Pure
 * functions, so they are tested on their own (tests/unit/screens-signin.test.ts).
 */

/** Where to go when the address names no destination. */
export const DEFAULT_NEXT = "/app";

/**
 * The `next` destination from the address, kept inside this site: a path that starts with one
 * "/" (not "//", not "/\", no scheme, no control characters). Anything else gives the default,
 * so a crafted link cannot send someone to another site after they sign in.
 */
export function safeNext(raw: string | null | undefined, fallback: string = DEFAULT_NEXT): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what we reject
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  if (value.startsWith("/sign-in")) return fallback;
  return value;
}

/** A light check for "looks like an email address"; the demo never sends anything. */
export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * A display name from an email address's local part: "asha.rao@x.com" gives "Asha Rao".
 * Numbers and separators are dropped; nothing usable gives "You".
 */
export function nameFromEmail(email: string): string {
  const local = email.trim().split("@")[0] ?? "";
  const words = local
    .replace(/\+.*$/, "")
    .split(/[._\-\s]+/)
    .map((w) => w.replace(/[^\p{L}]/gu, ""))
    .filter((w) => w.length > 0)
    .slice(0, 3)
    .map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase());
  const name = words.join(" ");
  return name.length > 0 ? name.slice(0, 40) : "You";
}
