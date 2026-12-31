/** Which journey files run with motion on: few that together touch every group of screens (design 7.10). */
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import type { AppModel } from './types.ts';

export async function motionFiles(files: string[], journeys: string, model: AppModel): Promise<Set<string>> {
  const known = Object.entries(model.journeys ?? {});
  const touches: { file: string; groups: string[] }[] = [];
  for (const file of [...files].sort()) {
    // the journey stands in the file's name or folder; a file named otherwise says it in its test titles
    const named = (text: string) => known.filter(([id]) => new RegExp(`(?<![A-Za-z0-9])${id}(?![0-9])`, 'i').test(text));
    let here = named(relative(journeys, file));
    if (!here.length) here = named(await readFile(file, 'utf8'));
    const groups = here.flatMap(([, j]) => j.steps.map((step) => model.screens[step.screen]?.group ?? ''));
    touches.push({ file, groups: groups.filter(Boolean) });
  }
  const open = new Set(touches.flatMap((t) => t.groups));
  const chosen = new Set<string>();
  while (open.size) {
    const gain = (t: { groups: string[] }) => new Set(t.groups.filter((g) => open.has(g))).size;
    const best = touches.reduce((a, b) => (gain(b) > gain(a) ? b : a));
    chosen.add(best.file);
    for (const group of best.groups) open.delete(group);
  }
  // no journey of the model is named anywhere: one still moves
  if (!chosen.size && touches.length) chosen.add(touches[0]!.file);
  return chosen;
}
