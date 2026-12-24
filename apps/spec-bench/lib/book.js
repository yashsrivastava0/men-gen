/* A build book, pure helpers: the files in groups, and what to ask "why" about for a clicked line. */

const GROUPS = [
  ["Start", (p) => p.indexOf("/") === -1],
  ["Works", (p) => p.startsWith("works/") && !p.startsWith("works/paths/")],
  ["Paths", (p) => p.startsWith("works/paths/")],
  ["Looks", (p) => p.startsWith("looks/")],
  ["Words", (p) => p.startsWith("words/")],
  ["Plan", (p) => p.startsWith("build/")],
];

/** [{title, files[]}] in a fixed order; a file of no known group is listed with the start. */
export function groupFiles(paths) {
  const list = (Array.isArray(paths) ? paths : []).filter((p) => typeof p === "string" && !p.endsWith(".svg"));
  const out = GROUPS.map(([title, mine]) => ({ title: title, files: list.filter(mine) }));
  out[0].files = out[0].files.concat(list.filter((p) => !GROUPS.some(([, mine]) => mine(p))));
  return out.filter((g) => g.files.length);
}

export const nameOfFile = (path) => String(path).split("/").pop().replace(/\.md$/, "");

const NUMBER = /\b[A-Z]{2,4}-[0-9]{1,4}(?:\.[A-Za-z0-9_]+)*/;

/** The number a line speaks of, else its words; "" for a line that says nothing to follow. */
export function questionOf(line, path) {
  const text = String(line || "");
  const found = NUMBER.exec(text);
  if (found) return found[0];
  const words = text.replace(/[#>*`|_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (words.length < 4) return NUMBER.exec(String(path || "")) ? NUMBER.exec(String(path))[0] : "";
  return words.slice(0, 160);
}

/** The number of the sheet itself, such as SCR-003 for works/screens/SCR-003.md; "" when it has none. */
export function numberOfSheet(path) {
  const found = NUMBER.exec(nameOfFile(path));
  return found ? found[0] : "";
}
