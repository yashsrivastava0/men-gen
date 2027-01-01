/** Step 4, types: TypeScript over the whole copy. One program is kept per copy; only files that changed, and what they reach, are judged again. */
import { statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';
import type { Problem } from '../../contracts/index.ts';
import { sha256 } from '../../core/index.ts';
import { problem } from '../deps.ts';
import { settingsFor } from '../resolve.ts';
import { enclosingName } from '../source.ts';

const WARM_MAX = 3;
type Versioned = ts.SourceFile & { version?: string };
export type TypeResult = { problems: Problem[]; elsewhere: number } | { why: string };

export class TypeChecks {
  private readonly template: string;
  private readonly warm = new Map<string, ts.SemanticDiagnosticsBuilderProgram>();
  private readonly libraries = new Map<string, Versioned>(); // shared by all copies: the same linked files
  private readonly own = new Map<string, { stamp: string; file: Versioned }>();
  constructor(template: string) { this.template = template; }

  forget(appDir: string): void {
    this.warm.delete(appDir);
    for (const key of this.own.keys()) if (key.startsWith(`${appDir}/`)) this.own.delete(key);
  }

  /** `about`: the files of the task; null: everything */
  run(appDir: string, about: string[] | null): TypeResult {
    const settings = settingsFor(this.template, appDir);
    if (!settings) return { why: 'the template has no tsconfig.json' };
    if (settings.files.length === 0) return { why: 'the tsconfig of the template finds no file here' };
    const host = ts.createCompilerHost(settings.options, true);
    const read = host.getSourceFile.bind(host);
    host.getCurrentDirectory = () => appDir;
    host.getSourceFile = (name, how, onError) => {
      const library = name.includes('/node_modules/') || name.startsWith(ts.sys.getExecutingFilePath().replace(/[^/]*$/, ''));
      if (library && this.libraries.has(name)) return this.libraries.get(name);
      const stamp = library ? '' : stampOf(name);
      const kept = this.own.get(name);
      if (!library && kept && kept.stamp === stamp) return kept.file;
      const file = read(name, how, onError) as Versioned | undefined;
      if (!file) return undefined;
      file.version = sha256(file.text);
      if (library) this.libraries.set(name, file);
      else if (kept?.file.version === file.version) { kept.stamp = stamp; return kept.file; }
      else this.own.set(name, { stamp, file });
      return file;
    };
    const program = ts.createSemanticDiagnosticsBuilderProgram(settings.files, settings.options, host, this.warm.get(appDir));
    const found: ts.Diagnostic[] = [...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()];
    for (const f of program.getSourceFiles()) if (!f.fileName.includes('/node_modules/') && !program.getProgram().isSourceFileDefaultLibrary(f)) found.push(...program.getSyntacticDiagnostics(f));
    found.push(...program.getSemanticDiagnostics());
    this.warm.delete(appDir);
    this.warm.set(appDir, program);
    // a copy's parsed files go with its program: a build makes hundreds of copies, and each would stay in memory for good
    if (this.warm.size > WARM_MAX) this.forget(this.warm.keys().next().value!);

    const rel = (name: string) => relative(appDir, name).split(sep).join('/');
    const mine = about && new Set(about);
    const reaches = (name: string): boolean => {
      const seen = new Set<string>();
      const look = (n: string): boolean => {
        if (seen.has(n)) return false;
        seen.add(n);
        if (mine!.has(rel(n))) return true;
        return program.getAllDependencies(program.getSourceFile(n)!).some((d) => mine!.has(rel(d)));
      };
      return look(name);
    };
    const problems: Problem[] = [];
    let elsewhere = 0;
    for (const d of found) {
      if (d.file && mine && !mine.has(rel(d.file.fileName)) && !reaches(d.file.fileName)) { elsewhere += 1; continue; }
      problems.push(asProblem(d, rel));
    }
    return { problems, elsewhere };
  }
}

const stampOf = (name: string): string => { try { const s = statSync(name); return `${s.mtimeMs}:${s.size}:${s.ino}`; } catch { return 'gone'; } };

const FIXES: Record<number, string> = {
  2304: 'Import it, or correct the name.', 2305: 'Import a name that exists.', 2307: 'Check the path.', 7006: 'Give it a type.', 7031: 'Give it a type.',
  18047: 'Handle the case that it is missing.', 18048: 'Handle the case that it is missing.', 2531: 'Handle the case that it is missing.', 2532: 'Handle the case that it is missing.',
  2554: 'Give the arguments the signature asks for.', 6133: 'Remove it.', 6192: 'Remove the import.', 2741: 'Add it.', 2739: 'Add them.',
};

function asProblem(d: ts.Diagnostic, rel: (name: string) => string): Problem {
  let text = ts.flattenDiagnosticMessageText(d.messageText, '\n').split('\n')[0]!.replace(/import\("[^"]*\/([^"/]+)"\)\./g, '').replace(/\s+/g, ' ');
  if (text.length > 220) text = `${text.slice(0, 217)}...`;
  if (!/[.?!]$/.test(text)) text += '.';
  const fix = FIXES[d.code];
  if (!d.file) return problem(`TS${d.code}`, null, null, text);
  const start = d.start ?? 0;
  let node: ts.Node = d.file;
  for (let next: ts.Node | undefined = node; next; next = ts.forEachChild(node, (c) => (c.pos <= start && start < c.end ? c : undefined))) node = next;
  let symbol: string | null = null;
  try { symbol = enclosingName(node); } catch { symbol = null; }
  return problem(`TS${d.code}`, rel(d.file.fileName), d.file.getLineAndCharacterOfPosition(start).line + 1, fix && !text.includes('Did you mean') ? `${text} ${fix}` : text, { symbol });
}
export const typesConfigOf = (template: string): string => join(template, 'tsconfig.json');
