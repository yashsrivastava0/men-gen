import { link, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bench, SCREEN } from './bench.ts';

const edits = (oldText: string, newText: string) => [{ oldText, newText }];

describe('the path guard (design 5.5)', () => {
  it.each([
    ['../../live/x.ts', 'outside_lease'], ['/etc/hosts', 'outside_lease'], ['frontend/screens/SCR-00/a.ts', 'outside_lease'], ['frontend/screens/SCR-0066/a.ts', 'outside_lease'],
    ['package.json', 'read_only'], ['Shared/Generated/app.ts', 'read_only'], ['runtime/x.ts', 'read_only'], ['shared/model/app.json', 'read_only'],
    ['frontend/screens/SCR-006/a.gen.ts', 'read_only'], ['frontend/screens/SCR-006/.env.local', 'secret_path'], ['.git/config', 'secret_path'], ['node_modules/a/b.ts', 'read_only'],
  ])('refuses to write %s: %s', async (path, code) => {
    const b = await bench();
    expect((await b.run('write', { path, content: 'a' })).error).toBe(code);
    expect(b.now().files).toEqual([]);
  });
  it('stores the name as the disk has it, whatever the letter case', async () => {
    const b = await bench();
    expect((await b.run('write', { path: 'Frontend/Screens/scr-006/New.tsx', content: 'a\n' })).error).toBeUndefined();
    expect(b.now().files.map((f) => f.path)).toEqual(['frontend/screens/SCR-006/New.tsx']);
  });
  it('refuses links and files with two names', async () => {
    const b = await bench();
    await writeFile(join(b.root, 'secret.txt'), 'outside');
    await symlink(join(b.root, 'secret.txt'), join(b.copy, 'frontend/screens/SCR-006/link.ts'));
    await link(join(b.copy, 'shared/generated/app.ts'), join(b.copy, 'frontend/screens/SCR-006/hard.ts'));
    expect((await b.run('read', { path: 'frontend/screens/SCR-006/link.ts' })).error).toBe('outside_lease');
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/link.ts', content: 'a' })).error).toBe('outside_lease');
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/hard.ts', content: 'a' })).error).toBe('read_only');
  });
  it('an old attempt, or a task that is over, can no longer write', async () => {
    const b = await bench();
    b.set({ attempt: 2 });
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/a.ts', content: 'a' })).error).toBe('refused');
    b.set({ attempt: 1, status: 'cancelled' });
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/a.ts', content: 'a' })).error).toBe('refused');
  });
});

describe('read, grep, glob', () => {
  it('shows a range, and says what is missing, hidden, secret or binary', async () => {
    const b = await bench({ files: { 'shared/calls/a.ts': 'hidden', 'frontend/kit/b.bin': 'a\0b', 'frontend/kit/.env': 'K=1' } });
    expect((await b.run('read', { path: join(b.copy, SCREEN), offset: 2, limit: 1 })).text).toBe(`${SCREEN}  lines 2-2 of 3\ntwo\n[1 more lines. Use offset=3]`);
    expect((await b.run('read', { path: 'frontend/none.ts' })).error).toBe('not_found');
    expect((await b.run('read', { path: 'shared/calls/a.ts' })).error).toBe('refused');
    expect((await b.run('read', { path: 'frontend/kit/b.bin' })).error).toBe('binary');
    expect((await b.run('read', { path: 'frontend/kit/.env' })).error).toBe('secret_path');
  });
  it('finds the one file of a name that was asked for in the wrong folder, and says so', async () => {
    const b = await bench({ files: { 'frontend/base/press/Chip.tsx': 'export const Chip = 1;\n', 'frontend/base/a/Two.tsx': 'a', 'frontend/base/b/Two.tsx': 'b' } });
    const got = await b.run('read', { path: 'frontend/kit/Chip.tsx' });
    expect(got.text).toMatch(/there is no frontend\/kit\/Chip\.tsx.*\nfrontend\/base\/press\/Chip\.tsx.*\nexport const Chip/);
    expect((await b.run('grep', { pattern: 'Chip', path: 'frontend/base/Chip.tsx' })).text).toContain('frontend/base/press/Chip.tsx:1:');
    expect((await b.run('read', { path: 'frontend/kit/Two.tsx' })).error).toBe('not_found');
  });
  it('gives a long file in parts, and the whole book only in a small one, saying why', async () => {
    const long = Array.from({ length: 3000 }, (_, n) => `line ${n} ${'x'.repeat(40)}`).join('\n');
    const b = await bench({ files: { 'shared/kit.ts': long, 'spec/records.json': long } });
    const file = (await b.run('read', { path: 'shared/kit.ts' })).text;
    expect(file.length).toBeLessThan(26 * 1024);
    expect(file).toContain('Use offset=');
    const book = (await b.run('read', { path: 'spec/records.json' })).text;
    expect(book.length).toBeLessThan(7 * 1024);
    expect(book).toContain('grep its ID');
  });
  it('searches sorted, leaves out hidden and secret files, cuts long lines', async () => {
    const b = await bench({ files: { 'shared/calls/a.ts': 'two', 'frontend/kit/.env': 'two', 'frontend/kit/z.ts': `${'x'.repeat(3000)}two${'y'.repeat(3000)}` } });
    const { text } = await b.run('grep', { pattern: 'two' });
    expect(text.split('\n').map((l) => l.split(':').slice(0, 2).join(':'))).toEqual(['frontend/kit/z.ts:1', `${SCREEN}:2`]);
    expect(text.length).toBeLessThan(800);
    expect((await b.run('grep', { pattern: 'two(' })).text).toBe('(searched as plain text: the pattern is no regular expression)\nno match in 4 files');
    expect((await b.run('glob', { pattern: '*.ts' })).text).toBe('frontend/kit/z.ts\nshared/generated/app.ts');
  });
});

describe('slips whose meaning is clear are put right (phase 6)', () => {
  it.each<[string, Record<string, unknown>]>([
    ['the names other tools use', { file_path: SCREEN, old_string: 'two', new_string: 'TWO' }],
    ['everything in one wrapper, as text', { arguments: JSON.stringify({ path: SCREEN, edits: [{ oldText: 'two', newText: 'TWO' }] }) }],
    ['an app folder in front', { path: `/work/app/${SCREEN}`, oldText: 'two', newText: 'TWO' }],
    ['app/ in front', { path: `app/${SCREEN}`, oldText: 'two', newText: 'TWO' }],
    ['a bare file name of the own folder', { path: 'Screen.tsx', oldText: 'two', newText: 'TWO' }],
  ])('%s', async (_name, args) => {
    const b = await bench();
    expect((await b.run('edit', args)).text).toContain(`edited ${SCREEN}: 1 place`);
    expect(await b.text(SCREEN)).toBe('one\nTWO\nthree\n');
  });
  it('takes the fences off a file, and turns \\n written out into line ends', async () => {
    const b = await bench();
    const path = 'frontend/screens/SCR-006/part.tsx';
    await b.run('write', { path, content: '```tsx\nconst a = 1;\nconst b = 2;\n```' });
    expect(await b.text(path)).toBe('const a = 1;\nconst b = 2;\n');
    await b.run('write', { path, content: 'const a = 1;\\nconst b = \\"2\\";\\nconst c = 3;\\n' });
    expect(await b.text(path)).toBe('const a = 1;\nconst b = "2";\nconst c = 3;\n');
  });
  it('reads several files in one call, by import name and without the ending too', async () => {
    const b = await bench({ files: { 'frontend/kit/Card.tsx': 'card\n', 'frontend/kit/Row.tsx': 'row\n' } });
    expect((await b.run('read', { paths: ['@kit/Card', 'frontend/kit/Row.tsx'] })).text).toBe('frontend/kit/Card.tsx  lines 1-1 of 1\ncard\n\nfrontend/kit/Row.tsx  lines 1-1 of 1\nrow');
    expect((await b.run('read', { path: ['frontend/kit/Card.tsx', 'frontend/kit/Gone.tsx'] })).text).toContain('frontend/kit holds: Card.tsx, Row.tsx.');
  });
});

describe('skills by name (design 5.7)', () => {
  it('opens a skill of the role, and answers another name with the list', async () => {
    const skills = { load: async (name: string) => ({ name, text: `how to use ${name}` }) };
    const b = await bench({ role: { skills: ['motion', 'forms'] }, deps: { skills } });
    expect((await b.run('read', { path: 'skill:forms' })).text).toBe('skill:forms\nhow to use forms');
    const other = await b.run('read', { path: 'skill:write-tests' });
    expect([other.error, other.text]).toEqual(['not_found', 'error not_found: your role has no skill "write-tests". There are: forms, motion.']);
    expect((await b.run('read', { path: 'skill:../../secret' })).error).toBe('not_found');
  });
});

describe('edit and write', () => {
  it('an unread file takes an exact edit; a near one, and a version that changed since, get the file instead', async () => {
    const b = await bench();
    const near = await b.run('edit', { path: SCREEN, edits: edits('one\n  two', '1') });
    expect([near.error, near.text.endsWith('call edit again:\none\ntwo\nthree\n')]).toEqual(['stale_file', true]);
    const other = await bench();
    expect((await other.run('edit', { path: SCREEN, edits: edits('one', '1') })).error).toBeUndefined();
    await writeFile(join(other.copy, SCREEN), 'one\nchanged by a command\n');
    expect((await other.run('write', { path: SCREEN, content: 'new' })).text).toContain('changed by a command');
    await writeFile(join(other.copy, SCREEN), 'one\nchanged again\n');
    expect((await other.run('edit', { path: SCREEN, edits: edits('one', '1') })).error).toBe('stale_file');
    expect((await other.run('edit', { path: SCREEN, edits: edits('one', '1') })).error).toBeUndefined(); // it has seen it now
  });
  it('matches whole lines whose spaces or quotes differ, and keeps the file\'s own indent', async () => {
    const b = await bench({ files: { [SCREEN]: 'a\n    <Row>\n      <Txt>say “hi”</Txt>\n    </Row>\nz\n' } });
    await b.run('read', { path: SCREEN });
    await b.run('edit', { path: SCREEN, edits: edits('<Row>\n  <Txt>say "hi"</Txt>\n</Row>\n', '<Row>\n  <Txt>hello</Txt>\n</Row>\n') });
    expect(await b.text(SCREEN)).toBe('a\n    <Row>\n      <Txt>hello</Txt>\n    </Row>\nz\n');
  });
  it('does the edits that fit and names the one that does not', async () => {
    const b = await bench({ files: { [SCREEN]: 'say “hi”\ntwo\ntwo\n' } });
    await b.run('read', { path: SCREEN });
    const miss = await b.run('edit', { path: SCREEN, edits: edits('say "hi" to', 'x') });
    expect([miss.error, miss.text.includes('from line 1')]).toEqual(['no_match', true]);
    const many = await b.run('edit', { path: SCREEN, edits: edits('two', '2') });
    expect([many.error, many.text.includes('lines 2, 3')]).toEqual(['many_matches', true]);
    expect(await b.text(SCREEN)).toBe('say “hi”\ntwo\ntwo\n');
    const some = await b.run('edit', { path: SCREEN, edits: [...edits('say', 'tell'), ...edits('two', '2')] });
    expect([some.error, some.text.includes('NOT done, send only these again:\nedit 2: oldText is there 2 times')]).toEqual([undefined, true]);
    expect(await b.text(SCREEN)).toBe('tell “hi”\ntwo\ntwo\n');
    expect((await b.run('edit', { path: SCREEN, edits: edits('say “hi”', 'tell “hi”') })).text).toContain('newText is there already, at line 1');
  });
  it('keeps CRLF and the byte order mark, and takes edits as a JSON string', async () => {
    const b = await bench({ files: { [SCREEN]: '\uFEFFone\r\ntwo\r\n' } });
    await b.run('read', { path: SCREEN });
    const r = await b.run('edit', { path: SCREEN, edits: JSON.stringify(edits('one\ntwo', 'one\nand\ntwo')) });
    expect(r.text).toContain('1 place (lines 1-3)');
    expect(await b.text(SCREEN)).toBe('\uFEFFone\r\nand\r\ntwo\r\n');
  });
  it('two edits at once on one file both count', async () => {
    const b = await bench();
    await b.run('read', { path: SCREEN });
    const both = await Promise.all([b.run('edit', { path: SCREEN, edits: edits('one', '1') }), b.run('edit', { path: SCREEN, edits: edits('three', '3') })]);
    expect(both.map((r) => r.error)).toEqual([undefined, undefined]);
    expect(await b.text(SCREEN)).toBe('1\ntwo\n3\n');
    expect(b.now().files).toEqual([{ path: SCREEN, action: 'write', sha256: await b.hash(SCREEN) }]);
  });
  it('keeps the recorded list exact through write, delete and rewrite', async () => {
    const b = await bench();
    const fresh = 'frontend/screens/SCR-006/part.tsx';
    await b.run('write', { path: fresh, content: 'a\n' });
    await b.run('write', { path: fresh, delete: true });
    expect(b.now().files).toEqual([]);
    await b.run('read', { path: SCREEN });
    await b.run('write', { path: SCREEN, delete: true });
    expect(b.now().files).toEqual([{ path: SCREEN, action: 'delete', sha256: null }]);
    await b.run('write', { path: SCREEN, content: 'again\n' });
    expect(b.now().files).toEqual([{ path: SCREEN, action: 'write', sha256: await b.hash(SCREEN) }]);
  });
  it('an unread file is refused once and shown, a stub made by code may be replaced', async () => {
    const b = await bench({ files: { 'frontend/screens/SCR-006/stub.tsx': 'STUB' } });
    expect((await b.run('write', { path: SCREEN, content: 'new' })).error).toBe('stale_file');
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/stub.tsx', content: 'new' })).error).toBeUndefined();
  });
  it('refuses a huge text and a text that leaves a part out', async () => {
    const b = await bench();
    const path = 'frontend/screens/SCR-006/a.ts';
    expect((await b.run('write', { path, content: 'x'.repeat(5001) })).error).toBe('too_large');
    expect((await b.run('write', { path, content: 'a\n// ... rest unchanged\n' })).error).toBe('bad_args');
  });
});
