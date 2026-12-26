import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { RunOptions, RunResult } from '../../../src/contracts/index.ts';
import { bench, SCREEN } from './bench.ts';

/** A real shell without the sandbox: these tests are about the record of changes, not about the sandbox. */
const processes = { run: (cmd: string[], o: RunOptions) => new Promise<RunResult>((done) => execFile(cmd[0]!, cmd.slice(1), { cwd: o.cwd }, (e, stdout, stderr) => done({ code: e ? Number(e.code) : 0, stdout, stderr, timedOut: false, ms: 1 }))) };
const shell = () => bench({ role: { name: 'fixer', tools: ['bash', 'read', 'edit'] }, deps: { processes } });

describe('bash (design 5.6)', () => {
  it('records leased changes and puts the others back', async () => {
    const b = await shell();
    const r = await b.run('bash', { command: `echo new > ${SCREEN}; echo bad > shared/generated/app.ts; rm package.json; echo x > frontend/stray.ts; ln -s /etc frontend/screens/SCR-006/out` });
    expect(r.text).toContain(`exit 0\nchanged: ${SCREEN}\nput back, not yours to change: frontend/screens/SCR-006/out`);
    expect(b.now().files).toEqual([{ path: SCREEN, action: 'write', sha256: await b.hash(SCREEN) }]);
    expect([await b.text('shared/generated/app.ts'), await b.text('package.json')]).toEqual(['x\n', '{}\n']);
    await expect(b.text('frontend/stray.ts')).rejects.toThrow();
  });
  it('a file changed by a command must be read again before an edit', async () => {
    const b = await shell();
    await b.run('read', { path: SCREEN });
    await b.run('bash', { command: `echo one > ${SCREEN}` });
    expect((await b.run('edit', { path: SCREEN, edits: [{ oldText: 'one', newText: '1' }] })).error).toBe('stale_file');
  });
  it('refuses git, installs and .env', async () => {
    const b = await shell();
    const codes = await Promise.all(['git status', 'cd app && /usr/bin/git log', 'pnpm add x', 'cat .env'].map(async (command) => (await b.run('bash', { command })).error));
    expect(codes).toEqual(['refused', 'refused', 'refused', 'secret_path']);
  });
  it('keeps both ends of long output, hides machine paths, and gives equal text for equal output', async () => {
    const b = await shell();
    const [one, two] = [await b.run('bash', { command: 'pwd; seq 1 30000' }), await b.run('bash', { command: 'pwd; seq 1 30000' })];
    expect(one.text).toBe(two.text);
    expect(one.text).not.toContain(b.root);
    expect(one.text).toContain('full: .out/tool/1.txt');
    expect(one.text.trimEnd().endsWith('30000')).toBe(true);
    expect(await readFile(join(b.copy, '.out/tool/1.txt'), 'utf8')).toContain('\n15000\n');
  });
});

describe('look, report, ask_user', () => {
  it('shows a picture once, small, and stops at the limit', async () => {
    const png = async (background: string) => ({ mime: 'image/png' as const, base64: (await sharp({ create: { width: 400, height: 200, channels: 3, background } }).png().toBuffer()).toString('base64') });
    const shots = [await png('red'), await png('red'), await png('blue'), await png('green')];
    const trials = { look: async () => ({ ok: true, picture: shots.shift()!, text: 'look: fine', shot: 'a.png', problems: [] }) };
    const b = await bench({ role: { tools: ['look'] }, deps: { trials } });
    const first = await b.run('look', {});
    expect((await sharp(Buffer.from(first.pictures![0]!.base64, 'base64')).metadata()).width).toBe(100);
    expect((await b.run('look', {})).text).toContain('same as before');
    expect((await b.run('look', {})).pictures).toHaveLength(1);
    const last = await b.run('look', {});
    expect([last.pictures, last.text.includes('No picture')]).toEqual([undefined, true]);
    expect((await b.run('look', { screen: 'SCR-007' })).error).toBe('refused');
  });
  it('saves a finding for a known question only', async () => {
    const b = await bench({ role: { name: 'reviewer', tools: ['report'] } });
    expect((await b.run('report', { question: 42, screen: 'SCR-006', weight: 'hurts', note: 'x' })).error).toBe('bad_args');
    expect((await b.run('report', { question: 3, screen: 'SCR-006', weight: 'hurts', note: 'crowded' })).text).toBe('report: finding 1 saved (hurts, SCR-006)');
    expect(b.findings).toMatchObject([{ question: '3', weight: 'hurts' }]);
  });
  it('waits for the user, and does not ask the same thing twice', async () => {
    const b = await bench({ role: { name: 'editor', tools: ['ask_user'] } });
    const ask = { question: 'Percent or amount?', options: ['Percent', 'Amount'] };
    expect((await b.run('ask_user', { ...ask, options: ['one'] })).error).toBe('bad_args');
    const waiting = b.run('ask_user', ask);
    await expect.poll(() => b.now().status).toBe('needs_user');
    await b.state.saveQuestion({ ...b.questions[0]!, answer: 'Percent' });
    expect((await waiting).text).toBe('ask_user: the user chose "Percent"');
    expect(b.now().status).toBe('running');
    expect((await b.run('ask_user', ask)).text).toContain('Percent');
    expect(b.questions).toHaveLength(1);
  });
});
