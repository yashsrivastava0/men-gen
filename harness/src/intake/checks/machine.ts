/** M1 to M8 and B23: this Mac, the template and what the runtime can do. Every look at the machine can be replaced in a test. */
import { execFile } from 'node:child_process';
import { statfs } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import type { BuildPaths, IntakeItem } from '../../contracts/index.ts';
import { exists, readJson } from '../../core/index.ts';
import type { Book } from '../book-schema.ts';
import { item, notRun } from './item.ts';

export interface Machine {
  node(): string;
  git(): Promise<string | null>;
  freeDiskGb(dir: string): Promise<number>;
  hasPath(path: string): Promise<boolean>;
  chromium(): Promise<string | null>; // path of the browser, null when it is not installed
  portFree(port: number): Promise<boolean>;
}

export const thisMachine: Machine = {
  node: () => process.versions.node,
  git: () => new Promise((done) => execFile('git', ['--version'], { timeout: 10_000 }, (error, out) => done(error ? null : out.trim()))),
  async freeDiskGb(dir) {
    let at = dir;
    while (!(await exists(at)) && join(at, '..') !== at) at = join(at, '..');
    const disk = await statfs(at);
    return (disk.bavail * disk.bsize) / 1e9;
  },
  hasPath: exists,
  async chromium() {
    const { chromium } = await import('playwright');
    const path = chromium.executablePath();
    return (await exists(path)) ? path : null;
  },
  portFree: (port) => new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen(port, '127.0.0.1', () => server.close(() => done(true)));
  }),
};

export async function checkMachine(m: Machine, paths: BuildPaths, o: { freeMinGb: number; port: number }): Promise<IntakeItem[]> {
  const [major = 0, minor = 0] = m.node().split('.').map(Number);
  const git = await m.git();
  const free = await m.freeDiskGb(paths.root);
  const libraries = await m.hasPath(join(paths.libraries, 'expo'));
  const browser = await m.chromium().catch(() => null);
  const tools = [...(major > 24 || (major === 24 && minor >= 3) ? [] : [`Node ${m.node()}`]), ...(git ? [] : ['git is missing'])];
  return [
    item('M1', 'block', tools, 'This Mac lacks a tool the harness needs.', 'Install Node 24.3 or later and git.', `Node ${m.node()} and ${git ?? 'git'}.`),
    item('M2', 'block', libraries ? [] : [paths.libraries], 'The libraries of the app template are not installed.', 'Run pnpm install in harness/template.', 'The template has its libraries.'),
    item('M3', 'block', free >= o.freeMinGb ? [] : [`${free.toFixed(1)} GB free`], `Less than ${o.freeMinGb} GB of the disk is free.`, 'Make room on the disk.', 'There is room on the disk.'),
    item('M4', 'block', (await m.portFree(o.port)) ? [] : [`port ${o.port}`], 'The port of the preview is taken.', 'Close the other program or change preview.port.', `Port ${o.port} is free.`),
    item('M5', 'block', browser ? [] : ['Chromium'], 'The browser for the checks is not installed.', 'Run: pnpm exec playwright install chromium.', 'The browser for the checks is installed; it was not started here.'),
    notRun('M6', 'warn', 'The bare template was not built here. The skeleton step builds it before any model is paid.'),
    notRun('M8', 'warn', 'No phone build was looked for. The preview says that the app never ran on a phone.'),
  ];
}

/** B23: does the runtime have each ability and message channel? "missing" in capabilities.json counts as no. */
export async function checkCapabilities(book: Book, paths: BuildPaths): Promise<IntakeItem> {
  const file = join(paths.template, 'runtime', 'capabilities.json');
  if (!(await exists(file))) return notRun('B23', 'block', 'The template has no runtime/capabilities.json, so the abilities were not compared.', 'Restore the template.');
  const can = await readJson<Record<string, unknown>>(file);
  const phone = (can['phone'] ?? {}) as Record<string, string>;
  const channels = Array.isArray(can['channels']) ? (can['channels'] as string[]) : [];
  const lacks = [
    ...book.phone.map((p) => p.ability).filter((a) => !phone[a] || phone[a] === 'missing').map((a) => `phone: ${a}`),
    ...[...new Set(book.messages.map((m) => m.channel))].filter((c) => !channels.includes(c)).map((c) => `message channel: ${c}`),
  ];
  return item('B23', 'block', lacks, 'The app needs abilities the runtime does not have.',
    'Add them to the runtime, or take them out of the book.', 'The runtime has every ability the book names.');
}
