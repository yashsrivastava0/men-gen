/** A port that is in use blocks no build: the next free one is taken, said in one line, and kept for the app. */
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { usePorts } from '../../../src/cli/ports.ts';
import { portFree } from '../../../src/core/index.ts';

const open: Server[] = [];
afterEach(() => { for (const s of open.splice(0)) s.close(); });
const take = (port: number): Promise<void> => new Promise((done) => { const s = createServer(); open.push(s); s.listen(port, '127.0.0.1', () => done()); });

/** Forty ports in a row that nobody uses now. */
async function quiet(): Promise<number> {
  for (let from = 21_000 + Math.floor(Math.random() * 20_000); ; from += 50) {
    if ((await Promise.all(Array.from({ length: 40 }, (_, i) => portFree(from + i)))).every(Boolean)) return from;
  }
}
async function app(at: number) {
  const buildsDir = await mkdtemp(join(tmpdir(), 'ports-'));
  const lines: string[] = [];
  const make = (name: string) => ({ paths: { root: join(buildsDir, name) }, config: { settings: { preview: { port: at } } } }) as never;
  const use = async (name = 'one', port: number | null = null) => {
    const harness = make(name) as { config: { settings: { preview: { port: number } } } };
    const page = await usePorts({ out: (l) => void lines.push(l), buildsDir }, harness as never, port);
    return [page, harness.config.settings.preview.port];
  };
  return { use, lines, buildsDir };
}

it('takes the usual ports and says nothing when they are free', async () => {
  const at = await quiet() + 1;
  const a = await app(at);
  expect([await a.use(), a.lines]).toEqual([[at - 1, at], []]);
});

it('takes the next free ones when they are in use, says so once, and keeps them for the app', async () => {
  const at = await quiet() + 1;
  const a = await app(at);
  await take(at);
  expect(await a.use()).toEqual([at - 1, at + 1]);
  expect(a.lines).toEqual([`Port ${at} is in use by another program: this app's preview uses ${at + 1}.`]);
  for (const s of open.splice(0)) await new Promise((done) => s.close(done));
  expect(await a.use()).toEqual([at - 1, at + 1]); // the old one is free again, but a saved link must go on working
  expect(a.lines).toHaveLength(1);
});

it('puts the page on --port and the preview one after it', async () => {
  const at = await quiet();
  expect(await (await app(at + 30)).use('one', at)).toEqual([at, at + 1]);
});

it('leaves the ports of an app that is being built now, although its preview has not started', async () => {
  const at = await quiet() + 1;
  const a = await app(at);
  await mkdir(join(a.buildsDir, 'other', 'state'), { recursive: true });
  await writeFile(join(a.buildsDir, 'other', 'state', 'ports.json'), JSON.stringify({ page: at - 1, preview: at, pid: process.pid }));
  expect(await a.use()).toEqual([at + 2, at + 1]);
});
