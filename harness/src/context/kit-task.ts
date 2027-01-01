/** What the kit worker would otherwise open file by file: what each stub is, the theme with its values, the bar it dresses. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TaskRecord } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';

const STAND_IN = /^export const isStub = true;/m;
const FILES_ROOM = 24_000; // characters of finished files, when the kit is changed

/** One set of props each, as a stub has them: `normal`, `busy`, … */
const statesIn = (text: string): string[] => [...(/export type \w+State =([^;]*);/.exec(text)?.[1] ?? '').matchAll(/["']([^"']+)["']/g)].map((m) => m[1]!);

export async function forKit(task: TaskRecord, appDir: string): Promise<string[]> {
  if (task.role !== 'kit') return [];
  const open = (path: string) => readFile(join(appDir, path), 'utf8').catch(() => '');
  const names = (await listFiles(join(appDir, 'frontend/kit')).catch(() => [])).filter((f) => f.endsWith('.tsx')).sort();
  const all = await Promise.all(names.map(async (f): Promise<[string, string]> => [f, await open(`frontend/kit/${f}`)]));
  const stubs = all.filter(([, text]) => STAND_IN.test(text));
  const bars = stubs.filter(([, text]) => /\.drawsPlaces = true;/.test(text));
  const done = all.filter(([, text]) => !STAND_IN.test(text));
  let room = FILES_ROOM;
  const shown = done.filter(([, text]) => (room -= text.length) >= 0);
  const theme = await open('frontend/theme/values.ts');
  return [
    stubs.length ? [
      '# The files you write',
      ...stubs.map(([f, text]) => `- frontend/kit/${f}: states ${statesIn(text).join(', ') || 'normal'}`),
      'Each is a stand-in of a few lines that only prints its name. Nothing in it is worth keeping or reading: write the file whole, with its own props.',
      'The file exports the part and its props by name, and `examples` with one set of props for each state above, by that name. The gallery draws those.',
    ].join('\n') : '',
    ...bars.map(([f, text]) => `# The bar of the main places, as it stands (${f})\nIt works already. Give it this app's look, keep its props and drawsPlaces, and take both isStub lines out.\n${text.trimEnd()}`),
    theme && `# The values behind useTheme() (frontend/theme/values.ts)\ncolours.main is colour.main, and a class bg-main, text-main, border-main. fonts are the roles of <Txt role> and letters(role).\n${theme.trimEnd()}`,
    shown.length ? `# Parts that are finished\n${shown.map(([f, text]) => `--- frontend/kit/${f}\n${text.trimEnd()}`).join('\n')}` : '',
  ].filter(Boolean);
}

/** For the review of the gallery: what there is this app's own, what is fixed, and what one picture cannot show. */
export async function forGallery(task: TaskRecord, appDir: string): Promise<string[]> {
  if (task.role !== 'reviewer' || !task.brief['gallery']) return [];
  const own = (await listFiles(join(appDir, 'frontend/kit')).catch(() => [])).filter((f) => /^\w+\.tsx$/.test(f)).map((f) => f.replace('.tsx', '')).sort();
  const page = await readFile(join(appDir, 'frontend/base/gallery.tsx'), 'utf8').catch(() => '');
  const ready = [...page.matchAll(/^ {2}part\('(\w+)'/gm)].map((m) => m[1]!);
  return [[
    '# What stands on that page',
    `This app's own parts, which can be changed: ${own.join(', ')}.`,
    ready.length ? `Below them the ready parts every app has, with sample words: ${ready.join(', ')}. Nobody can change them or take them out, and a screen shows one only if it needs it. Report one only when it cannot be read in this look. That it is there, that its words are samples or that this app needs no chart is no finding.` : '',
    'Each part shows the states the book gives it. Pressed, busy, grey and the message of a field come from the ready button and field and are shown when they happen: that they are not drawn as an extra picture is no finding.',
  ].filter(Boolean).join('\n')];
}
