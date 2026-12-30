/** "Tap an element, get its file": where the app's source gives the tapped element its test ID (design 8.4, requirement 15). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { listFiles } from '../core/index.ts';

export type ElementFile = { file: string; line: number } | { file: null };

/** A row carries its item (`SCR-006.done:task-1`) and a part of an element a longer name (`SCR-006.done.not_1`). */
function namesOf(element: string): string[] {
  const parts = element.split(':')[0]!.split('.');
  return parts.map((_, i) => parts.slice(0, parts.length - i).join('.'));
}

export async function elementFile(live: string, screen: string, element: string): Promise<ElementFile> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(screen) || !element || element.length > 200) return { file: null };
  // the tapped screen first, then the parts every screen shares
  const sources: { file: string; lines: string[] }[] = [];
  for (const folder of [`frontend/screens/${screen}`, 'frontend/kit']) {
    const found = await listFiles(join(live, folder), ['node_modules']).catch(() => []);
    for (const name of found.filter((f) => /\.tsx?$/.test(f)).sort((a, b) => Number(b === 'Screen.tsx') - Number(a === 'Screen.tsx') || a.localeCompare(b))) {
      sources.push({ file: `${folder}/${name}`, lines: (await readFile(join(live, folder, name), 'utf8')).split('\n') });
    }
  }
  for (const id of namesOf(element)) {
    if (id !== element.split(':')[0] && !id.includes('.') && id !== screen) continue; // `app` alone names nothing
    const written = new RegExp(`(['"\`])${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`);
    // the line that gives the ID to something drawn, before one that only mentions it
    for (const wanted of [/testID/, /./]) {
      for (const { file, lines } of sources) {
        const at = lines.findIndex((line) => written.test(line) && wanted.test(line));
        if (at >= 0) return { file, line: at + 1 };
      }
    }
  }
  return { file: null };
}
