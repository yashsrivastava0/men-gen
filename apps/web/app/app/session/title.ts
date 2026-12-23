const JOINERS = new Set(
  "a an and at by for from in into of on or our my so that the their through to where who with your".split(
    " ",
  ),
);
const OPENERS = /^(an? )?(mobile )?(app|application|website|platform|tool)( for| to| that| where| which)? /i;

/** A short name for a project from its idea: the first words, cut at a natural break. */
export function titleFromIdea(idea: string): string {
  const clean = idea
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
  const all = (clean.replace(OPENERS, "") || clean).split(" ");
  const joiner = (w: string | undefined) => JOINERS.has((w ?? "").toLowerCase().replace(/[,;:]$/, ""));
  let words = all.slice(0, 7);
  // a long idea is cut at a natural break ("Let members book yoga classes | and buy passes")
  if (all.length > 7) {
    const cut = words.findLastIndex((w, i) => i >= 3 && joiner(w));
    if (cut > 0) words = words.slice(0, cut);
  }
  // and a title never ends on a joining word ("... appointments at our")
  while (words.length > 2 && joiner(words.at(-1))) words.pop();
  const title = words.join(" ").replace(/[,;:]$/, "");
  return title.length > 0 ? title.charAt(0).toUpperCase() + title.slice(1) : "New app";
}
