/** Starts the server with the environment of contract.ts, says READY <port>, and ends cleanly on SIGTERM. */
import { join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { app } from '@generated/app';
import { calls } from '@generated/calls';
import { demoSets } from '@generated/demo';
import { messages } from '@generated/links';
import { navigation } from '@generated/routes';
import { inputs, outputs } from '@generated/schemas';
import { handlers } from '@generated/server/registry';
import { shapeVersion, tables } from '@generated/tables';
import { words } from '@generated/words';
import { extra } from '../../shared/demo';
import { upgrades } from '../../shared/upgrades';
import { SERVER_READY } from '../contract';
import { createApp } from './app';
import { createLog, describeError } from './log';
import { openStore } from './store';
import type { Generated, Mode } from './types';

const env = process.env, root = resolve(import.meta.dirname, '../..');
const mode = (env.MDE_MODE || 'preview') as Mode;
if (!['preview', 'test', 'production'].includes(mode)) { console.error(`error bad_setting: MDE_MODE is "${mode}". Use preview, test or production`); process.exit(1); }
const folder = env.MDE_DATA ? resolve(env.MDE_DATA) : '', version = env.MDE_VERSION ?? '';
const log = createLog({ file: env.MDE_LOG ?? '', build: env.MDE_BUILD ?? '', version });

async function start(): Promise<void> {
  const generated = { app, calls, handlers, inputs, outputs, tables, shapeVersion, demoSets, extra, messages, navigation, words } as unknown as Generated;
  const store = await openStore(env.MDE_STORE || 'memory', { tables, shapeVersion, appId: app.slug, appVersion: version, folder, upgrades, flush: mode !== 'test', say: (text) => log.line('warn', { text }) });
  const server = createApp({ generated, store, mode, log, version, web: env.MDE_WEB ? resolve(env.MDE_WEB) : '', files: folder && join(folder, 'files'), pictures: join(root, 'shared/demo/pictures') });
  await server.start(mode === 'production' ? 'empty' : 'typical');
  const ticker = setInterval(() => { if (!server.clock.held()) server.jobs.tick().catch((error: unknown) => log.line('error', { outcome: 'crash', error: describeError(error) })); }, 1000);
  const http = serve({ fetch: server.hono.fetch, port: Number(env.MDE_PORT || 0), hostname: env.MDE_HOST || '127.0.0.1' }, (info) => console.log(`${SERVER_READY} ${info.port}`));
  let ending = false;
  const end = async () => {
    if (ending) return;
    ending = true;
    clearInterval(ticker);
    http.close();
    await store.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void end());
  process.on('SIGINT', () => void end());
}
start().catch((error: unknown) => {
  log.line('error', { outcome: 'crash', error: describeError(error) });
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
