/**
 * Every git command of the harness, one after another (design 4.9). A shell could have edited a copy's `.git`,
 * so its settings are written afresh before each command and nothing from outside is read: no hooks, filters,
 * watchers, global settings or automatic cleanup.
 */
import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Processes, RunResult } from '../contracts/index.ts';
import { HarnessError, SerialQueue, redact } from '../core/index.ts';

const SETTINGS: Record<string, string> = {
  config: '[core]\n\trepositoryformatversion = 0\n\tfilemode = true\n\tbare = false\n\tlogallrefupdates = true\n\tignorecase = true\n\tprecomposeunicode = true\n[uploadpack]\n\tallowAnySHA1InWant = true\n',
  'info/exclude': '/node_modules\n.out/\n.expo/\n.DS_Store\n*.tmp\n',
  'info/attributes': '* -text -filter -diff -merge -ident -working-tree-encoding -eol\n',
};
const MUST_NOT_EXIST = ['hooks', 'commondir', 'config.worktree', 'objects/info/alternates', 'info/grafts', 'info/sparse-checkout', 'worktrees', 'modules'];
const OPTIONS = ['core.hooksPath=/dev/null', 'core.fsmonitor=false', 'core.attributesFile=/dev/null', 'core.excludesFile=/dev/null', 'core.quotePath=false',
  'core.autocrlf=false', 'core.pager=cat', 'gc.auto=0', 'maintenance.auto=false', 'commit.gpgSign=false', 'tag.gpgSign=false', 'protocol.file.allow=always', 'advice.detachedHead=false'].flatMap((o) => ['-c', o]);
const ENV: Record<string, string> = {
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C',
  GIT_LITERAL_PATHSPECS: '1', // a route file is called [id].tsx
  GIT_AUTHOR_NAME: 'Mobigen Harness', GIT_AUTHOR_EMAIL: 'harness@localhost', GIT_COMMITTER_NAME: 'Mobigen Harness', GIT_COMMITTER_EMAIL: 'harness@localhost',
};

export type GitRun = (dir: string, args: string[], o?: { stdin?: string; mayFail?: boolean }) => Promise<RunResult>;
export interface Git { session<T>(job: (git: GitRun) => Promise<T>): Promise<T> }

export function createGit(processes: Processes): Git {
  const queue = new SerialQueue();

  const run: GitRun = async (dir, args, o = {}) => {
    const isNew = args[0] === 'init';
    if (!isNew) await freshSettings(dir);
    // the folder is named outright: a copy that lost its .git must never fall through to a repository above it
    const env = isNew ? ENV : { ...ENV, GIT_DIR: join(dir, '.git'), GIT_WORK_TREE: dir };
    const result = await processes.run(['git', ...OPTIONS, ...args], { cwd: dir, env, timeoutMs: 120_000, ...(o.stdin === undefined ? {} : { stdin: o.stdin }) });
    if (result.code !== 0 && !o.mayFail) {
      // no exit code and no words: the command was stopped (a shutdown, the time limit), git itself found nothing wrong
      const why = redact((result.stderr || result.stdout).trim().slice(0, 600)) || (result.code === null ? 'it was stopped before it ended' : `exit code ${result.code}`);
      throw new HarnessError('git', `git ${args[0]} failed in ${dir}: ${why}`, { code: result.code, timedOut: result.timedOut });
    }
    if (isNew) await freshSettings(dir);
    return result;
  };
  /** one job holds the queue for all its commands, so two jobs never mix */
  return { session: (job) => queue.run(() => job(run)) };
}

export async function hasGit(dir: string): Promise<boolean> {
  return lstat(join(dir, '.git')).then((s) => s.isDirectory(), () => false);
}

async function freshSettings(dir: string): Promise<void> {
  const git = join(dir, '.git');
  if (!(await hasGit(dir))) throw new HarnessError('no_repository', `${dir} has no git folder of its own.`);
  for (const name of MUST_NOT_EXIST) await rm(join(git, name), { recursive: true, force: true });
  await mkdir(join(git, 'info'), { recursive: true });
  for (const [name, text] of Object.entries(SETTINGS)) {
    const path = join(git, name);
    const isFile = await lstat(path).then((s) => s.isFile(), () => false);
    if (isFile && (await readFile(path, 'utf8')) === text) continue;
    await rm(path, { recursive: true, force: true });
    await writeFile(path, text);
  }
}

export async function headOf(git: GitRun, dir: string): Promise<string> {
  return (await git(dir, ['rev-parse', '--verify', 'HEAD^{commit}'])).stdout.trim();
}

export const namesOf = (output: string): string[] => output.split('\0').filter(Boolean);
