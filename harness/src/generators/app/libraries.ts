/** Libraries the owner adds by settings (`libraries:`): pinned into the app, allowed to import, and told to workers. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Settings } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';

/** src/context/app-block.ts gives the lines from here on to every worker who writes code */
const TOLD = 'LIBRARIES THE OWNER ADDED:';
const readText = (path: string): Promise<string | null> => readFile(path, 'utf8').catch(() => null);

/** Writes them into the new app; the answer is what is wrong when one is not installed, else null. */
export async function addLibraries(appDir: string, libraries: Settings['libraries']): Promise<string | null> {
  const wanted = Object.entries(libraries ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (!wanted.length) return null;
  for (const [name, { version }] of wanted) {
    const there = await readText(join(appDir, 'node_modules', name, 'package.json'));
    const has = there ? (JSON.parse(there) as { version?: string }).version : undefined;
    if (has !== version) {
      return `The library ${name} ${version} of your settings is ${has ? `installed as ${has}` : 'not installed'}. Run "pnpm add --save-exact ${name}@${version}" in harness/template, then start again.`;
    }
  }
  const pack = JSON.parse((await readText(join(appDir, 'package.json'))) ?? '{}') as { dependencies?: Record<string, string> };
  pack.dependencies = { ...pack.dependencies, ...Object.fromEntries(wanted.map(([name, l]) => [name, l.version])) };
  await writeFile(join(appDir, 'package.json'), `${JSON.stringify(pack, null, 2)}\n`);
  // outside runtime/, which `resume --move-over` takes whole from the template; the lint and the house rules read this list
  await writeFile(join(appDir, 'shared/libraries.json'), canonicalJson(Object.fromEntries(wanted.map(([name, l]) => [name, l.use]))));
  const sheet = await readText(join(appDir, 'runtime/api-sheet.txt'));
  if (sheet !== null) {
    await writeFile(join(appDir, 'runtime/api-sheet.txt'), `${sheet.split(TOLD)[0]!.trimEnd()}\n\n${TOLD} import them by name where they fit. Any other new library needs request, kind "library".\n`
      + `${wanted.map(([name, l]) => `- ${name} ${l.version}: ${l.use}`).join('\n')}\n`);
  }
  return null;
}
