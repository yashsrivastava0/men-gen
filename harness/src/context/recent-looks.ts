/** How the apps built before this one look, so the art director can make a different face (design 5.2, 6.3). No content of theirs. */
import { readdir, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { LookRecord } from '../contracts/index.ts';
import { readJson } from '../core/index.ts';
import { cut, fence, line, oneLine } from './text.ts';

const MOST = 4;
const ROOM = 2000;

function described(look: LookRecord): string[] {
  return [
    `- an earlier app: navigation ${look.navigation.kind}, corner ${look.corner}`,
    ...line('fonts', look.fonts.map((f) => `${f.role} ${f.family}`).join(', '), '  '),
    ...line('colours', Object.entries(look.colours).map(([role, c]) => `${role} ${c.light}/${c.dark}`).join(', '), '  '),
    ...line('motion', look.motion.map((m) => m.name).join(', '), '  '),
    ...line('depth', oneLine(look.depth), '  '), ...line('pictures', look.pictures, '  '),
  ];
}

/** `root` is this build's folder; its siblings are the other builds. A look nobody set (`by` is the book) is not one to avoid. */
export async function recentLooks(root: string): Promise<string> {
  const builds = dirname(root);
  const found: { at: number; name: string; look: LookRecord }[] = [];
  for (const name of (await readdir(builds).catch(() => [] as string[])).sort()) {
    if (name === basename(root)) continue;
    const file = join(builds, name, 'live', 'shared', 'model', 'app.json');
    try {
      const at = (await stat(file)).mtimeMs;
      const { look } = await readJson<{ look: LookRecord }>(file);
      if (look.by !== 'book') found.push({ at, name, look });
    } catch { /* no build, or one that cannot be read: it is only a hint */ }
  }
  const newest = found.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name)).slice(0, MOST);
  if (!newest.length) return '';
  const rows = newest.flatMap((b) => { try { return described(b.look); } catch { return []; } });
  return `# Looks of recent apps\n${fence('earlier builds', 'looks', cut(rows.join('\n'), ROOM, 'the older ones are left out'))}`;
}
