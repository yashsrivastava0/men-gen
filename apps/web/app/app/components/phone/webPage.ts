import type { PreviewBlock, PreviewScreen } from "./types";

/**
 * A screen's parts, laid out the way a portal at a desk is: figures across the top, a list as a table, facts
 * and notices beside it, the first button at the top right. The browser window and its small picture on the
 * map are both drawn from this, so they show the same page.
 */

type Kind = PreviewBlock["kind"];
export type Of<K extends Kind> = Extract<PreviewBlock, { kind: K }>;

/** Neighbours of the same kind, with the heading that stood above them. */
export interface Piece {
  title?: string;
  blocks: PreviewBlock[];
}

export interface WebPage {
  title: string;
  subtitle?: string;
  menu?: { items: string[]; active: number };
  action?: Of<"button">;
  figures: Of<"stat">["items"];
  /** The wide column, and the narrow one beside it; without that the page is one column. */
  main: Piece[];
  side: Piece[];
}

const SIDE: ReadonlySet<Kind> = new Set<Kind>(["row", "progress", "notice", "toggle", "button"]);

/** Roughly how many lines of a table each part is high, and how many run just past the foot of a page. */
const LINES: Partial<Record<Kind, number>> = {
  hero: 2.6,
  chart: 4.6,
  map: 5.4,
  calendar: 8,
  chat: 9,
  field: 0.9,
};
const PAGE = 13;

export function layOut(screen: PreviewScreen): WebPage {
  const main: Piece[] = [];
  const side: Piece[] = [];
  const page: WebPage = { title: screen.name, figures: [], main, side };
  let heading: string | undefined;
  let last: Piece | undefined;
  for (const block of screen.blocks) {
    if (block.kind === "appbar") {
      page.title = block.title || page.title;
      page.subtitle = block.subtitle;
    } else if (block.kind === "tabs") {
      page.menu = { items: block.items.map((i) => i.label), active: block.active };
    } else if (block.kind === "stat") {
      page.figures.push(...block.items);
    } else if (block.kind === "section") {
      heading = block.title;
      last = undefined;
    } else if (block.kind === "button" && !page.action && block.tone !== "secondary") {
      page.action = block;
    } else if (last && last.blocks[0]?.kind === block.kind) {
      last.blocks.push(block);
    } else {
      last = { title: heading, blocks: [block] };
      heading = undefined;
      (SIDE.has(block.kind) ? side : main).push(last);
    }
  }
  goOn(page);
  // a page with only facts shows them in the wide column
  return main.length > 0 ? page : { ...page, main: side, side: [] };
}

/** A sketch has no idea how long a list is: at a desk its last table goes on past the foot of the page. */
function goOn({ main, figures }: WebPage) {
  const end = main.at(-1)?.blocks;
  const pattern = end?.at(-1);
  if (!end || pattern?.kind !== "item" || pattern.title) return;
  const lines = (p: Piece) =>
    (p.title === undefined ? 0 : 0.8) + p.blocks.reduce((sum, b) => sum + (LINES[b.kind] ?? 1), 0);
  let spare = PAGE - (figures.length > 0 ? 1.8 : 0) - main.reduce((sum, p) => sum + lines(p), 0);
  for (; spare >= 1; spare--) end.push(pattern);
}
