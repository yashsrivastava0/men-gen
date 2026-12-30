/** Opens the page with a pretend build: `node scripts/web-demo.ts [port]`. No model, no book, no cost. Ctrl+C ends it. */
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createWeb } from '../src/web/index.ts';
import { demoBuild } from './demo-build.ts';

const dir = await mkdtemp(join(tmpdir(), 'web-demo-'));
const demo = await demoBuild(dir);
const port = Number(process.argv[2] ?? 5299);
// a pretend app for the phone frame: two elements that answer to "point at something"
const APP = `<!doctype html><meta name="viewport" content="width=device-width"><title>Pretend app</title>
<style>body{font:16px system-ui;margin:0;padding:64px 20px;background:#e6ece4;color:#26352d}button{font:inherit;padding:14px;width:100%;border:0;border-radius:12px;background:#26352d;color:#fff}body.pick [data-id]{outline:2px dashed #1a5aa8}</style>
<h1 data-id="SCR-001.title">Today</h1><p id="who"></p><button data-id="SCR-001.new_order">New order</button>
<script>who.textContent=new URLSearchParams(location.search).get('phone')==='2'?'Signed in as the baker':'Signed in as a customer';
addEventListener('message',(e)=>{if(e.data?.type==='mde:pick')document.body.classList.toggle('pick',e.data.on)});
addEventListener('click',(e)=>{const id=e.target.dataset.id;if(id&&document.body.classList.contains('pick'))parent.postMessage({type:'mde:picked',screen:id.split('.')[0],element:id},'*')});</script>`;
const app = createServer((_, answer) => answer.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(APP));
await new Promise<void>((ready) => app.listen(port + 1, 'localhost', ready));
demo.snapshot.preview.url = `http://localhost:${port + 1}/`;
const web = await createWeb({ ...demo, port });
console.log(`Page: ${web.url}  (a pretend build; Ctrl+C ends it)`);
const picture = (tile: { title: string; screen: string }) => {
  const rows = Array.from({ length: 5 }, (_, i) => `<rect x="24" y="${190 + i * 104}" width="342" height="84" rx="14" fill="#fff"/><rect x="44" y="${214 + i * 104}" width="${120 + ((i * 53) % 110)}" height="12" rx="6" fill="#33443b"/><rect x="44" y="${238 + i * 104}" width="80" height="9" rx="4" fill="#a9b5ae"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="390" height="737"><rect width="390" height="737" fill="#e6ece4"/><text x="24" y="120" font-family="sans-serif" font-size="32" font-weight="700" fill="#26352d">${tile.title}</text>${rows}</svg>`)).png().toBuffer();
};
const timer = setInterval(() => void demo.step(picture), Number(process.env.DEMO_STEP_MS ?? 1800));
process.on('SIGINT', async () => {
  clearInterval(timer);
  app.close();
  app.closeAllConnections();
  await web.stop();
  await rm(dir, { recursive: true, force: true });
  process.exit(0);
});
