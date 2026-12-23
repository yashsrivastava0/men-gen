'use strict';

// node work/render.cjs [--duration 24] [--width 1600] [--fps 30]
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { pipeline } = require('node:stream/promises');

async function render() {
  const { values } = parseArgs({ options: {
    duration: { type: 'string', short: 'd', default: '24' },
    width: { type: 'string', short: 'w', default: '1600' },
    fps: { type: 'string', short: 'f', default: '30' },
    help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) {
    console.log('node work/render.cjs [--duration seconds] [--width pixels] [--fps rate]');
    return;
  }
  const duration = Number(values.duration);
  const width = Number(values.width);
  const fps = Number(values.fps);
  if (!(duration > 0 && duration <= 24)) throw Error('Duration must be within (0, 24] seconds.');
  if (!Number.isInteger(width) || width < 32 || width % 2) throw Error('Width must be an even integer of at least 32 pixels.');
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw Error('FPS must be an integer from 1 to 120.');
  const height = 2 * Math.round(width * 9 / 32);
  const count = Math.ceil(duration * fps);
  const input = path.resolve(__dirname, '../outputs/Mobigen-Breeze.html');
  const output = path.resolve(__dirname, '../outputs/Mobigen-Breeze.mp4');
  const bin = path.resolve(__dirname, '../../encoder/imageio_ffmpeg/binaries');
  const exe = process.env.FFMPEG_PATH || (fs.existsSync(bin) ? path.join(bin,fs.readdirSync(bin).find(n=>/^ffmpeg.*\.exe$/i.test(n))) : 'ffmpeg');
  fs.accessSync(input, fs.constants.R_OK);
  const url = pathToFileURL(input);
  url.searchParams.set('movie', '1');

  const { chromium } = require('playwright');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let encoder;
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.route(/^https?:\/\//, route => route.abort());
    let pageError;
    page.on('pageerror', e => { pageError = e; });
    await page.goto(url.href, { waitUntil: 'load' });
    if (pageError) throw pageError;
    await page.waitForFunction(() => typeof window.seekMeadow === 'function', undefined, { timeout: 10000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, img => img.decode()));
    });
    const client = await page.context().newCDPSession(page);
    await page.evaluate(()=>window.seekMeadow(0));
    const start = Date.now();
    console.log(`Capturing ${count} frames at ${width}x${height}, ${fps} fps.`);

    // Use the demo's own clock so a slow screenshot never drops a frame.
    async function* frames() {
      for (let i = 0; i < count; i++) {
        const ms = i * 1000 / fps;
        await page.evaluate(t => window.seekMeadow(t), ms);
        if (pageError) throw pageError;
        const { data } = await client.send('Page.captureScreenshot', {
          format: 'jpeg', quality: 96, fromSurface: true, captureBeyondViewport: false
        });
        yield Buffer.from(data, 'base64');
        if ((i + 1) % (fps * 2) === 0 || i === count - 1) {
          console.log(`${i + 1}/${count} frames, ${((Date.now() - start) / 1000).toFixed(1)} s elapsed`);
        }
      }
    }

    encoder = spawn(exe, [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-threads', '1', '-i', 'pipe:0',
      '-an', '-filter_threads', '1', '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
      '-c:v', 'libx264', '-threads', '4', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', output
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const [[code, signal]] = await Promise.all([once(encoder, 'close'), pipeline(frames(), encoder.stdin)]);
    if (code !== 0) throw Error('FFmpeg exited with ' + (signal || code));
    console.log('Saved ' + output);
  } finally {
    if (encoder && encoder.exitCode === null && !encoder.signalCode) encoder.kill();
    await browser.close();
  }
}

render().catch(error => { console.error(error); process.exitCode = 1; });
