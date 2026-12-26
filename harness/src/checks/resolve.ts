/** TypeScript's own answer to "which file is this import?", with the template's settings and the copy's folder. */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';

/** The template's tsconfig read as if it lay in the copy: a worker cannot weaken it. null when the template has none. */
export function settingsFor(template: string, appDir: string): { options: ts.CompilerOptions; files: string[] } | null {
  const path = join(template, 'tsconfig.json');
  if (!existsSync(path)) return null;
  const json = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8')).config as unknown;
  if (!json) return null;
  const parsed = ts.parseJsonConfigFileContent(json, ts.sys, appDir, { noEmit: true, incremental: false, composite: false }, join(appDir, 'tsconfig.json'));
  return { options: parsed.options, files: parsed.fileNames };
}

export class Resolver {
  readonly options: ts.CompilerOptions;
  private readonly appDir: string;
  private readonly known = new Map<string, string | null>();
  constructor(template: string, appDir: string) {
    this.appDir = appDir;
    this.options = settingsFor(template, appDir)?.options ?? { moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve, paths: ALIASES, resolveJsonModule: true };
  }
  /** a path inside the app, 'library' for a package, null when it does not exist */
  resolve(from: string, module: string): string | null {
    const key = `${from.replace(/[^/]*$/, '')}\0${module}`;
    const hit = this.known.get(key);
    if (hit !== undefined) return hit;
    const found = ts.resolveModuleName(module, join(this.appDir, from), this.options, ts.sys).resolvedModule?.resolvedFileName;
    let answer: string | null = null;
    if (found) {
      const rel = relative(this.appDir, found).split(sep).join('/');
      answer = rel.startsWith('..') || rel.includes('node_modules/') ? 'library' : rel;
    } else if (/\.(png|jpe?g|webp|svg|json|ttf|otf|mp3|wav|lottie|css)$/.test(module) && module.startsWith('.')) {
      const target = join(this.appDir, from, '..', module);
      answer = existsSync(target) ? relative(this.appDir, target).split(sep).join('/') : null;
    }
    this.known.set(key, answer);
    return answer;
  }
}
/** PLAN section 4, for a template that has no tsconfig yet */
const ALIASES: ts.MapLike<string[]> = {
  '@runtime': ['./runtime/app/index'], '@runtime/shell': ['./runtime/shell/index'], '@kit': ['./shared/generated/kit'], '@theme': ['./frontend/theme/index'],
  '@rules': ['./shared/rules/index'], '@generated/*': ['./shared/generated/*'], '@server': ['./runtime/server/index'], '@demo': ['./shared/demo/index'],
};
