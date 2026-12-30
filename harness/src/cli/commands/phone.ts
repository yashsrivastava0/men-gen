/** `phone <app> [--platform ios|android]`: the link for a phone on the same Wi-Fi; with a platform, the phone build and tests (design 8.4). */
import type { AppModelStore, BuildSnapshot, Gate, Verdict } from '../../contracts/index.ts';
import { buildPaths, HarnessError, readJson } from '../../core/index.ts';
import { openPreview, type PhoneOpen, type PhoneService, type Platform } from '../../phone/index.ts';
import type { CliContext } from '../context.ts';
import { EXIT, UsageError } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

interface Parts { phone: PhoneService; models: Pick<AppModelStore, 'load'>; gate: Pick<Gate, 'startPreview' | 'stopPreview'> }

export function platformOf(value: string | undefined): Platform | null {
  if (value === undefined) return null;
  if (value !== 'ios' && value !== 'android') throw new UsageError('--platform is "ios" or "android".');
  return value;
}

/** Keeps the link open until Ctrl+C. */
async function hold(ctx: CliContext, made: PhoneOpen): Promise<boolean> {
  if (!made.ok) {
    ctx.out(`Phone    ${plain(made.say)}`);
    return false;
  }
  try {
    for (const line of [
      `Phone    ${made.url}`, `         ${plain(made.say)}`, `App link ${made.app}  (opens only with our development build installed; Expo Go cannot open it)`,
      'No QR picture: the harness has no QR library. Type the address into the browser of the phone.', 'Ctrl+C closes the link.',
    ]) ctx.out(line);
    await new Promise<void>((resolve) => {
      const off = ctx.onInterrupt(() => { off(); resolve(); });
    });
    return true;
  } finally {
    await made.stop();
  }
}

export async function phone(ctx: CliContext, o: { app: string; platform: Platform | null }): Promise<number> {
  await mustExist(ctx, o.app);
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) { // another process owns the build: only the link is made here, nothing is written
    if (o.platform) {
      ctx.err('The harness is already running for this app. Stop it first, or use "On my phone" on its page.');
      return EXIT.refused;
    }
    const url = (await running.get<{ snapshot: BuildSnapshot }>('/api/snapshot')).snapshot.preview.url;
    const { app } = await readJson<{ app: { scheme: string } }>(`${buildPaths(ctx.buildsDir, o.app).live}/shared/model/app.json`);
    if (url) return await hold(ctx, await openPreview(url, app.scheme)) ? EXIT.ok : EXIT.refused;
    ctx.out('There is no preview yet.');
    return EXIT.refused;
  }
  return withApp(ctx, o.app, async (harness) => {
    const { parts } = harness as { parts?: Parts }; // the composed harness has them
    if (!parts) throw new HarnessError('harness', 'This harness was put together without the phone service.');
    if (harness.state.build().app_version === 'v0') {
      ctx.out('The app is not finished yet, so there is nothing to try on a phone.');
      return EXIT.refused;
    }
    await harness.state.lock(); // released when the harness closes
    for (const tool of await parts.phone.tools()) ctx.out(`${tool.found ? 'Found  ' : 'Missing'}  ${plain(tool.say)}`);
    const model = await parts.models.load(harness.paths.live);
    let passed = true;
    if (o.platform) {
      const r = await parts.phone.test(model, o.platform);
      const line = (name: string, x: { verdict: Verdict; say: string }) => ctx.out(`${name}    ${x.verdict.replaceAll('-', ' ')}: ${plain(x.say)}`);
      line('Build', r.build);
      line('Tests', r.flows);
      passed = r.build.verdict === 'pass' && r.flows.verdict === 'pass';
    }
    const preview = await parts.gate.startPreview();
    try {
      const shown = await hold(ctx, await parts.phone.open(preview.url, model));
      return shown && passed ? EXIT.ok : EXIT.refused;
    } finally {
      await parts.gate.stopPreview();
    }
  });
}
