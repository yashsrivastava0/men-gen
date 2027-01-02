/**
 * The running preview: one folder for each published commit under previews/, a link that names the one in use,
 * and data/<version>/ for what the user typed (design 3.7, 3.10, 4.12 steps 8 and 9).
 */
import { createServer, type Server } from 'node:http';
import { cp, lstat, mkdir, readlink, readdir, rename, rm, symlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { AppModel, BuiltApp, Problem, PublicationRecord, RunningApp } from '../contracts/index.ts';
import { HarnessError, copyFromBox, exists, hasBoxFile, readBoxFile, writeBoxFile } from '../core/index.ts';
import { copyApp } from './app-copy.ts';
import { openFaults } from './faults.ts';
import { startScreens } from './steps/build-batch.ts';
import type { GateDeps, Health } from './types.ts';
import { problem } from './types.ts';

/** A copy of saved data belongs to no process: the lock of the server that uses the original, and a half-written file, stay behind. */
const copyData = (from: string, to: string): Promise<void> =>
  cp(from, to, { recursive: true, filter: (path) => !['store.lock', 'store.tmp'].includes(basename(path)) });

export class Preview {
  private readonly d: GateDeps;
  private running: RunningApp | null = null;
  private curtain: Server | null = null;
  private seen = new Set<string>(); // error lines already looked at
  wanted = false;
  constructor(d: GateDeps) { this.d = d; }

  folder(commit: string): string { return join(this.d.paths.root, 'previews', commit.slice(0, 12)); }
  dataDir(version: string): string { return join(this.d.paths.data, version); }
  private get port(): number { return this.d.config.settings.preview.port; }
  get url(): string | null { return this.running?.url ?? null; }

  /** Puts the finished build in its own folder, before live moves. After a crash it is built again from live. */
  async prepare(commit: string, from?: { appDir: string; app: BuiltApp }): Promise<BuiltApp> {
    const dir = this.folder(commit);
    const card = '.out/build.json';
    if (await hasBoxFile(dir, card)) return { key: (JSON.parse(await readBoxFile(dir, card)) as BuiltApp).key, dir, webDir: join(dir, '.out', 'web') }; // the folder may have been renamed
    await copyApp(this.d, from?.appDir ?? this.d.paths.live, dir);
    let key = from?.app.key ?? '';
    if (from) {
      await copyFromBox(from.app.dir, '.out/web', join(dir, '.out', 'web'));
    } else {
      const built = await this.d.trials.buildWeb(dir, { mode: 'preview' });
      if (!built.ok) throw new HarnessError('preview', `The published app could not be built again: ${built.problems[0]?.message ?? 'no reason'}`);
      key = built.app.key;
    }
    const app: BuiltApp = { dir, webDir: join(dir, '.out', 'web'), key };
    await writeBoxFile(dir, card, JSON.stringify(app));
    return app;
  }

  /** Step 8. One rename switches the build. With a new data shape nobody can write until `open`. */
  async activate(pub: PublicationRecord): Promise<void> {
    const app = await this.prepare(pub.commit);
    await this.point(app.dir);
    if (!this.wanted) return;
    const shape = await this.shapeChanged(pub);
    await this.halt(shape);
    await this.carryData(pub);
    if (!shape) await this.serve(app, pub.app_version);
  }

  /** Step 9: opens the new build on a copy of the saved data, so a test can never write the user's. */
  async verify(pub: PublicationRecord): Promise<Problem[]> {
    if ((await readlink(this.d.paths.preview).catch(() => '')) !== this.folder(pub.commit)) {
      return [problem('preview', 'error preview: the preview does not serve this version.')];
    }
    const app = await this.prepare(pub.commit);
    const model = await this.d.models.load(app.dir);
    const copy = join(this.d.paths.trial, 'gate-verify', 'data');
    await rm(copy, { recursive: true, force: true });
    await mkdir(copy, { recursive: true });
    const saved = this.dataDir(this.versionOf(pub));
    if (await exists(saved)) await copyData(saved, copy);
    const probe = await this.d.trials.serve(app, { mode: 'preview', dataDir: copy });
    try {
      const problems = await this.d.trials.startTest(probe, model, await this.screens(pub, model));
      if (problems.length) return problems;
    } finally {
      await probe.stop();
    }
    if (!this.wanted) return [];
    if (!this.running) await this.serve(app, pub.app_version); // the shape changed: writes were paused until now
    const health = await this.health();
    return health?.ok ? [] : [problem('preview', 'error preview: the preview server does not answer.')];
  }

  /** Back to the build and data before `pub`. Same shape: what was typed meanwhile is kept. */
  async rollback(pub: PublicationRecord, liveNow: string): Promise<void> {
    const old = this.folder(pub.previous_commit);
    if (liveNow !== pub.previous_commit && (await exists(old))) await rename(old, this.folder(liveNow)).catch(() => {});
    const shape = await this.shapeChanged(pub);
    await this.halt(false);
    const app = await this.prepare(liveNow);
    await this.point(app.dir);
    const now = this.d.state.build().app_version;
    const newer = this.versionOf(pub);
    if (newer !== now && (await exists(this.dataDir(newer)))) {
      if (!shape && !pub.why?.startsWith('restore')) await this.replaceData(newer, now);
      await rm(this.dataDir(newer), { recursive: true, force: true });
    }
    if (this.wanted) await this.serve(app, now);
  }

  async start(commit: string): Promise<{ url: string }> {
    const app = await this.prepare(commit);
    await this.point(app.dir);
    this.wanted = true;
    // none runs, or one that no longer answers (the watch gave up): never hand out its address
    if (!(await this.health())?.ok) await this.serve(app, this.d.state.build().app_version);
    return { url: this.running!.url };
  }
  /** The first version takes over what was typed before there were versions. */
  async adopt(from: string, to: string): Promise<void> {
    await this.halt(false);
    await this.replaceData(from, to);
  }
  async stop(): Promise<void> {
    this.wanted = false;
    await this.halt(false);
  }

  /** An error line of the running preview opens a fault, once for each kind (design 4.13). */
  async readErrors(): Promise<void> {
    const fresh = (this.running?.errors() ?? []).filter((l) => !this.seen.has(l));
    for (const line of fresh) {
      this.seen.add(line);
      let screen: string | null = null;
      try { screen = String((JSON.parse(line) as { screen?: string }).screen ?? '') || null; } catch { /* plain text: no screen known */ }
      const p = problem('preview', line.slice(0, 600), screen ? { screen } : {});
      const open = new Set(this.d.state.faults().filter((f) => f.status === 'open').map((f) => f.key));
      if (this.d.checks.faultsOf([p], screen).every((f) => open.has(f.key))) continue;
      await openFaults(this.d, [p], screen, { charge: false });
    }
  }

  /** Keeps the build in use and the one before it. */
  async clean(keep: string[]): Promise<void> {
    const names = new Set(keep.map((c) => c.slice(0, 12)));
    const root = join(this.d.paths.root, 'previews');
    for (const name of await readdir(root).catch(() => [])) if (!names.has(name)) await rm(join(root, name), { recursive: true, force: true });
  }

  private versionOf(pub: PublicationRecord): string { return pub.app_version ?? this.d.state.build().app_version; }

  private async screens(pub: PublicationRecord, model: AppModel): Promise<string[]> {
    const known = new Set(this.d.state.tasks().map((t) => t.id));
    return startScreens(model, pub.tasks.filter((t) => known.has(t)).map((t) => this.d.state.task(t)));
  }
  private async shapeChanged(pub: PublicationRecord): Promise<boolean> {
    const at = async (commit: string) =>
      /shapeVersion\D*?(\d+)/.exec((await this.d.workspace.showFile(this.d.paths.live, commit, 'shared/generated/tables.ts')) ?? '')?.[1] ?? '';
    return (await at(pub.previous_commit)) !== (await at(pub.commit));
  }
  private async point(dir: string): Promise<void> {
    const link = this.d.paths.preview;
    const old = await lstat(link).catch(() => null);
    if (old?.isDirectory()) await rename(link, `${link}.old-${old.ino}`);
    const next = `${link}.next`;
    await rm(next, { force: true });
    await symlink(dir, next);
    await rename(next, link);
  }
  /** The new version starts on a copy; the server upgrades that copy when it opens an older shape. */
  private async carryData(pub: PublicationRecord): Promise<void> {
    const now = this.d.state.build().app_version;
    const next = this.versionOf(pub);
    const thatDay = /^restore (v\d+) \(that-day\)/.exec(pub.why ?? '')?.[1];
    if (next !== now) await this.replaceData(thatDay ?? now, next);
  }
  private async replaceData(from: string, to: string): Promise<void> {
    if (!(await exists(this.dataDir(from)))) return;
    const half = `${this.dataDir(to)}.half`;
    await rm(half, { recursive: true, force: true });
    await copyData(this.dataDir(from), half);
    await rm(this.dataDir(to), { recursive: true, force: true });
    await rename(half, this.dataDir(to));
  }
  private async serve(app: BuiltApp, version: string | null): Promise<void> {
    await this.halt(false);
    const dataDir = this.dataDir(version ?? this.d.state.build().app_version);
    await mkdir(dataDir, { recursive: true });
    this.running = await this.d.trials.serve(app, {
      mode: 'preview', dataDir, port: this.port, store: this.d.state.build().store, logFile: join(this.d.paths.logs, 'app.jsonl'),
    });
    this.seen.clear();
  }
  private async halt(showUpdating: boolean): Promise<void> {
    await this.running?.stop();
    this.running = null;
    if (this.curtain) await new Promise<void>((done) => { this.curtain!.close(() => done()); this.curtain!.closeAllConnections(); });
    this.curtain = null;
    if (!showUpdating) return;
    const server = createServer((_, res) => {
      res.writeHead(503, { 'content-type': 'text/html; charset=utf-8', 'retry-after': '3' });
      res.end('<!doctype html><meta http-equiv="refresh" content="3"><p>Updating. Your data is safe.</p>');
    });
    await new Promise<void>((ok) => { server.once('error', () => ok()); server.listen(this.port, '127.0.0.1', () => ok()); });
    this.curtain = server;
  }
  private async health(): Promise<Health | null> {
    if (!this.running) return null;
    if (this.d.health) return this.d.health(this.running.url);
    return fetch(`${this.running.url}/_health`, { signal: AbortSignal.timeout(10_000), redirect: 'error' }).then((r) => r.json() as Promise<Health>, () => null);
  }
}
