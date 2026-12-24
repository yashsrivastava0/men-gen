/*
 * Just enough markdown for the long document of a package: headings, paragraphs, lists, tables, rules, bold,
 * italic and code. It only ever gives back words and their kind, so nothing in the text can become a tag, a
 * script or a link (tests/unit/markdown.test.ts). No React here.
 */

export interface Span {
  text: string;
  bold?: true;
  italic?: true;
  code?: true;
}

export type Block =
  | { kind: "heading"; level: 1 | 2 | 3 | 4; spans: Span[] }
  | { kind: "text"; spans: Span[] }
  | { kind: "list"; ordered: boolean; items: { depth: number; spans: Span[] }[] }
  | { kind: "table"; head: Span[][]; rows: Span[][][] }
  | { kind: "code"; text: string }
  | { kind: "rule" };

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|(?<![\p{L}\p{N}*])\*[^*\s][^*]*\*(?![\p{L}\p{N}*]))/u;

export function spans(line: string): Span[] {
  return line
    .split(INLINE)
    .filter(Boolean)
    .map((part): Span => {
      if (
        part.length > 4 &&
        (part.startsWith("**") || part.startsWith("__")) &&
        part.endsWith(part.slice(0, 2))
      )
        return { text: part.slice(2, -2), bold: true };
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
        return { text: part.slice(1, -1), code: true };
      if (part.length > 2 && part.startsWith("*") && part.endsWith("*"))
        return { text: part.slice(1, -1), italic: true };
      return { text: part };
    });
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => spans(c.trim()));

export function blocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let words: string[] = [];
  const flush = () => {
    if (words.length > 0) out.push({ kind: "text", spans: spans(words.join(" ")) });
    words = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    const heading = line.match(HEADING);
    const item = line.match(ITEM);
    if (line.trim().startsWith("```")) {
      flush();
      const code: string[] = [];
      while (++i < lines.length && !(lines[i] as string).trim().startsWith("```"))
        code.push(lines[i] as string);
      out.push({ kind: "code", text: code.join("\n") });
    } else if (heading) {
      flush();
      const level = Math.min(4, (heading[1] as string).length) as 1 | 2 | 3 | 4;
      out.push({ kind: "heading", level, spans: spans(heading[2] as string) });
    } else if (RULE.test(line)) {
      flush();
      out.push({ kind: "rule" });
    } else if (line.trim().startsWith("|") && DIVIDER.test(lines[i + 1] ?? "")) {
      flush();
      const head = cells(line);
      const rows: Span[][][] = [];
      for (i += 2; i < lines.length && (lines[i] as string).trim().startsWith("|"); i++)
        rows.push(cells(lines[i] as string));
      i--;
      out.push({ kind: "table", head, rows });
    } else if (item) {
      flush();
      const ordered = item[2] !== undefined;
      const entry = {
        depth: Math.min(2, Math.floor((item[1] as string).length / 2)),
        spans: spans(item[3] as string),
      };
      const last = out.at(-1);
      if (last?.kind === "list" && (entry.depth > 0 || last.ordered === ordered)) last.items.push(entry);
      else out.push({ kind: "list", ordered, items: [entry] });
    } else if (!line.trim()) flush();
    // a quote is read as its words
    else words.push(line.trim().replace(/^>\s?/, ""));
  }
  flush();
  return out;
}
