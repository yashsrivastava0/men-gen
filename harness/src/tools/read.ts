/** Reads a text file or a picture and remembers the version, so a later edit cannot rest on an old one. */
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import type { ToolResult } from '../contracts/index.ts';
import { HarnessError, sha256 } from '../core/index.ts';
import { list } from './lib/args.ts';
import { errorResult, fail, ToolFail } from './lib/errors.ts';
import { sameName } from './lib/find-files.ts';
import { safeRead, namesBeside } from './lib/guard.ts';
import { READ_BYTES, WHOLE_BOOK_BYTES } from './lib/text.ts';
import type { Args, Session, ToolSpec } from './lib/types.ts';

const MOST = 8; // files of one call
const READ_LINES = 2000;
const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
const WHOLE_BOOK = /^(spec\/records\.json|shared\/model\/app\.json)$/;
const LIBRARY_OK = /(\.d\.[cm]?ts|\/package\.json)$/;

export async function shrink(bytes: Uint8Array, maxSide: number): Promise<{ mime: 'image/png' | 'image/jpeg'; base64: string; width: number; height: number }> {
  const png = bytes[0] === 0x89;
  const image = sharp(bytes, { limitInputPixels: 100_000_000 }).rotate().resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true });
  const { data, info } = await (png ? image.png() : image.jpeg({ quality: 85 })).toBuffer({ resolveWithObject: true });
  return { mime: png ? 'image/png' : 'image/jpeg', base64: data.toString('base64'), width: info.width, height: info.height };
}

/** `skill:<name>`: know-how the role text only lists. A worker opens the skills of its own role, no others (design 5.7). */
async function readSkill(s: Session, asked: string): Promise<string> {
  const name = asked.trim().toLowerCase().replace(/\/$/, '');
  const own = [...s.role.skills, ...(s.role.listed ?? [])].sort();
  if (!own.includes(name)) fail('not_found', `your role has no skill "${asked.trim()}"`, own.length ? `There are: ${own.join(', ')}.` : 'Your role has none.');
  if (!s.deps.skills) fail('harness', 'the skill store is not connected', 'Go on without it.');
  return `skill:${name}\n${(await s.deps.skills.load(name)).text}`;
}

export const read: ToolSpec = {
  name: 'read',
  description: 'Read text files of the app, or a picture. Give all the files you need at once in paths. Long files come in parts: go on with offset. Library types can be read under node_modules/<name>/ (.d.ts files). path skill:<name> opens a skill of your role.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Path inside the app, for example frontend/kit/Button.tsx' },
      paths: { type: 'array', items: { type: 'string' }, description: 'Several files in one call, up to 8' },
      offset: { type: 'integer', description: 'First line to read, from 1' },
      limit: { type: 'integer', description: 'How many lines' },
    },
  },
  mode: 'parallel',
  timeoutMs: 30_000,
  exact: true,
  prepare: (input) => (Array.isArray(input.path) ? { ...input, path: undefined, paths: input.path } : input),
  async run(input, _call, s) {
    const asked = [...new Set([...(input.path ? [String(input.path)] : []), ...list(input.paths)])];
    if (!asked.length) fail('bad_args', 'path is missing', 'Give a path inside the app, for example frontend/kit/Button.tsx.');
    if (asked.length === 1) return readOne(s, { ...input, path: asked[0] });
    const all: ToolResult[] = [];
    let room = READ_BYTES * 2;
    for (const [i, path] of asked.entries()) {
      if (i >= MOST || room <= 0) {
        all.push({ text: `[not read, ask for it alone: ${asked.slice(i).join(', ')}]` });
        break;
      }
      const one = await readOne(s, { path }).catch((error: unknown): ToolResult => {
        if (error instanceof ToolFail) return errorResult(error.code, error.message);
        if (error instanceof HarnessError) return errorResult('refused', `${path}: ${error.message}`);
        throw error;
      });
      room -= one.text.length;
      all.push(one);
    }
    const pictures = all.flatMap((r) => r.pictures ?? []);
    return { text: all.map((r) => r.text).join('\n\n'), ...(pictures.length ? { pictures } : {}), ...(all.every((r) => r.error) ? { error: all[0]!.error! } : {}) };
  },
};

async function readOne(s: Session, input: Args): Promise<ToolResult> {
  const skill = /^\s*skill:(.*)$/i.exec(String(input.path))?.[1];
  if (skill !== undefined) return { text: await readSkill(s, skill) };
  const file = await safeRead(s, input.path);
  if (!file.exists) {
    const same = await sameName(s, file.path);
    if (!same) return fail('not_found', `there is no file ${file.path}`, `${await namesBeside(s, file.path)}`);
    const found = await readOne(s, { ...input, path: same.path });
    return { ...found, text: `(there is no ${file.path}; this is the one file of that name)\n${found.text}` };
  }
  const bytes = await readFile(file.full).catch(async (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EISDIR') throw error;
    const names = (await readdir(file.full)).sort().slice(0, 40).join(', ');
    return fail('bad_args', `${file.path} is a folder. It holds: ${names}`, 'Read one of its files.');
  });
  if (file.path.startsWith('node_modules/') && !LIBRARY_OK.test(file.path)) fail('refused', 'only type files (.d.ts) and package.json of a library can be read', 'Read its .d.ts file.');
  if (PICTURE.test(file.path)) {
    const { max, max_side_px } = s.deps.config.settings.pictures;
    if (s.pictures >= max) fail('refused', `you have already seen ${max} pictures, the most for one conversation`, 'Go on without it.');
    const { mime, base64, width, height } = await shrink(bytes, max_side_px).catch(() => fail('binary', `${file.path} is not a picture that can be opened`, 'Go on without it.'));
    s.pictures += 1;
    return { text: `${file.path}  picture, shown at ${width} x ${height}`, pictures: [{ mime, base64 }] };
  }
  if (bytes.subarray(0, 8000).includes(0)) fail('binary', `${file.path} is not a text file`, 'Go on without it.');
  s.versions.set(file.path, sha256(bytes));
  const lines = bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  if (lines.length > 1 && lines.at(-1) === '') lines.pop();
  const from = Math.max(1, Math.floor(Number(input.offset ?? 1)));
  if (from > lines.length) fail('bad_args', `${file.path} has ${lines.length} lines`, `Use an offset up to ${lines.length}.`);
  const most = Math.min(READ_LINES, Math.max(1, Math.floor(Number(input.limit ?? READ_LINES))));
  const whole = WHOLE_BOOK.test(file.path);
  const room = whole ? WHOLE_BOOK_BYTES : READ_BYTES;
  const shown: string[] = [];
  let size = 0;
  for (const line of lines.slice(from - 1, from - 1 + most)) {
    size += Buffer.byteLength(line) + 1;
    if (size > room) {
      if (!shown.length) shown.push(`${line.slice(0, room / 4)} [line cut: ${line.length} characters. Use grep to find a place in it]`);
      break;
    }
    shown.push(line);
  }
  const last = from - 1 + shown.length;
  const more = lines.length - last;
  const why = whole && more > 0 ? ' This is the whole book of the app: what your job needs is already in what you were given. To find one thing, grep its ID.' : '';
  return { text: `${file.path}  lines ${from}-${last} of ${lines.length}\n${shown.join('\n')}${more > 0 ? `\n[${more} more lines. Use offset=${last + 1}]${why}` : ''}` };
}
