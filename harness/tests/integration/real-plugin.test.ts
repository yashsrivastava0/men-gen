/**
 * A real MCP server as a plug-in (M13): Playwright's own (`playwright mcp`, shipped with the installed library; no key,
 * no paid service). The host starts it, a worker's tools open a page of this machine in it, and its picture arrives.
 */
import { createServer, type Server } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { fence } from '../../src/context/text.ts';
import type { PluginHost, TaskRecord, ToolResult } from '../../src/contracts/index.ts';
import { HARNESS_ROOT, findBrowser } from '../../src/core/index.ts';
import { createPlugins } from '../../src/plugins/index.ts';

const told: string[] = [];
let host: PluginHost;
let web: Server;
let address = '';
let out = '';
const browser = findBrowser(chromium.executablePath());

beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'real-plugin-'));
  web = createServer((_request, answer) => {
    answer.writeHead(200, { 'content-type': 'text/html' });
    answer.end('<title>Tickets</title><body style="background:#fff"><h1>Ticket 42: the back door sticks</h1>');
  });
  await new Promise<void>((done) => web.listen(0, '127.0.0.1', done));
  address = `http://127.0.0.1:${(web.address() as { port: number }).port}/`;
  host = createPlugins({
    plugins: {
      browser: {
        command: [process.execPath, join(HARNESS_ROOT, 'node_modules/playwright/cli.js'), 'mcp', '--headless', '--isolated', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), ...(browser ? ['--executable-path', browser] : ['--browser', 'chromium']), '--output-dir', out],
        jobs: ['fixer'], tools: ['browser_navigate', 'browser_snapshot', 'browser_take_screenshot'], timeout_s: 90,
      },
    },
    env: { PATH: process.env['PATH'], HOME: process.env['HOME'] }, cwd: out, fence, maxSidePx: 400,
    warn: (_plugin, say) => void told.push(say),
  });
  await host.start();
}, 120_000);

afterAll(async () => {
  await host?.close();
  web?.close();
  if (out) await rm(out, { recursive: true, force: true });
});

const call = (name: string, input: Record<string, unknown>): Promise<ToolResult> =>
  host.toolsFor('fixer').find((tool) => tool.name === name)!.run(input, { signal: new AbortController().signal, task: {} as TaskRecord });

it('starts, offers the allowed tools to the role, opens a page, reads it and gives its picture', async () => {
  expect(told).toEqual([]);
  expect(host.toolsFor('fixer').map((tool) => tool.name)).toEqual(['browser__browser_navigate', 'browser__browser_snapshot', 'browser__browser_take_screenshot']);
  expect(host.toolsFor('screen')).toEqual([]);

  const opened = await call('browser__browser_navigate', { url: address });
  expect(opened.error, opened.text).toBeUndefined();
  const read = await call('browser__browser_snapshot', {});
  expect(read.text).toContain('Ticket 42: the back door sticks');
  expect(read.text).toContain('<data from="the plug-in browser"');

  const shot = await call('browser__browser_take_screenshot', {});
  expect(shot.error, shot.text).toBeUndefined();
  expect(shot.pictures, shot.text).toHaveLength(1);
  const size = await sharp(Buffer.from(shot.pictures![0]!.base64, 'base64')).metadata();
  expect(Math.max(size.width!, size.height!)).toBeLessThanOrEqual(400);
}, 180_000);
