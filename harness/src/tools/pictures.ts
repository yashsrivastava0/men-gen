/**
 * Finds pictures at Pexels and saves them in the copy, small, named by content, each with its licence record
 * (design 2.8, 5.3). The only place that reads PEXELS_API_KEY. Words from the source are data, never instructions.
 */
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import type { BuildPaths, Clock, HarnessConfig, PictureService, StateStore } from '../contracts/index.ts';
import { canonicalJson, exists, messageOf, readJson, rememberSecret, SerialQueue, sha256, writeAtomic } from '../core/index.ts';

export interface PictureDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  state?: StateStore;
  env?: Record<string, string | undefined>;
  /** for tests: a server that stands in for the picture host */
  source?: { api: string; hosts: string[] };
}
interface Photo { id: number; width: number; height: number; url: string; photographer: string; photographer_url: string; alt?: string; src: Record<string, string> }
interface Saved { id: string; file: string; shape: string; words: string }

const PEXELS = { api: 'https://api.pexels.com/v1/search', hosts: ['images.pexels.com'] };
const FOLDER = 'shared/demo/pictures';
const SIDE: Record<string, number> = { hero: 1600, background: 1600, card: 1000, empty: 1000, avatar: 400 };
const MOST_BYTES = 20_000_000;
const TIME_MS = 20_000;
const STAND_IN = 'Use the stand-in picture of the kit and say so in done.';

function isPicture(b: Uint8Array): boolean {
  const head = Buffer.from(b.subarray(0, 12)).toString('latin1');
  return head.startsWith('\xff\xd8\xff') || head.startsWith('\x89PNG\r\n') || (head.startsWith('RIFF') && head.endsWith('WEBP'));
}

const plain = (text: string | undefined) => (text ?? '').replace(/[^\p{L}\p{N} ,.'-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

async function download(address: string, hosts: string[], signal: AbortSignal): Promise<Uint8Array> {
  const url = new URL(address);
  if (!hosts.includes(url.host)) throw new Error('the picture is not on the picture host');
  const answer = await fetch(url, { signal, redirect: 'error' });
  if (!answer.ok || !answer.body) throw new Error(`the picture host answered ${answer.status}`);
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > MOST_BYTES) throw new Error('the picture is too large');
    parts.push(part);
  }
  const bytes = Buffer.concat(parts);
  if (!isPicture(bytes)) throw new Error('the file is not a picture');
  return bytes;
}

export function createPictures(deps: PictureDeps): PictureService {
  const key = (deps.env ?? process.env).PEXELS_API_KEY;
  rememberSecret(key);
  const source = deps.source ?? PEXELS;
  const cache = join(dirname(deps.paths.root), '.pictures'); // shared by every build
  const queue = new SerialQueue();
  let busyUntil = 0;

  async function fetchAll(words: string, o: Parameters<PictureService['find']>[0], signal: AbortSignal): Promise<Saved[] | string> {
    const url = new URL(source.api);
    url.searchParams.set('query', words);
    url.searchParams.set('per_page', String(o.count));
    if (o.orientation) url.searchParams.set('orientation', o.orientation);
    const answer = await fetch(url, { headers: { Authorization: key! }, signal, redirect: 'error' });
    if (answer.status === 429) {
      busyUntil = deps.clock.now().getTime() + (Number(answer.headers.get('retry-after')) || 600) * 1000;
      return 'busy';
    }
    if (!answer.ok) return `the picture source answered ${answer.status}`;
    const photos = ((await answer.json()) as { photos?: Photo[] }).photos ?? [];
    const saved: Saved[] = [];
    for (const photo of photos.slice(0, o.count)) {
      try {
        const bytes = await download(photo.src.large2x ?? photo.src.original ?? '', source.hosts, signal);
        const side = SIDE[o.use] ?? 1000;
        const small = await sharp(bytes, { limitInputPixels: 100_000_000 }).rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
        const name = sha256(small).slice(0, 16);
        await writeAtomic(join(cache, `${name}.jpg`), small);
        await writeAtomic(join(cache, `${name}.json`), canonicalJson({
          id: `${name}.jpg`, // the app server finds a demo picture by its file name
          source: 'Pexels', source_id: photo.id, link: photo.url, author: plain(photo.photographer), author_link: photo.photographer_url,
          licence: 'Pexels License', licence_link: 'https://www.pexels.com/license/', date: deps.clock.now().toISOString().slice(0, 10), words: plain(photo.alt), query: words,
        }));
        const shape = photo.width > photo.height * 1.1 ? 'landscape' : photo.height > photo.width * 1.1 ? 'portrait' : 'square';
        saved.push({ id: name, file: `${name}.jpg`, shape, words: plain(photo.alt) });
      } catch (error) {
        if (signal.aborted) throw error;
        deps.state?.log({ kind: 'tool', result: 'fail', tool: 'find_image', why: messageOf(error) });
      }
    }
    return saved;
  }

  return {
    async find(o) {
      if (!deps.config.keys.pexels || !key) return { ok: false, text: `find_image: not available, no picture source is set up. ${STAND_IN}`, files: [] };
      const words = `${o.query} ${plain(o.style)}`.trim().slice(0, 200);
      const list = join(cache, 'searches', `${sha256(canonicalJson([words, o.use, o.orientation ?? '', o.count]))}.json`);
      const signal = AbortSignal.any([o.signal, AbortSignal.timeout(TIME_MS * (o.count + 1))]);
      return queue.run(async () => {
        let found: Saved[] | string = await exists(list) ? await readJson<Saved[]>(list) : [];
        if (!found.length) {
          if (deps.clock.now().getTime() < busyUntil) return { ok: false, text: `find_image: the picture source is busy. ${STAND_IN}`, files: [] };
          found = await fetchAll(words, o, signal).catch((error: unknown) => {
            if (o.signal.aborted) throw error;
            return `the picture source could not be reached (${messageOf(error)})`;
          });
          if (typeof found === 'string') return { ok: false, text: `find_image: ${found === 'busy' ? 'the picture source is busy' : found}. ${STAND_IN}`, files: [] };
          if (!found.length) return { ok: false, text: `find_image: nothing found for "${o.query}". Use other words, or the stand-in picture of the kit.`, files: [] };
          await writeAtomic(list, canonicalJson(found));
        }
        const files: string[] = [];
        await mkdir(join(o.appDir, FOLDER), { recursive: true });
        for (const picture of found) {
          for (const file of [picture.file, `${picture.id}.json`]) {
            const target = join(o.appDir, FOLDER, file);
            if (await exists(target)) continue; // add-only: never written over
            await copyFile(join(cache, file), target);
            files.push(`${FOLDER}/${file}`);
          }
        }
        return { ok: true, text: found.map((p) => `${p.file} ${p.shape} "${p.words}" Pexels, licence saved. Use the picture id "${p.file}"`).join('\n'), files };
      });
    },
  };
}
