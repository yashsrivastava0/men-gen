/** Opens the page with a pretend build: `node scripts/web-demo.ts [port]`. No model, no book, no cost. Ctrl+C ends it. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createWeb } from '../src/web/index.ts';
import { demoBuild } from './demo-build.ts';

const dir = await mkdtemp(join(tmpdir(), 'web-demo-'));
const demo = await demoBuild(dir);
const web = await createWeb({ ...demo, port: Number(process.argv[2] ?? 5299) });
console.log(`Page: ${web.url}  (a pretend build; Ctrl+C ends it)`);
const picture = (tile: { title: string; screen: string }) => {
  const rows = Array.from({ length: 5 }, (_, i) => `<rect x="24" y="${190 + i * 104}" width="342" height="84" rx="14" fill="#fff"/><rect x="44" y="${214 + i * 104}" width="${120 + ((i * 53) % 110)}" height="12" rx="6" fill="#33443b"/><rect x="44" y="${238 + i * 104}" width="80" height="9" rx="4" fill="#a9b5ae"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="390" height="737"><rect width="390" height="737" fill="#e6ece4"/><text x="24" y="120" font-family="sans-serif" font-size="32" font-weight="700" fill="#26352d">${tile.title}</text>${rows}</svg>`)).png().toBuffer();
};
const timer = setInterval(() => void demo.step(picture), Number(process.env.DEMO_STEP_MS ?? 1800));
process.on('SIGINT', async () => {
  clearInterval(timer);
  await web.stop();
  await rm(dir, { recursive: true, force: true });
  process.exit(0);
});
