/** "On my phone": the link for a phone on the same Wi-Fi, and the phone build and tests of the preview (design 8.4). */
import type { AppModel, AppModelStore, BuildPaths, Verdict } from '../contracts/index.ts';
import { messageOf, redact } from '../core/index.ts';
import { qrOf, qrSvg } from './qr.ts';

export type Platform = 'ios' | 'android';
interface Said { verdict: Verdict; say: string }
/** The part of the phone service (src/phone) the page uses. */
export interface PagePhone {
  tools(): Promise<{ tool: string; found: boolean; say: string }[]>;
  open(previewUrl: string, model: AppModel): Promise<{ ok: true; url: string; app: string; say: string; stop(): Promise<void> } | { ok: false; say: string }>;
  test(model: AppModel, platform: Platform, previewUrl?: string): Promise<{ build: Said; flows: Said; shots?: Said }>;
}
export interface PhoneStatus {
  available: boolean;
  say: string;
  link: { url: string; app: string; say: string } | null;
  test: { platform: Platform; running: boolean; build: Said | null; flows: Said | null; shots?: Said } | null;
}

export function createPagePhone(o: { paths: BuildPaths; phone?: PagePhone | undefined; models?: Pick<AppModelStore, 'load'> | undefined; previewUrl(): string | null }) {
  let open: Extract<Awaited<ReturnType<PagePhone['open']>>, { ok: true }> | null = null;
  let test: PhoneStatus['test'] = null;
  let opening: Promise<{ ok: boolean; say: string }> | null = null;
  const absent = 'The phone service is not connected to this page. In a terminal: harness phone <app>.';
  const off = async () => {
    const was = open;
    open = null;
    await was?.stop();
  };

  async function show(): Promise<{ ok: boolean; say: string }> {
    if (!o.phone || !o.models) return { ok: false, say: absent };
    const url = o.previewUrl();
    if (!url) return { ok: false, say: 'There is no preview yet. The link appears when the app can be tried.' };
    await off();
    const made = await o.phone.open(url, await o.models.load(o.paths.live));
    if (!made.ok) return made;
    open = made;
    return { ok: true, say: made.say };
  }

  return {
    status: (): PhoneStatus => ({
      available: Boolean(o.phone && o.models),
      say: o.phone && o.models ? '' : absent,
      link: open && { url: open.url, app: open.app, say: open.say },
      test,
    }),
    async set(on: boolean): Promise<{ ok: boolean; say: string }> {
      if (!on) {
        await off();
        return { ok: true, say: 'The phone can no longer reach the app.' };
      }
      opening ??= show().finally(() => { opening = null; });
      return opening;
    },
    async run(platform: Platform): Promise<{ ok: boolean; say: string }> {
      const { phone, models } = o;
      if (!phone || !models) return { ok: false, say: absent };
      if (test?.running) return { ok: false, say: 'A phone build is already running.' };
      const url = o.previewUrl();
      if (!url) return { ok: false, say: 'There is no preview yet.' };
      const mine: NonNullable<PhoneStatus['test']> = { platform, running: true, build: null, flows: null };
      test = mine;
      // the phone app is built with the address of the server: the open link's, or the preview's own
      void models.load(o.paths.live).then((model) => phone.test(model, platform, open?.url ?? url)).then(
        (r) => {
          const said = (x: Said): Said => ({ verdict: x.verdict, say: redact(x.say) });
          test = { ...mine, running: false, build: said(r.build), flows: said(r.flows), ...(r.shots ? { shots: said(r.shots) } : {}) };
        },
        (error: unknown) => { // it broke: that is not a pass
          const broke: Said = { verdict: 'did-not-run', say: redact(messageOf(error)) };
          test = { ...mine, running: false, build: broke, flows: broke };
        },
      );
      return { ok: true, say: 'Started. The result appears under "On my phone".' };
    },
    stop: off,
    /** the QR code of the open link: `web` for the phone's browser, `app` for our development build */
    picture(name: 'web' | 'app'): string | null {
      const dark = open && qrOf(name === 'web' ? open.url : open.app);
      return dark ? qrSvg(dark) : null;
    },
  };
}
