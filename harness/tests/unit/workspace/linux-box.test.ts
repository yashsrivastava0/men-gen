/** What only the Linux box promises: nothing of the machine is there, and everything inside ends with it (design 5.6). */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { connect, createServer } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Processes } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, freePort } from '../../../src/core/index.ts';
import { createProcesses, sandboxWorks } from '../../../src/workspace/index.ts';
import { openRelay } from '../../../src/workspace/relay.ts';
import { newBuild, put } from './setup.ts';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let b: Awaited<ReturnType<typeof newBuild>>;
let p: Processes;
beforeEach(async () => { b = await newBuild(); await put(b.paths.work, { 't/a.txt': 'a' }); p = createProcesses(b.paths); });
afterEach(async () => { await p.killAll(); await b.remove(); });
const cwd = () => join(b.paths.work, 't');
const box = () => ({ cwd: cwd(), sandbox: 'model-code' as const });
const sh = (text: string) => p.run(['/bin/bash', '-c', text], box());
const running = (line: string) => execFileSync('/bin/ps', ['-axo', 'args='], { encoding: 'utf8' }).split('\n').filter((l) => l.trim() === line).length;
const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i += 1) await new Promise((r) => setTimeout(r, 50)); return ok(); };

const can = process.platform === 'linux' ? sandboxWorks() : { ok: false, why: 'this is not Linux' };
describe.skipIf(!can.ok)(`the Linux box${can.ok ? '' : ` (left out: ${can.why})`}`, () => {
  it('holds nothing of the home folder, the repository, the harness settings or the secrets of the system', async () => {
    const home = await mkdtemp(join(homedir(), '.mobigen-test-'));
    try {
      await writeFile(join(home, 'token'), 'SECRET');
      const closed = [join(home, 'token'), join(HARNESS_ROOT, '../.git'), join(HARNESS_ROOT, '../.env.example'), join(HARNESS_ROOT, 'config'), '/etc/shadow', '/etc/ssl', '/var', '/run', '/sys', '/root', '/mnt'];
      const r = await sh(`${closed.map((path) => `[ -e '${path}' ] && echo 'there: ${path}'`).join('; ')}; echo end`);
      expect(r.stdout, r.stderr).toBe('end\n');
      // the repository may lie below the home folder (it does on GitHub): then only the way to what is mounted may be there
      const open = [join(HARNESS_ROOT, 'node_modules'), join(HARNESS_ROOT, 'template'), join(HARNESS_ROOT, 'src/workspace/relay-inside.mjs'), cwd(), dirname(process.execPath)];
      const seen = (await sh(`[ -e '${homedir()}' ] && find '${homedir()}' ${open.map((path) => `-path '${path}' -prune -o`).join(' ')} -print; echo end`)).stdout.trim().split('\n');
      expect(seen.pop()).toBe('end');
      expect(seen.filter((path) => !open.some((o) => o.startsWith(`${path}/`)))).toEqual([]);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  it('covers a .env and the history in the copy and in a folder it is given to read', async () => {
    await put(b.paths.root, { 'work/t/backend/deep/.env.local': 'KEY1', 'work/t/.git/HEAD': 'OWN', 'live/deep/.env': 'KEY2', 'live/.git/HEAD': 'HISTORY', 'live/a.txt': 'shown' });
    const r = await p.run(['/bin/bash', '-c', `cat backend/deep/.env.local '${b.paths.live}/deep/.env' '${b.paths.live}/a.txt'; ls .git '${b.paths.live}/.git'; (echo x > '${b.paths.live}/a.txt') 2>/dev/null || echo closed`], { ...box(), reads: [b.paths.live] });
    expect(r.stdout.replace(/\n+/g, ' ')).toBe(`shown.git: ${b.paths.live}/.git: closed `);
  });

  it('a command sees of the build its own copy only: not live, staging, inputs, nor the tests and history of another copy', async () => {
    await put(b.paths.root, { 'work/other/tests/a.spec.ts': 'T', 'work/other/.git/HEAD': 'H', 'live/tests/a.spec.ts': 'T', 'live/.git/HEAD': 'H', 'staging/tests/a.spec.ts': 'T', 'inputs/a.txt': 'I', 'previews/1/a.txt': 'P', 'data/v1/store.json': 'D' });
    const r = await sh(`find '${b.paths.root}' -mindepth 1 | sort`);
    expect(r.stdout.trim().split('\n')).toEqual([b.paths.work, cwd(), join(cwd(), 'a.txt')]);
  });

  it('a link left in place of .out opens nothing in the next run, and is gone after the run', async () => {
    await put(b.paths.state, { 'build.json': 'STATE' });
    const left = await sh('ln -s ../../state .out');
    expect([left.code, await lstat(join(cwd(), '.out')).catch(() => null)]).toEqual([0, null]);
    // one that is there all the same
    const write = ['/bin/bash', '-c', 'cat .out/build.json; echo bad > .out/build.json; echo end'];
    await symlink('../../state', join(cwd(), '.out'));
    await expect(p.run(write, { ...box(), writable: [join(cwd(), '.out')] })).rejects.toThrow('leads elsewhere through a link');
    expect((await p.run(write, box())).stdout).toBe('end\n');
    await mkdir(join(cwd(), '.out'));
    await symlink('../../../state', join(cwd(), '.out/tests'));
    await expect(p.run(write, { ...box(), writable: [join(cwd(), '.out/tests')] })).rejects.toThrow('leads elsewhere through a link');
    expect(await readFile(join(b.paths.state, 'build.json'), 'utf8')).toBe('STATE');
  });

  it('is not made when the folder of the command, or one it may write or read, is a link or lies behind one', async () => {
    await put(b.paths.root, { 'state/build.json': 'STATE', 'trial/real/a.txt': 'a' });
    await symlink('../state', join(b.paths.trial, 'linked'));
    await symlink('../state', join(b.paths.work, 'linked'));
    await symlink('t', join(b.paths.work, 'same'));
    for (const o of [{ cwd: join(b.paths.work, 'linked') }, { cwd: join(b.paths.work, 'same') }, { writable: [join(b.paths.trial, 'linked')] }, { writable: [join(b.paths.trial, 'linked/build.json')] }, { reads: [join(b.paths.trial, 'linked')] }]) {
      await expect(p.run(['/bin/true'], { ...box(), ...o }), JSON.stringify(o)).rejects.toThrow('leads elsewhere through a link');
    }
    expect((await p.run(['/bin/true'], { ...box(), writable: [join(b.paths.trial, 'real')] })).code).toBe(0);
  });

  it('a server writes its data and nothing in the folder it runs in', async () => {
    const data = join(b.paths.trial, 'data');
    await put(data, { 'a.txt': 'a' });
    const r = await p.run(['/bin/bash', '-c', `echo x > '${data}/b.txt' && echo saved; (echo x > a.txt) 2>/dev/null || echo closed`], { ...box(), readOnly: true, writable: [data] });
    expect(r.stdout).toBe('saved\nclosed\n');
  });

  it('whatever is put in the place of its socket, the harness calls no other socket of this machine', async () => {
    const other = join(b.base, 'other.sock');
    let asked = 0;
    const server = createServer((socket) => { asked += 1; socket.on('error', () => undefined).end('OTHER'); });
    await new Promise<void>((done) => server.listen(other, done));
    const port = await freePort();
    const made = await openRelay(b.base, { serves: port });
    const spot = join(made.dir, 'serve.sock');
    const own = createServer((socket) => void socket.on('error', () => undefined).end('OWN'));
    await new Promise<void>((done) => own.listen(join(made.dir, 'own.sock'), done));
    await symlink(other, join(made.dir, 'link'));
    // as a program in the box would: the socket and the link take turns at the name, as fast as it goes
    const swap = spawn('/usr/bin/python3', ['-c', `import os,time
d=${JSON.stringify(made.dir)}
end=time.time()+2
while time.time()<end:
    for n in ('own.sock','link'):
        os.link(f'{d}/{n}', f'{d}/next', follow_symlinks=False); os.rename(f'{d}/next', f'{d}/serve.sock') if not os.path.lexists(f'{d}/serve.sock') else (os.unlink(f'{d}/serve.sock'), os.rename(f'{d}/next', f'{d}/serve.sock'))`], { stdio: 'inherit' });
    const ended = new Promise((done) => swap.once('exit', done));
    await until(() => existsSync(spot));
    let answered = 0;
    const call = (): Promise<string> => new Promise((done) => {
      let text = '';
      connect(port, '127.0.0.1').on('data', (d) => { text += d.toString(); }).on('error', () => undefined).on('close', () => done(text));
    });
    while (swap.exitCode === null) for (const text of await Promise.all(Array.from({ length: 20 }, call))) if (text === 'OWN') answered += 1;
    await ended;
    made.close();
    own.close();
    server.close();
    expect(asked).toBe(0);
    expect(answered).toBeGreaterThan(20);
  });

  it('may read what the user entered, as the step to a database does, and not change it; the state stays out of sight', async () => {
    await put(b.paths.root, { 'data/v1/store.json': 'mine', 'data/moved/x': '', 'state/secret.json': 'hidden' });
    const r = await p.run(['/bin/bash', '-c', `cat ../../data/v1/store.json; : 2>/dev/null > ../../data/v1/store.json; cp ../../data/v1/store.json ../../data/moved/x; ls ../../state; echo; echo end`],
      { ...box(), reads: [join(b.paths.data, 'v1')], writable: [join(b.paths.data, 'moved')] });
    expect(r.stdout, r.stderr).toBe('mine\nend\n');
    expect(await readFile(join(b.paths.data, 'v1/store.json'), 'utf8')).toBe('mine');
    expect(await readFile(join(b.paths.data, 'moved/x'), 'utf8')).toBe('mine');
  });

  it('sees neither the harness nor its environment, and cannot change the system under it', async () => {
    process.env['PLANTED_FOR_TEST'] = 'must-not-travel';
    // opened for adding, and nothing is added: harmless also where it is open
    const r = await sh(`cat /proc/[0-9]*/environ | tr '\\0' '\\n' | cut -c1-40 | grep -i 'must-not\\|proxy'; [ "$(ls /proc | grep -c '^[0-9]')" -lt 8 ] || echo 'sees other processes';
      for f in /proc/sys/kernel/core_pattern /proc/sysrq-trigger /etc/new /usr/new /new '${b.paths.root}/new'; do (: >> "$f") 2>/dev/null && echo "writable: $f"; done; echo end`);
    delete process.env['PLANTED_FOR_TEST'];
    expect(r.stdout, r.stderr).toBe('end\n');
  });

  it('sees no way in or out that was made for another command', async () => {
    const child = await p.start('server', ['/bin/sleep', '30'], { ...box(), reach: [1], serves: await freePort() });
    const r = await sh('ls -d /tmp/*-box 2>/dev/null; find /tmp -type s; echo end');
    await child.stop();
    expect(r.stdout).toBe('end\n');
  });

  it('a stop asks politely first, so that a server can save', async () => {
    const code = `process.on('SIGTERM', () => setTimeout(() => { require('fs').writeFileSync('saved', 'yes'); process.exit(0); }, 300)); console.log('READY'); setInterval(() => {}, 1000);`;
    const child = await p.start('saver', [process.execPath, '-e', code], { ...box(), serves: await freePort() });
    await until(() => child.output().includes('READY'));
    await child.stop();
    expect(await readFile(join(cwd(), 'saved'), 'utf8').catch(() => 'not saved')).toBe('yes');
  });

  it('everything inside ends with a stop, also what left the process group and ignores the signal', async () => {
    const line = `sleep 31${process.pid}`;
    const child = await p.start('stubborn', ['/bin/bash', '-c', `trap '' TERM; setsid ${line} & ${line} & wait; ${line}`], box());
    expect(await until(() => running(line) >= 2)).toBe(true);
    await child.stop();
    expect(await until(() => running(line) === 0)).toBe(true);
  });

  it('the box ends with the harness, also when that is killed', async () => {
    const seconds = `32${process.pid}`;
    const harness = spawn(process.execPath, ['--input-type=module', '-e', `const { createProcesses } = await import(${JSON.stringify(join(HARNESS_ROOT, 'src/workspace/index.ts'))});
      await createProcesses(${JSON.stringify(b.paths)}).start('left', ['sleep', '${seconds}'], { cwd: ${JSON.stringify(cwd())}, sandbox: 'model-code' }); setInterval(() => {}, 1000);`], { stdio: 'ignore' });
    expect(await until(() => running(`sleep ${seconds}`) === 1)).toBe(true);
    harness.kill('SIGKILL');
    expect(await until(() => running(`sleep ${seconds}`) === 0)).toBe(true);
  });

  it('memory inside is counted, and a command of low priority has it from its start', async () => {
    const small = createProcesses(b.paths, { memoryMb: 300 });
    const r = await small.run([process.execPath, '-e', 'globalThis.kept = Buffer.alloc(500 * 1024 * 1024, 1); setTimeout(() => {}, 20000);'], box());
    expect(r.stderr.split('\n')[0]).toContain('more than 300 MB of memory');
    // what leaves the process group, and loses its parent, still counts
    const hidden = await small.run(['/bin/bash', '-c', `(setsid '${process.execPath}' -e 'globalThis.kept = Buffer.alloc(500 * 1024 * 1024, 1); setTimeout(() => {}, 20000);' &) ; sleep 15`], box());
    expect(hidden.stderr.split('\n')[0]).toContain('more than 300 MB of memory');
    expect((await p.run(['/usr/bin/nice'], { ...box(), lowPriority: true })).stdout.trim()).toBe('10');
  });
});
