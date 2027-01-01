/** An app error names positions in the bundle; the log must name the app's own file and line. */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { tinyServer } from './tiny-app.ts';

// generated line 2 column 10 is line 12 column 3 of the screen (mappings are "VLQ"; this one says just that)
const MAP = { version: 3, sections: [{ offset: { line: 0, column: 0 }, map: { version: 3, sources: ['/frontend/screens/SCR-001/Screen.tsx'], names: [], mappings: ';SAWE' } }] };

it('a screen error reaches the log with the file and line of the screen', async () => {
  const web = await mkdtemp(join(tmpdir(), 'web-maps-'));
  await mkdir(join(web, '_expo'), { recursive: true });
  await writeFile(join(web, '_expo/entry-1.js.map'), JSON.stringify(MAP));
  const made = await tinyServer('preview', { web });
  await made.ask('POST', '/_log', { lines: [{ level: 'error', text: 'screen_broken', stack: 'TypeError: x\n    at Screen (http://127.0.0.1:4100/_expo/entry-1.js:2:10)' }] });
  const line = made.server.log.last().at(-1) as Record<string, unknown>;
  expect([line.file, line.line]).toEqual(['frontend/screens/SCR-001/Screen.tsx', 12]);
  expect(line.stack).toContain('at Screen (frontend/screens/SCR-001/Screen.tsx:12:3)');
  const { sourceStack } = await import(join(import.meta.dirname, '../../../template/runtime/source-map.ts'));
  expect(sourceStack('at http://127.0.0.1:1/../../etc/x.js:1:1', web).stack).toBe('at http://127.0.0.1:1/../../etc/x.js:1:1');
});
