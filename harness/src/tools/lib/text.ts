/** Makes results short and equal for equal input: no colours, ports or machine paths; long output keeps its two ends (design 5.3). */
import { readdir } from 'node:fs/promises';
import { HARNESS_ROOT, inBoxFolder, redact, sha256, writeBoxFile } from '../../core/index.ts';
import type { Session } from './types.ts';

export const MAX_LINES = 600;
/** About 4,500 tokens: a result is read again with every later turn, and the whole text is one read away. */
export const MAX_BYTES = 16 * 1024;
/** One read of a file: about 7,000 tokens. The rest comes with offset. */
export const READ_BYTES = 24 * 1024;
/** One read of the whole book or app model: a worker's package already holds its part of them. */
export const WHOLE_BOOK_BYTES = 6 * 1024;

export function cleanText(s: Session, text: string): string {
  const { paths } = s.deps;
  let out = text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\r\n/g, '\n').replace(/^.*\r(?!\n)/gm, '');
  for (const root of [s.copy, `/private${s.copy}`]) out = out.replaceAll(`file://${root}/`, '').replaceAll(`${root}/`, '').replaceAll(root, '.');
  for (const [folder, name] of [[paths.libraries, 'node_modules'], [paths.live, 'live'], [paths.root, 'build'], [HARNESS_ROOT, 'harness']] as const) out = out.replaceAll(folder, name);
  return out.replace(/\b(localhost|127\.0\.0\.1):\d{2,5}\b/g, '$1');
}

const numbers = new WeakMap<Session, Map<string, number>>();

/** Keeps the first and last part; the whole text goes to .out/tool/<n>.txt. The same text gets the same number. */
export async function cap(s: Session, text: string, maxBytes = MAX_BYTES, maxLines = MAX_LINES): Promise<string> {
  const lines = text.split('\n');
  if (lines.length <= maxLines && Buffer.byteLength(text) <= maxBytes) return text;
  const seen = numbers.get(s) ?? new Map<string, number>();
  numbers.set(s, seen);
  const hash = sha256(text);
  let n = seen.get(hash);
  if (n === undefined) {
    const used = (await inBoxFolder(s.copy, '.out/tool', (at) => readdir(at)).catch(() => [])).map((f) => Number.parseInt(f, 10)).filter(Number.isFinite);
    n = Math.max(0, ...used, ...seen.values()) + 1;
    seen.set(hash, n);
    await writeBoxFile(s.copy, `.out/tool/${n}.txt`, redact(text)); // a command may have put a link there
  }
  const half = Math.floor(maxBytes / 2);
  const head = lines.slice(0, Math.floor(maxLines / 2)).join('\n').slice(0, half);
  const tail = lines.slice(-Math.floor(maxLines / 2)).join('\n').slice(-half);
  return `${head}\n[... cut: ${lines.length} lines in all. full: .out/tool/${n}.txt ...]\n${tail}`;
}
