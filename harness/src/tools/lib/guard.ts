/** The one place that decides which path a tool may read or write (design 5.5, 4.10). Everything else trusts its answer. */
import { lstat, readdir, realpath } from 'node:fs/promises';
import { isAbsolute, join, sep } from 'node:path';
import picomatch from 'picomatch';
import type { TaskRecord } from '../../contracts/index.ts';
import { appPath, contains, HarnessError, samePathKey } from '../../core/index.ts';
import { fail } from './errors.ts';
import type { Session } from './types.ts';

export interface SafePath { path: string; full: string; exists: boolean }

const SECRET = [/^\.env/, /\.(pem|key|p8|p12|pfx|jks|keystore)$/, /^id_(rsa|dsa|ecdsa|ed25519)/, /^\.(npmrc|netrc|ssh|aws|gnupg|git-credentials)$/, /^\.git$/, /^credentials(\.json)?$/];
const FIXED_FOLDERS = ['shared/model/', 'shared/generated/', 'shared/changes/', 'app/', 'runtime/', 'spec/', 'frontend/base/', 'tests/generated/', 'node_modules/', 'inputs/'];
const FIXED_FILES = ['frontend/theme/values.ts', 'frontend/theme/index.ts'];
const PICTURES = 'shared/demo/pictures/';
const SPILL = '.out/tool/';

export function isSecret(path: string): boolean {
  return path.toLowerCase().split('/').some((part) => SECRET.some((s) => s.test(part)));
}

/** Why nobody writes this path, or null. Knows nothing of leases. */
export function fixedReason(s: Session, path: string): string | null {
  const key = samePathKey(path);
  if (key.split('/').some((p) => p === 'node_modules')) return 'libraries are fixed';
  if (contains('shared/model/', path)) return 'the app model changes only by named operations';
  if (contains(PICTURES, path)) return 'pictures are saved by find_image only';
  if (!key.includes('/')) return 'files at the top of the app are tool settings';
  if (key.startsWith('.')) return 'it is not part of the app';
  if (FIXED_FOLDERS.some((f) => contains(f, path)) || FIXED_FILES.some((f) => contains(f, path))) return 'code or the template writes it';
  return s.deps.generators.isGenerated(path) ? 'code writes it from the app model' : null;
}

/** The import names, used as paths. */
const IMPORT_NAMES: readonly [RegExp, string][] = [[/^@kit(?=\/|$)/, 'frontend/kit'], [/^@theme(?=\/|$)/, 'frontend/theme'], [/^@rules(?=\/|$)/, 'shared/rules'], [/^@generated(?=\/|$)/, 'shared/generated'], [/^@demo(?=\/|$)/, 'shared/demo']];
const named = (path: string): string => IMPORT_NAMES.reduce((p, [name, folder]) => p.replace(name, folder), path);
const TOP = new Set(['frontend', 'shared', 'backend', 'tests']);
/** `/frontend/kit/X.tsx`, `app/frontend/kit/X.tsx`, `/work/app/shared/rules/x.ts`: a folder of the app with something before it. */
function fromAppFolder(path: string): string | null {
  const parts = path.split('/').filter(Boolean);
  const at = parts.findIndex((p) => TOP.has(p));
  return at < 0 || at === parts.length - 1 || parts.includes('..') ? null : parts.slice(at).join('/');
}
/** `app/` is also a folder of the app, for the route files; none of them lies under these names. */
const PUT_BEFORE = /^(app|live|work|workspace|project|harness)\/(frontend|shared|backend|tests)\//;

function tidy(s: Session, input: unknown): string {
  if (typeof input !== 'string' || !input.trim() || input.includes('\0')) fail('bad_args', 'path is missing', 'Give a path inside the app, for example frontend/kit/Button.tsx.');
  let path = named(input.trim().replace(/^[`'"]+|[`'"]+$/g, '').replace(/^file:\/\//, ''));
  if (isAbsolute(path)) {
    const inside = path.normalize('NFC').startsWith(`${s.copy}${sep}`) ? path.slice(s.copy.length + 1) : fromAppFolder(path);
    if (inside === null) fail('outside_lease', 'that path is outside the app', 'Use a path inside the app, for example frontend/kit/Button.tsx.');
    path = inside;
  }
  try {
    const clean = appPath(path);
    return PUT_BEFORE.test(clean) ? fromAppFolder(clean) ?? clean : clean;
  } catch (error) {
    if (error instanceof HarnessError) fail('outside_lease', 'that path leaves the app folder', 'Use a path inside the app without "..".');
    throw error;
  }
}

/** Walks part by part, so the answer has the names as the disk stores them and no link is missed. */
async function walk(root: string, path: string): Promise<{ stored: string; exists: boolean; links: boolean }> {
  const parts = path.replace(/\/$/, '').split('/').filter((p) => p && p !== '.');
  const stored: string[] = [];
  let links = false;
  for (const [i, part] of parts.entries()) {
    const names = await readdir(join(root, ...stored)).catch(() => null);
    const same = (a: string) => a.normalize('NFC').toLowerCase() === part.normalize('NFC').toLowerCase();
    const name = names?.find((n) => n === part) ?? names?.find(same);
    if (!name) return { stored: [...stored, ...parts.slice(i)].join('/'), exists: false, links };
    stored.push(name);
    if ((await lstat(join(root, ...stored))).isSymbolicLink()) links = true;
  }
  return { stored: stored.join('/'), exists: true, links };
}

async function isInside(root: string, full: string): Promise<boolean> {
  const [a, b] = [await realpath(root).catch(() => root), await realpath(full).catch(() => null)];
  return b !== null && (b === a || b.startsWith(`${a}${sep}`));
}

/** A role's extra "may never read" list: folders, files or patterns. */
export function isHidden(s: Session, path: string): boolean {
  const everything = ['', '.', './', '/', '*', '**', '**/*'];
  return s.role.noRead(s.deps.state.task(s.taskId)).some((rule) => everything.includes(rule)
    || (/[*?[{]/.test(rule) ? picomatch(rule, { nocase: true, dot: true })(path) : contains(rule, path) || contains(rule.endsWith('/') ? rule : `${rule}/`, path)));
}

/** A bare name of a code file means the worker's own folder, when it has one: at the top of the app stand only settings. */
async function inOwnFolder(s: Session, path: string): Promise<string> {
  if (path.includes('/') || !/^[\w-]+(\.(spec|test))?\.tsx?$/.test(path)) return path;
  const folders = s.deps.state.task(s.taskId).lease.filter((l) => l.endsWith('/'));
  return folders.length !== 1 || (await walk(s.copy, path)).exists ? path : `${folders[0]}${path}`;
}

/** `frontend/kit/Button` for `frontend/kit/Button.tsx`, as an import would name it. */
async function withEnding(root: string, path: string): Promise<Awaited<ReturnType<typeof walk>>> {
  const found = await walk(root, path);
  if (found.exists || /\.[a-z]{2,5}$/i.test(path)) return found;
  for (const end of ['.tsx', '.ts', '/index.ts']) {
    const other = await walk(root, `${path}${end}`);
    if (other.exists) return other;
  }
  return found;
}

export async function safeRead(s: Session, input: unknown): Promise<SafePath> {
  const asked = await inOwnFolder(s, tidy(s, input));
  if (isSecret(asked)) fail('secret_path', `${asked} may hold a secret`, 'Nobody reads it. Go on without it.');
  if (contains('inputs/', asked) || samePathKey(asked) === 'inputs') {
    if (!s.role.mayReadInputs) fail('refused', 'your role does not read inputs/', 'Use what your first messages say.');
    const root = s.deps.paths.inputs;
    const found = await walk(root, asked.split('/').slice(1).join('/'));
    const full = join(root, found.stored);
    if (isSecret(found.stored)) fail('secret_path', `${asked} may hold a secret`, 'Go on without it.');
    if (found.exists && !(await isInside(root, full))) fail('outside_lease', `${asked} is a link that leads out`, 'Read another file.');
    return { path: `inputs/${found.stored}`, full, exists: found.exists };
  }
  const found = await withEnding(s.copy, asked);
  const full = join(s.copy, found.stored);
  const key = samePathKey(found.stored);
  if (isSecret(found.stored)) fail('secret_path', `${asked} may hold a secret`, 'Nobody reads it. Go on without it.');
  if (key.startsWith('.') && !key.startsWith(SPILL)) fail('refused', `${asked} is not part of the app`, 'Read files of the app.');
  const library = key === 'node_modules' || key.startsWith('node_modules/');
  if (!library && isHidden(s, found.stored)) fail('refused', `your role does not read ${found.stored}`, 'Work from your task text and what the tools answer.');
  if (found.exists) {
    const inside = await isInside(s.copy, full) || (library && await isInside(s.deps.paths.libraries, full));
    if (!inside) fail('outside_lease', `${asked} is a link that leads out of the app`, 'Read another file.');
  }
  return { path: found.stored, full, exists: found.exists };
}

/** For a file that is not there: what its folder holds, so the next call can be right. */
export async function namesBeside(s: Session, path: string): Promise<string> {
  const folder = path.split('/').slice(0, -1).join('/');
  if (path.startsWith('inputs/') || path.startsWith('node_modules')) return 'Check the spelling.';
  const names = (await readdir(join(s.copy, folder)).catch(() => [])).filter((n) => !isSecret(n) && !isHidden(s, folder ? `${folder}/${n}` : n)).sort();
  return names.length ? `${folder || 'The app'} holds: ${names.slice(0, 40).join(', ')}.` : `There is no folder ${folder} either. Look where the file is with grep.`;
}

/** The task as it is now. An older attempt, or a task that is over, may change nothing. */
export function currentTask(s: Session): TaskRecord {
  const task = s.deps.state.task(s.taskId);
  if (task.attempt !== s.attempt) fail('refused', 'this is an older attempt of the task; a newer one is at work', 'Stop here. Nothing you write counts.');
  if (task.status !== 'running') fail('refused', `the task is ${task.status}, so nothing can be changed now`, 'Stop here.');
  return task;
}

export async function safeWrite(s: Session, input: unknown): Promise<SafePath> {
  const asked = await inOwnFolder(s, tidy(s, input));
  const found = await walk(s.copy, asked);
  let path = found.stored;
  if (isSecret(asked) || isSecret(path)) fail('secret_path', `${asked} is a name for secrets`, 'Use another file name.');
  const fixed = fixedReason(s, path);
  if (fixed) {
    fail('read_only', `${path} cannot be written: ${fixed}`, s.role.tools.includes('model_op') ? 'Use model_op to change the app model.' : s.role.tools.includes('request') ? 'Ask with request if it must change.' : 'Work in your own files.');
  }
  if (found.links) fail('outside_lease', `${path} goes through a link`, 'Write a plain file in your own folder.');
  const task = currentTask(s);
  const { leases } = s.deps.state;
  const mine = task.holds_lease || leases.holderOf(path) === task.id;
  if (!mine || !leases.covers(task.lease, path)) {
    fail('outside_lease', `${path} is not yours to write`, `You may write: ${task.lease.join(', ') || 'nothing'}.${s.role.tools.includes('request') ? ' For anything else use request.' : ''}`);
  }
  const folder = task.lease.find((l) => l.endsWith('/') && contains(l, path));
  if (!found.exists && folder) path = folder + path.slice(folder.length); // the lease's own spelling
  const full = join(s.copy, path);
  if (found.exists) {
    const info = await lstat(full);
    if (info.isDirectory()) fail('bad_args', `${path} is a folder`, 'Give the path of a file.');
    if (info.nlink > 1) fail('read_only', `${path} is shared with another place on disk`, 'Write a new file instead.');
  }
  return { path, full, exists: found.exists };
}
