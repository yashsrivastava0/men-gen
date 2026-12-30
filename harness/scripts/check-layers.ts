/**
 * Keeps the folders apart. `contracts` imports nothing; `core` and every part import only `contracts`, `core` and
 * themselves; only `compose` and `cli` see the parts. Model vendors live in `models`, Pi's loop in `runner`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import ts from 'typescript';
import { listFiles } from '../src/core/files.ts';

const SRC = join(import.meta.dirname, '../src');
const SEES_ALL = new Set(['compose', 'cli']);
const problems: string[] = [];

for (const file of await listFiles(SRC, ['ui', 'node_modules'])) {
  if (!file.endsWith('.ts')) continue;
  const part = file.split('/')[0]!;
  const text = await readFile(join(SRC, file), 'utf8');
  // The compiler's own scanner: it sees real imports only, not import lines inside the texts our generators write.
  for (const { fileName: target } of ts.preProcessFile(text, true, true).importedFiles) {
    if (target.startsWith('.')) {
      // Node runs these files as they are and needs the ending; tsc (bundler resolution, for the template's files) does not say so.
      if (!/\.(ts|js|json)$/.test(target)) problems.push(`${file}: import '${target}' needs its file ending, for example '${target}.ts'`);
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
