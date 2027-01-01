import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Processes } from '../../../src/contracts/index.ts';
import { exists } from '../../../src/core/index.ts';
import { createProcesses, sandboxWorks } from '../../../src/workspace/index.ts';
import { freePort } from '../../../src/core/index.ts';
import { newBuild, put } from './setup.ts';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 60_000 }); // real git and real processes, also on a busy machine

let b: Awaited<ReturnType<typeof newBuild>>;
let p: Processes;
beforeEach(async () => { b = await newBuild(); await put(b.paths.work, { 't/a.txt': 'a' }); p = createProcesses(b.paths); });
afterEach(async () => { await p.killAll(); await b.remove(); });
const cwd = () => join(b.paths.work, 't');
const lives = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const gone = async (pid: number) => { for (let i = 0; i < 60 && lives(pid); i += 1) await new Promise((r) => setTimeout(r, 50)); return !lives(pid); };

describe('child processes (design 5.6)', () => {
  it('the time limit kills the whole group, grandchildren that ignore the polite signal included', async () => {
    const r = await p.run(['/bin/sh', '-c', `trap '' TERM; (trap '' TERM; sleep 60) & echo $!; wait; sleep 60`], { cwd: cwd(), timeoutMs: 700 });
    expect(r.timedOut).toBe(true);
    expect(await gone(Number(r.stdout.trim()))).toBe(true);
  });

  it('something left in the background does not outlive its command', async () => {
    const r = await p.run(['/bin/sh', '-c', 'sleep 60 & echo $!'], { cwd: cwd() });
    expect(r.code).toBe(0);
    expect(await gone(Number(r.stdout.trim()))).toBe(true);
  });

  it('a child sees the short list, not the environment of the harness', async () => {
    process.env['PLANTED_FOR_TEST'] = 'must-not-travel';
    const r = await p.run(['/usr/bin/env'], { cwd: cwd(), env: { MODE: 'test' } });
    delete process.env['PLANTED_FOR_TEST'];
    expect(r.stdout).toContain('MODE=test');
    expect(r.stdout).not.toContain('must-not-travel');
    expect(r.stdout).not.toContain(`HOME=${process.env['HOME']}\n`);
    await expect(p.run(['/usr/bin/env'], { cwd: cwd(), env: { X: `sk-${'a'.repeat(30)}` } })).rejects.toMatchObject({ code: 'secret_path' });
  });

  it('a long output keeps its start and its end; an unknown command did not run', async () => {
    const r = await p.run([process.execPath, '-e', `process.stdout.write('START' + 'x'.repeat(9e6) + 'END')`], { cwd: cwd() });
    expect(r.stdout.startsWith('START') && r.stdout.endsWith('END') && r.stdout.length < 6e6).toBe(true);
    await expect(p.run(['/no/such/command'], { cwd: cwd() })).rejects.toMatchObject({ code: 'did-not-run' });
  });

  it('after a crash the noted groups are killed, but not a process that got the same number later', async () => {
    const mine = spawn('/bin/sleep', ['60'], { detached: true, stdio: 'ignore' });
    const other = spawn('/bin/sleep', ['60'], { detached: true, stdio: 'ignore' });
    await put(b.paths.state, { 'processes.json': JSON.stringify([
      { pid: mine.pid, started: Date.now(), name: 'left' }, { pid: other.pid, started: Date.now() - 3_600_000, name: 'older, same number' }]) });
    await createProcesses(b.paths).killLeftovers();
    expect(await gone(mine.pid!)).toBe(true);
    expect(lives(other.pid!)).toBe(true);
    other.kill('SIGKILL');
    expect(JSON.parse(await readFile(join(b.paths.state, 'processes.json'), 'utf8'))).toEqual([]);
  });
});

describe.skipIf(!sandboxWorks().ok)('the box for model-written code (design 5.6)', () => {
  const node = (code: string) => p.run([process.execPath, '--input-type=module', '-e', code], { cwd: cwd(), sandbox: 'model-code' });

  it('the libraries stay closed, except the one file the class names of the theme are written to', async () => {
    const styles = join(b.paths.libraries, 'uniwind');
    await put(b.paths.libraries, { 'uniwind/uniwind.css': 'old', 'uniwind/index.js': 'kept' });
    const written = await node(`import { readFileSync, renameSync, writeFileSync } from 'node:fs';
      writeFileSync(${JSON.stringify(join(styles, '.uniwind.css.12.0af3.tmp'))}, 'new'); renameSync(${JSON.stringify(join(styles, '.uniwind.css.12.0af3.tmp'))}, ${JSON.stringify(join(styles, 'uniwind.css'))}); console.log(readFileSync(${JSON.stringify(join(styles, 'uniwind.css'))}, 'utf8'));`);
    expect(written.code, written.stderr).toBe(0);
    expect(written.stdout.trim()).toBe('new');
    // macOS writes the file itself; the Linux box writes a copy that is thrown away with it
    expect(await readFile(join(styles, 'uniwind.css'), 'utf8')).toBe(process.platform === 'linux' ? 'old' : 'new');
    const other = await node(`import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(join(styles, 'index.js'))}, 'changed');`);
    if (process.platform !== 'linux') expect(other.code).not.toBe(0); // on Linux the write lands in the copy
    expect(await readFile(join(styles, 'index.js'), 'utf8')).toBe('kept');
  });

  // what must hold on both systems: nothing secret is read and nothing outside is written, whatever the refusal is called
  it('writes only inside its folder, and reads no .env, no state and no other build', async () => {
    await put(b.paths.root, { '../other/secret.txt': 'OTHER', 'state/build.json': 'STATE', 'work/t/.env': 'KEY', 'work/t/.git/config': 'GIT' });
    const r = await node(`import fs from 'node:fs';
      const t = (n, f) => { try { console.log(n, f() || 'nothing'); } catch { console.log(n, 'refused'); } };
      t('in', () => fs.writeFileSync('made.txt', 'x') ?? 'written'); t('out', () => fs.writeFileSync('${b.paths.root}/live.txt', 'x') ?? 'written');
      t('git', () => fs.writeFileSync('.git/config', 'y') ?? 'written'); t('env', () => fs.readFileSync('.env', 'utf8'));
      t('state', () => fs.readFileSync('${b.paths.state}/build.json', 'utf8')); t('other', () => fs.readFileSync('${b.paths.root}/../other/secret.txt', 'utf8'));
      t('libraries', () => fs.readFileSync('${b.paths.libraries}/left-pad/index.js') && 'read');`);
    const seen = Object.fromEntries(r.stdout.trim().split('\n').map((line) => line.split(' ')));
    expect(seen, r.stderr).toMatchObject({ in: 'written', out: 'refused', git: 'refused', state: 'refused', other: 'refused', libraries: 'read' });
    expect(['refused', 'nothing']).toContain(seen['env']);
    expect(await exists(join(b.paths.root, 'live.txt'))).toBe(false);
    expect(await readFile(join(cwd(), '.git/config'), 'utf8')).toBe('GIT');
  });

  const probe = (port: number): string => `import net from 'node:net';
    const go = (host, port) => new Promise((r) => { const s = net.connect({ host, port }); s.on('connect', () => { s.destroy(); r('open'); }); s.on('error', () => r('refused')); setTimeout(() => { s.destroy(); r('refused'); }, 3000).unref(); });
    console.log(await go('127.0.0.1', ${port}), await go('192.0.2.1', 80));`;

  it('reaches the named ports of this machine and no address outside', async () => {
    const server = createServer((_, res) => res.end('x'));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as AddressInfo;
    const named = await p.run([process.execPath, '--input-type=module', '-e', probe(port)], { cwd: cwd(), sandbox: 'model-code', reach: [port] });
    const unnamed = await node(probe(port));
    server.close();
    expect(named.stdout.trim(), named.stderr).toBe('open refused');
    // only the Linux box can tell one loopback port from another
    expect(unnamed.stdout.trim()).toBe(process.platform === 'linux' ? 'refused refused' : 'open refused');
  });

  it('a boxed command gets the time to end its own way when stopped', async () => {
    const child = await p.start('slow-end', [process.execPath, '-e', `process.on('SIGTERM', () => setTimeout(() => { require('node:fs').writeFileSync('ended', 'x'); process.exit(0); }, 150)); setInterval(() => {}, 1000); console.log('READY');`], { cwd: cwd(), sandbox: 'model-code' });
    await new Promise<void>((found) => { child.onLine(() => found()); if (child.output().includes('READY')) found(); });
    await child.stop();
    expect(await readFile(join(cwd(), 'ended'), 'utf8')).toBe('x');
  });

  it('a boxed server is reached on the port it was given', async () => {
    const port = await freePort();
    const child = await p.start('served', [process.execPath, '-e', `require('node:http').createServer((_, r) => r.end('hello')).listen(${port}, '127.0.0.1', () => console.log('READY'))`], { cwd: cwd(), sandbox: 'model-code', serves: port });
    await new Promise<void>((found) => { child.onLine(() => found()); if (child.output().includes('READY')) found(); });
    const answer = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    await child.stop();
    expect(answer).toBe('hello');
  });
});
