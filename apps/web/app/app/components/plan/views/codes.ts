/**
 * The files of a plan name things by codes: SCR-006 is a screen, ROL-002 a kind of user. The build needs
 * them; a person who opens a file is told in plain words what they are.
 */
const MEANS: Record<string, string> = {
  APP: "an app",
  MOD: "an area",
  SCR: "a screen",
  ROL: "a kind of user",
  ENT: "something the app keeps",
  FTR: "a feature",
  FLW: "a journey",
  US: "what a user wants to do",
  OP: "a request to the server",
  RUL: "a rule",
  INT: "an outside service",
  RI: "a finding of the research",
};

/** How many of them are explained: the ones the file uses most. */
const MOST = 5;

export interface Code {
  code: string;
  means: string;
}

export function codesIn(text: string): Code[] {
  const times = new Map<string, number>();
  for (const [, code] of text.matchAll(/\b([A-Z]{2,3})-S?\d+/g))
    if (code && MEANS[code]) times.set(code, (times.get(code) ?? 0) + 1);
  return [...times]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MOST)
    .map(([code]) => ({ code, means: MEANS[code] ?? "" }));
}

/** What a file is about when its own name is only a code: "the screen New booking". */
export function subjectOf(path: string, text: string): { kind: string; name: string } | null {
  const file = path.split("/").slice(-2).join("/");
  const code = file.match(/\b(APP|MOD|SCR)-S?\d+(?=[./])/)?.[1];
  // "id: SCR-006   kind: screen   name: New booking", or "# Customer Bookings" on its first line
  const name = text.match(/^id: .*\bname: (.+)$/m)?.[1] ?? text.match(/^# (.+?)(?: {2,}.*)?$/m)?.[1];
  if (!code || !name) return null;
  return { kind: (MEANS[code] ?? "").replace(/^an? /, ""), name: name.trim() };
}
