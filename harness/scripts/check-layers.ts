/**
 * Keeps the folders apart. `contracts` imports nothing; `core` and every part import only `contracts`, `core` and
 * themselves; only `compose` and `cli` see the parts. Model vendors live in `models`, Pi's loop in `runner`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { listFiles } from '../src/core/files.ts';

const SRC = join(import.meta.dirname, '../src');
const SEES_ALL = new Set(['compose', 'cli']);
const problems: string[] = [];

for (const file of await listFiles(SRC, ['ui', 'node_modules'])) {
  if (!file.endsWith('.ts')) continue;
  const part = file.split('/')[0]!;
  const text = await readFile(join(SRC, file), 'utf8');
  for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const target = match[1]!;
    if (target.startsWith('.')) {
      const other = posix.normalize(posix.join(dirname(file), target)).split('/')[0]!;
      const allowed = other === part || SEES_ALL.has(part) || (part !== 'contracts' && other === 'contracts')
        || (part !== 'contracts' && part !== 'core' && other === 'core');
      if (!allowed) problems.push(`${file}: ${part} may not import ${other}; take it as an argument`);
      continue;
    }
    if (target.startsWith('@earendil-works/pi-ai') && part !== 'models') problems.push(`${file}: only src/models may import pi-ai`);
    if (target.startsWith('@earendil-works/pi-agent-core') && part !== 'runner') problems.push(`${file}: only src/runner may import pi-agent-core`);
    if (/^(openai|@anthropic-ai|@google)/.test(target)) problems.push(`${file}: no vendor library; go through src/models`);
  }
}

for (const p of problems) console.log(p);
console.log(`layers: ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
