/** Turns the output of a failed web export into problems with a file and a line. */
import { clean, problem } from './common.ts';
import type { Problem } from './types.ts';

const RULES: { find: RegExp; make: (m: RegExpMatchArray) => { file: string; line: number | null; message: string; symbol?: string } }[] = [
  { find: /SyntaxError:\s*(?:\[[^\]]*\]\s*)?([^\s:]+\.[cm]?[jt]sx?):\s*([^\n]*?)\s*\((\d+):\d+\)/g, make: (m) => ({ file: m[1]!, line: Number(m[3]), message: m[2]! }) },
  { find: /Unable to resolve (?:module )?["']?([^\s"']+)["']? from ["']?([^\s"':]+)["']?/g, make: (m) => ({ file: m[2]!, line: null, symbol: m[1]!, message: `'${m[1]}' does not exist. Import a file that exists or a library of package.json` }) },
  { find: /^\s*(?:ERROR|Error:?)\s+([^\s:()]+\.[cm]?[jt]sx?)[:(](\d+)[^\n]*?[:)]\s*([^\n]+)/gm, make: (m) => ({ file: m[1]!, line: Number(m[2]), message: m[3]! }) },
];

export function parseBuildErrors(output: string, appDir: string): Problem[] {
  const text = clean(output, appDir);
  const found = new Map<string, Problem>();
  for (const rule of RULES) {
    for (const match of text.matchAll(rule.find)) {
      const { file, message, symbol } = rule.make(match);
      let { line } = rule.make(match);
      if (line === null) {
        // Metro prints the code frame after the sentence: "> 11 | import …"
        const frame = /^\s*>\s*(\d+)\s*\|/m.exec(text.slice(match.index, match.index + 1500));
        if (frame) line = Number(frame[1]);
      }
      const path = file.replace(/^\.\//, '');
      found.set(`${path}|${line}|${message}`, problem('build', message, { file: path, line, symbol: symbol ?? null }));
    }
  }
  if (found.size) return [...found.values()].sort((a, b) => `${a.file}${a.line}`.localeCompare(`${b.file}${b.line}`));
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const first = lines.findIndex((l) => /error|failed|cannot/i.test(l));
  return [problem('build', lines.slice(first < 0 ? -8 : first, first < 0 ? undefined : first + 6).join('\n') || 'the web build failed without a message')];
}
