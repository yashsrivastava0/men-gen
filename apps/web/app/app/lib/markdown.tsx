/**
 * The package's document (markdown the program printed from its records) as page elements. Only the few
 * things that document uses: headings, lists, tables, bold and code. Nothing is read as HTML: every
 * character the person or a model wrote stays text.
 */
import { Fragment, type ReactNode } from "react";

export type Block =
  | { k: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { k: "text"; text: string }
  | { k: "quote"; text: string }
  | { k: "code"; text: string }
  | { k: "rule" }
  | { k: "list"; ordered: boolean; items: { text: string; depth: number }[] }
  | { k: "table"; head: string[]; rows: string[][] };

const HEADING = /^(#{1,6})\s+(.*)$/;
const ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const RULE = /^\s*(-{3,}|\*{3,})\s*$/;
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.replaceAll("\\|", "|").trim());

export function parse(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const heading = HEADING.exec(line);
    if (!line.trim()) i += 1;
    else if (heading) {
      out.push({ k: "heading", level: Math.min(4, heading[1]?.length ?? 1) as 1, text: heading[2] ?? "" });
      i += 1;
    } else if (line.startsWith("```")) {
      const code: string[] = [];
      for (i += 1; i < lines.length && !lines[i]?.startsWith("```"); i += 1) code.push(lines[i] ?? "");
      out.push({ k: "code", text: code.join("\n") });
      i += 1;
    } else if (RULE.test(line)) {
      out.push({ k: "rule" });
      i += 1;
    } else if (line.trim().startsWith("|") && DIVIDER.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; (lines[i] ?? "").trim().startsWith("|"); i += 1) rows.push(cells(lines[i] ?? ""));
      out.push({ k: "table", head, rows });
    } else if (ITEM.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: { text: string; depth: number }[] = [];
      for (; i < lines.length; i += 1) {
        const m = ITEM.exec(lines[i] ?? "");
        if (m) items.push({ text: m[3] ?? "", depth: Math.min(3, Math.floor((m[1]?.length ?? 0) / 2)) });
        else if (/^\s{2,}\S/.test(lines[i] ?? "") && items.length > 0) {
          const last = items[items.length - 1];
          if (last) last.text += ` ${(lines[i] ?? "").trim()}`;
        } else break;
      }
      out.push({ k: "list", ordered, items });
    } else if (line.startsWith(">")) {
      const quote: string[] = [];
      for (; (lines[i] ?? "").startsWith(">"); i += 1) quote.push((lines[i] ?? "").replace(/^>\s?/, ""));
      out.push({ k: "quote", text: quote.join(" ") });
    } else {
      const text: string[] = [line.trim()];
      for (i += 1; i < lines.length; i += 1) {
        const next = lines[i] ?? "";
        if (!next.trim() || HEADING.test(next) || ITEM.test(next) || /^(\s*\||>|```)/.test(next)) break;
        text.push(next.trim());
      }
      out.push({ k: "text", text: text.join(" ") });
    }
  }
  return out;
}

/** `**bold**` and `` `code` `` inside a line. */
export function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-[640]">
        {part.slice(2, -2)}
      </strong>
    ) : part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code key={i} className="rounded bg-sunk px-1 font-mono text-[0.9em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="t-body flex flex-col gap-2.5 break-words">
      {parse(text).map((b, i) => {
        switch (b.k) {
          case "heading": {
            const H = `h${Math.min(6, b.level + 1)}` as "h2";
            return (
              <H key={i} className={b.level <= 2 ? "t-lead mt-3" : "t-label mt-1.5"}>
                {inline(b.text)}
              </H>
            );
          }
          case "text":
            return <p key={i}>{inline(b.text)}</p>;
          case "quote":
            return (
              <blockquote key={i} className="border-l-2 border-line-strong pl-3 text-ink-soft">
                {inline(b.text)}
              </blockquote>
            );
          case "code":
            return (
              <pre key={i} className="overflow-x-auto rounded-[10px] bg-sunk p-3 font-mono text-[13px]">
                {b.text}
              </pre>
            );
          case "rule":
            return <hr key={i} className="border-line" />;
          case "list": {
            const L = b.ordered ? "ol" : "ul";
            return (
              <L key={i} className={b.ordered ? "list-decimal pl-6" : "list-disc pl-5"}>
                {b.items.map((item, n) => (
                  <li key={n} style={item.depth ? { marginLeft: `${item.depth}rem` } : undefined}>
                    {inline(item.text)}
                  </li>
                ))}
              </L>
            );
          }
          default:
            return (
              <div key={i} className="scrollbar-soft overflow-x-auto">
                <table className="t-small w-full border-collapse text-left">
                  <thead>
                    <tr>
                      {b.head.map((c, n) => (
                        <th key={n} className="border-b border-line-strong px-2 py-1.5 align-top">
                          {inline(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((c, n) => (
                          <td key={n} className="border-b border-line px-2 py-1.5 align-top">
                            {inline(c)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
