import {
  briefNumbers,
  linesOf,
  saysOneLine,
  screensByArea,
  shownBrief,
  sourceOf,
} from "~/components/brief/brief";
import type { Approval, Assumption, BriefDoc, BriefRow, PlanArea } from "./types";
import { SOURCE_LABEL } from "./wording";

/**
 * The Brief as a Markdown file: the same words as on the page, with the source of every line, so it can
 * be read, mailed and kept without us. tests/unit/brief-text.test.ts.
 */
export function briefText(
  brief: BriefDoc,
  { approval, areas }: { approval?: Approval; areas?: readonly PlanArea[] } = {},
): string {
  const { sections, assumed } = shownBrief(brief);
  const parts = [
    `# ${plain(brief.title)}`,
    saysOneLine(brief) ? "" : plain(brief.oneLine),
    approval
      ? `Version ${brief.version}, approved by ${plain(approval.by)} on ${dateText(approval.at)}.`
      : `Version ${brief.version}, not approved yet.`,
    briefNumbers(brief).length > 0 ? `${briefNumbers(brief).join(", ")}.` : "",
    ...sections.map((s) => part(s.title, s.rows.map(rowText))),
    part("What we assumed", assumed.map(assumptionText)),
    part(
      "Still open",
      brief.open.map((o) => `- ${plain(o.text)}`),
    ),
    part(
      "What we look up next",
      brief.lookup.map((l) => `- ${plain(l.text)}`),
    ),
    part(
      "The screens we have in mind",
      screensByArea(brief.screens, areas).map((a) =>
        [
          ...(a.name ? [`### ${plain(a.name)}\n`] : []),
          ...a.screens.map((x) => `- **${plain(x.name)}:** ${plain(x.purpose)}`),
        ].join("\n"),
      ),
      "\n\n",
    ),
    `Fingerprint of this version: \`${brief.hash}\``,
  ];
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

const part = (title: string, lines: string[], between = "\n") =>
  lines.length > 0 ? `## ${plain(title)}\n\n${lines.join(between)}` : "";

function rowText(row: BriefRow): string {
  if (row.missing) return `- **${plain(row.label)}:** not said yet`;
  const lines = linesOf(row.value).map(plain);
  const tag = row.tag ? ` [${plain(row.tag)}]` : "";
  const from = row.quote
    ? `${SOURCE_LABEL[row.source]}: “${plain(row.quote)}”`
    : `${SOURCE_LABEL[row.source]}.`;
  const more = [...(row.note ? [plain(row.note)] : []), from].map((t) => `  _${t}_`);
  if (lines.length < 2)
    return [`- **${plain(row.label)}:** ${lines[0] ?? ""}${tag}  `, more.join("  \n")].join("\n");
  return [`- **${plain(row.label)}:**${tag}`, ...lines.map((l) => `  - ${l}`), "", more.join("  \n")].join(
    "\n",
  );
}

const STATE = { keep: "Kept.", change: "Changed.", none: "Not checked; it stays as it is." } as const;

function assumptionText(a: Assumption): string {
  const own = sourceOf(a) === "you";
  return [
    `- **${plain(own ? (a.value ?? a.text) : a.text)}**  `,
    own ? `  Instead of: ${plain(a.text)}  ` : `  Why: ${plain(a.why)}  `,
    ...(a.effect && !own ? [`  If not: ${plain(a.effect)}  `] : []),
    `  _${STATE[a.decision ?? "none"]}_`,
  ].join("\n");
}

const dateText = (at: number) =>
  new Date(at).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" });

/** What people and models wrote stays text: nothing in it turns into Markdown, a link or HTML. */
const plain = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/([\\`*_[\]<>#|~])/g, "\\$1");
