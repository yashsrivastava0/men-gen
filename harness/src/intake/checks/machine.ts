/** M1 to M8 and B23: this Mac, the template and what the runtime can do. Every look at the machine can be replaced in a test. */
import { execFile } from 'node:child_process';
import { readFile, statfs } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import type { BuildPaths, IntakeItem } from '../../contracts/index.ts';
import { exists, findBrowser, HARNESS_ROOT, readJson } from '../../core/index.ts';
import type { Book } from '../book-schema.ts';
import { item, notRun } from './item.ts';
import { checkLock, lockHeld } from './lock.ts';
import { availableMemoryGb, checkMemory } from './memory.ts';
import { buildBareTemplate, checkTemplate, type TemplateBuild } from './template.ts';

export interface Machine {
  node(): string;
  git(): Promise<string | null>;
  freeDiskGb(dir: string): Promise<number>;
  hasPath(path: string): Promise<boolean>;
  chromium(): Promise<string | null>; // path of the browser, null when it is not installed
  portFree(port: number): Promise<boolean>;
  sandbox(): Promise<string>; // '' when a boxed command runs, else why not
  freeMemoryGb(): Promise<number | null>; // null when this computer cannot say
  lockHeld(stateDir: string): Promise<boolean | null>; // is another harness process on this build?
  buildTemplate(paths: BuildPaths): Promise<TemplateBuild>; // the bare template, exported for web
  fontLibrary?(): Promise<ShippedFont[]>; // the families of harness/fonts/catalogue.json
}

export interface ShippedFont { family: string; package: string; installed: boolean }

export async function shippedFonts(packages: string = join(HARNESS_ROOT, 'node_modules')): Promise<ShippedFont[]> {
  const catalogue = join(HARNESS_ROOT, 'fonts/catalogue.json');
  if (!(await exists(catalogue))) return [];
  const { families } = await readJson<{ families: { family: string; from: string; files: { file: string }[] }[] }>(catalogue);
  return Promise.all(families.map(async ({ family, from, files }) => {
    const name = from.slice(0, from.lastIndexOf('@'));
    const there = await Promise.all(files.map(({ file }) => exists(join(packages, name, file))));
    return { family, package: name, installed: there.every(Boolean) };
  }));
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
    return findBrowser(chromium.executablePath());
  },
  sandbox: () => new Promise((done) => {
    // the same two boxes workspace/ uses; a part may not import another, so the one trial line stands here too
    const [name, tool, args] = process.platform === 'linux'
      ? ['bubblewrap', '/usr/bin/bwrap', ['--ro-bind', '/', '/', '--unshare-all', '/usr/bin/true']]
      : ['sandbox-exec', '/usr/bin/sandbox-exec', ['-p', '(version 1)(allow default)', '/usr/bin/true']];
    execFile(tool, args, { timeout: 10_000 }, (error) => done(error ? `${name}: ${error.message.split('\n')[0]}` : ''));
  }),
  portFree: (port) => new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen(port, '127.0.0.1', () => server.close(() => done(true)));
  }),
  freeMemoryGb: availableMemoryGb,
  lockHeld,
  buildTemplate: (paths) => buildBareTemplate(paths),
  fontLibrary: () => shippedFonts(),
};

export async function checkMachine(m: Machine, paths: BuildPaths, o: { freeMinGb: number; port: number; readyTtlS: number; live?: boolean }): Promise<IntakeItem[]> {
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
    item('M5', 'block', browser ? [] : ['Chromium'], 'The browser for the checks is not installed.', 'Run: pnpm exec playwright install chromium.', `The browser for the checks is installed (${browser}); it was not started here.`),
    // a real model's first command would be refused, after its plan was paid for
    item('M7', o.live ? 'block' : 'warn', [await m.sandbox()].filter(Boolean), 'The safety box around the commands of a worker does not work on this machine, and no real model builds without it.',
      process.platform === 'linux' ? 'Run: apt-get install bubblewrap.' : 'Start the harness outside any other sandbox.', 'A boxed command runs.'),
    notRun('M2', 'info', 'The lockfile of the template was not compared with the installed libraries.'),
    checkMemory(await m.freeMemoryGb().catch(() => null)),
    await checkLock(() => m.lockHeld(paths.state)),
    ...(await checkTemplate((p) => m.buildTemplate(p), paths, { libraries, ttlS: o.readyTtlS })),
    notRun('M8', 'warn', 'No phone build was looked for. The preview says that the app never ran on a phone.'),
  ];
}

/** B23: does the runtime have each ability and message channel? "missing" in capabilities.json counts as no. */
/** B22: the names START.md promises to every screen stand in the runtime's list of signatures. */
export async function checkFoundation(bookDir: string, paths: BuildPaths): Promise<IntakeItem> {
  const start = await readFile(join(bookDir, 'START.md'), 'utf8').catch(() => '');
  const sheet = await readFile(join(paths.template, 'runtime', 'api-sheet.txt'), 'utf8').catch(() => '');
  const part = /The foundation gives every screen these[^\n]*\n([\s\S]*?)(?:\n## |$)/.exec(start)?.[1];
  if (!part) return notRun('B22', 'block', 'START.md is missing or does not name what every screen gets, so the names were not compared.', 'Print the book again in agent 3.');
  if (!sheet) return notRun('B22', 'block', 'The template has no runtime/api-sheet.txt, so the names were not compared.', 'Restore the template.');
  const names = [...new Set([...part.matchAll(/`([A-Za-z]\w*)(?:\.<\w+>)?(?=[(`])/g)].map((m) => m[1]!))];
  const promised = names.filter((n) => part.includes(`\`${n}(`) || part.includes(`\`${n}.<`));
  const lacks = promised.filter((n) => !new RegExp(`\\b${n}\\b`).test(sheet));
  return item('B22', 'block', lacks, 'The book promises names the runtime does not have.', 'Add them to the runtime.', `The runtime has all ${promised.length} names the book promises.`);
}

export async function checkCapabilities(book: Book, paths: BuildPaths): Promise<IntakeItem> {
  const file = join(paths.template, 'runtime', 'capabilities.json');
  if (!(await exists(file))) return notRun('B23', 'block', 'The template has no runtime/capabilities.json, so the abilities were not compared.', 'Restore the template.');
  const can = await readJson<Record<string, unknown>>(file);
  const phone = (can['phone'] ?? {}) as Record<string, string>;
  const pack = await readJson<{ dependencies?: Record<string, string> }>(join(paths.template, 'package.json')).catch(() => null);
  const inside = { ...pack?.dependencies, 'React Native Share': 'part of react-native' } as Record<string, string>;
  const channels = Array.isArray(can['channels']) ? (can['channels'] as string[]) : [];
  const lacks = [
    ...book.phone.map((p) => p.ability).filter((a) => !phone[a] || phone[a] === 'missing').map((a) => `phone: ${a}`),
    ...(pack ? [...new Set(book.phone.map((p) => p.expo_part))].filter((x) => x && !inside[x]).map((x) => `library: ${x}`) : ['the package.json of the template']),
    ...[...new Set(book.messages.map((m) => m.channel))].filter((c) => !channels.includes(c)).map((c) => `message channel: ${c}`),
  ];
  return item('B23', 'block', lacks, 'The app needs abilities the runtime does not have.',
    'Add them to the runtime, or take them out of the book.', 'The runtime has every ability the book names.');
}
