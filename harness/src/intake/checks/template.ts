/**
 * M6: does the bare template build for web? A broken template must show before money is spent (design 2.4). A copy gets
 * one page that reads global.css and is exported with Expo, offline. Its app server imports generated files, so only the
 * skeleton step can start it. A good result is kept for intake.ready_ttl seconds, while the template does not change.
 */
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import type { BuildPaths, IntakeItem } from '../../contracts/index.ts';
import { exists, listFiles, messageOf, readJson, redact, sha256, sha256File, writeAtomic } from '../../core/index.ts';
import { item, notRun } from './item.ts';

export interface TemplateBuild { ran: boolean; ok: boolean; said: string[] } // said: why not, when not ok

const LIMIT_MS = 600_000;
const NOT_COPIED = ['node_modules', '.git', '.out', '.expo', 'dist'];
const PAGE = "import '../global.css';\nimport { Text } from 'react-native';\n\nexport default function Page() {\n  return <Text>bare template</Text>;\n}\n";

export async function buildBareTemplate(paths: BuildPaths, limitMs = LIMIT_MS): Promise<TemplateBuild> {
  const expo = join(paths.libraries, '.bin', 'expo');
  if (!(await exists(expo))) return { ran: false, ok: false, said: ['the Expo command is not among the libraries of the template'] };
  const work = await mkdtemp(join(tmpdir(), 'mobigen-template-'));
  try {
    const app = join(work, 'app');
    await cp(paths.template, app, { recursive: true, filter: (from) => !NOT_COPIED.includes(basename(from)) });
    await symlink(paths.libraries, join(app, 'node_modules'), 'dir');
    if (!(await exists(join(app, 'app')))) {
      await mkdir(join(app, 'app'));
      await writeFile(join(app, 'app', 'index.tsx'), PAGE);
    }
    await mkdir(join(work, 'home'));
    return await exportWeb(expo, app, work, limitMs);
  } catch (error) {
    return { ran: false, ok: false, said: [messageOf(error).slice(0, 200)] };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function exportWeb(expo: string, app: string, work: string, limitMs: number): Promise<TemplateBuild> {
  // a short clean list: nothing of the harness's own environment, where the keys are, reaches the command
  const env = {
    PATH: `${dirname(process.execPath)}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: join(work, 'home'), TMPDIR: tmpdir(),
    LANG: 'en_US.UTF-8', CI: 'false', NO_COLOR: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', MDE_METRO_CACHE: join(work, 'metro'),
  };
  const run = await new Promise<{ error: (Error & { killed?: boolean; signal?: string | null }) | null; out: string }>((done) => {
    execFile(expo, ['export', '--platform', 'web', '--output-dir', '.out/web'], { cwd: app, env, timeout: limitMs, killSignal: 'SIGKILL', maxBuffer: 20_000_000 },
      (error, stdout, stderr) => done({ error, out: `${stdout}\n${stderr}` }));
  });
  if (run.error?.killed) return { ran: false, ok: false, said: [`the web export took longer than ${Math.round(limitMs / 1000)} seconds`] };
  if (run.error?.signal) return { ran: false, ok: false, said: [`the web export was stopped by ${run.error.signal}`] };
  if (!run.error && (await exists(join(app, '.out', 'web', 'index.html')))) return { ran: true, ok: true, said: [] };
  const real = await realpath(app);
  const last = run.out.replaceAll(`${real}/`, '').replaceAll(`${app}/`, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(-5);
  return { ran: true, ok: false, said: last.length ? last.map((l) => redact(l).slice(0, 200)) : [run.error ? messageOf(run.error).slice(0, 200) : 'it wrote no index.html'] };
}

async function keyOf(template: string): Promise<string> {
  const files = await listFiles(template, NOT_COPIED);
  return sha256((await Promise.all(files.map(async (f) => `${f} ${await sha256File(join(template, f))}`))).join('\n'));
}

export async function checkTemplate(
  build: (paths: BuildPaths) => Promise<TemplateBuild>, paths: BuildPaths, o: { libraries: boolean; ttlS: number },
): Promise<IntakeItem[]> {
  if (!o.libraries) return [notRun('M6', 'block', 'The bare template was not built: its libraries are not installed.', 'Run pnpm install in harness/template.')];
  const server = notRun('M6', 'info', 'The app server of the template was not started: it needs generated files. The skeleton step builds and starts the empty app before any worker is paid.');
  const good = (say: string) => [item('M6', 'block', [], '', '', say), server];
  const mark = join(paths.state, 'template-built.json');
  const key = await keyOf(paths.template);
  const before = await readJson<{ key?: string; at?: number }>(mark).catch(() => null); // no mark: it is built now
  if (before?.key === key && Date.now() - (before.at ?? 0) < o.ttlS * 1000) return good('The bare template builds for web (built a short while ago; it has not changed since).');
  const built = await build(paths);
  if (!built.ran) return [notRun('M6', 'block', `The bare template was not built: ${built.said.join(' ')}`, 'Run: check <book folder> again.'), server];
  if (!built.ok) return [item('M6', 'block', built.said, 'The bare template does not build for web.', 'Run pnpm install in harness/template. If it still fails, the lines below say where.', ''), server];
  await writeAtomic(mark, JSON.stringify({ key, at: Date.now() }));
  return good('The bare template builds for web.');
}
