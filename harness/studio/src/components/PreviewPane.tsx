/** The running app in a phone frame, or the empty phone that says why there is none. */
import { Crosshair, ExternalLink, RotateCw, Smartphone } from 'lucide-react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { reveal } from '../editor/watch.ts';
import { getElement } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { useLive } from '../lib/live.ts';
import { BEZEL, fitScale, originOf, PHONE, readPicked, SCREEN, versionLabel, type NoApp, type Picked, whyNoApp } from '../lib/preview.ts';
import { useUi } from '../lib/ui.ts';
import { usePointing } from './pointing.ts';
import { Button, IconButton } from './ui/Button.tsx';

export function PreviewPane() {
  const envelope = useLive((s) => s.envelope);
  const online = useLive((s) => s.online);
  const pointing = usePointing((s) => s.pointing);
  const [reloads, setReloads] = useState(0);
  const [stage, size] = useSize();
  const url = envelope?.snapshot.preview.url ?? null;
  const version = envelope?.snapshot.preview.version ?? 'v0';
  const scale = fitScale(size.width, size.height);

  useEffect(() => {
    if (!url) usePointing.setState({ pointing: false });
  }, [url]);
  useEffect(() => {
    if (!pointing) return;
    const stop = (e: KeyboardEvent) => e.key === 'Escape' && usePointing.setState({ pointing: false });
    window.addEventListener('keydown', stop);
    return () => window.removeEventListener('keydown', stop);
  }, [pointing]);

  if (!envelope) return null;
  const why = url ? null : whyNoApp(envelope.snapshot, envelope.intake);
  return (
    <section aria-label="Running app" className="flex min-h-0 flex-col">
      <header className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-3">
        <h2 className="min-w-0 flex-1 truncate t-mark text-ink-soft">{url ? versionLabel(version) : 'Running app'}</h2>
        {url && (
          <>
            <Button
              look="quiet"
              aria-pressed={pointing}
              className={cn('h-7 gap-1 px-2.5 text-[12px]', pointing && 'bg-hover text-ink')}
              onPress={() => usePointing.setState({ pointing: !pointing })}
            >
              <Crosshair size={13} aria-hidden="true" /> {pointing ? 'Tap an element' : 'Point at something'}
            </Button>
            <IconButton label="Reload the app" onClick={() => setReloads((n) => n + 1)}>
              <RotateCw size={14} aria-hidden="true" />
            </IconButton>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in its own window"
              title="Open in its own window"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-hover hover:text-ink"
            >
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </>
        )}
      </header>
      <div className="min-h-0 flex-1">
        <div ref={stage} className="grid h-full min-h-0 w-full place-items-center overflow-hidden p-4">
          {url ? (
            <AppFrame key={`${url}|${version}|${reloads}`} url={url} scale={scale} online={online} reload={() => setReloads((n) => n + 1)} />
          ) : (
            why && <NoAppYet why={why} scale={scale} />
          )}
        </div>
      </div>
      {url && <p className="shrink-0 px-3 pb-2 text-center text-[11px] leading-snug text-ink-faint">This is a browser. The keyboard, vibration, maps, gestures and some effects differ on a phone.</p>}
    </section>
  );
}

/** A tapped element opens its file at the line that draws it (M9). */
async function leadTo(found: Picked): Promise<void> {
  const at = await getElement(found.screen, found.element).catch(() => null);
  if (!at?.file || usePointing.getState().picked !== found) return;
  reveal(at.file);
  useUi.getState().jump(at.file, at.line);
  usePointing.setState({ where: `${at.file}, line ${at.line}` });
}

/** The phone's outer edge at this scale. */
const outer = (scale: number): CSSProperties => ({ width: PHONE.width * scale, height: PHONE.height * scale, borderRadius: 46 * scale });

/** Words are never scaled down with the phone: in a box too small for a readable phone, they stand alone. */
function NoAppYet({ why, scale }: { why: NoApp; scale: number }) {
  const phone = PHONE.width * scale >= 232;
  const words = (
    <div role="status" className="m-auto grid justify-items-center gap-1.5 text-center">
      {!phone && <Smartphone size={22} strokeWidth={1.5} aria-hidden="true" className="text-ink-faint" />}
      <p className={cn('t-label', why.tone === 'bad' && 'text-bad-ink', why.tone === 'warn' && 'text-warn-ink')}>{why.title}</p>
      <p className="max-w-[30ch] t-small break-words text-ink-faint">{why.detail}</p>
    </div>
  );
  if (!phone) return <div className="flex h-full w-full overflow-y-auto px-2 scrollbar-soft">{words}</div>;
  return (
    <div style={{ ...outer(scale), padding: BEZEL * scale }} className="bg-[var(--frame)] shadow-[var(--paper-lift)]">
      <div style={{ borderRadius: 36 * scale }} className="flex h-full overflow-y-auto bg-sunk p-4 scrollbar-soft">{words}</div>
    </div>
  );
}

/** The app keeps its own 390px of width and is scaled as a picture of itself. */
function AppFrame({ url, scale, online, reload }: { url: string; scale: number; online: boolean; reload: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [late, setLate] = useState(false);
  const pointing = usePointing((s) => s.pointing);
  const sent = useRef(false);

  useEffect(() => {
    if (loaded) return;
    // the page's policy allows no request to the app, so time is all there is to go by
    const timer = window.setTimeout(() => setLate(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [loaded]);

  // posted only once the frame has loaded: before that its origin is not the app's
  useEffect(() => {
    const origin = originOf(url);
    if (!loaded || !origin || (!pointing && !sent.current)) return;
    frame.current?.contentWindow?.postMessage({ type: 'mde:pick', on: pointing }, origin);
    sent.current = pointing;
  }, [pointing, loaded, url]);

  useEffect(() => {
    const picked = (e: MessageEvent) => {
      const screens = useLive.getState().envelope?.snapshot.tiles.map((t) => t.screen) ?? [];
      const found = readPicked(e, { frame: frame.current?.contentWindow, url, screens });
      if (!found || !usePointing.getState().pointing) return;
      usePointing.setState({ pointing: false, picked: found, where: null });
      void leadTo(found);
    };
    window.addEventListener('message', picked);
    return () => window.removeEventListener('message', picked);
  }, [url]);

  const trouble = !online ? 'The harness does not answer, so the app may not either.' : late && !loaded ? 'The app has not answered for ten seconds.' : null;
  return (
    <div style={outer(scale)} className={cn('relative bg-[var(--frame)] shadow-[var(--paper-lift)]', pointing && 'outline-2 outline-offset-2 outline-sky')}>
      <div style={{ position: 'absolute', left: BEZEL * scale, top: BEZEL * scale, width: SCREEN.width * scale, height: SCREEN.height * scale, borderRadius: 36 * scale }} className="overflow-hidden bg-white">
        <iframe
          ref={frame}
          src={url}
          title="The running app"
          sandbox="allow-scripts allow-same-origin allow-forms"
          onLoad={() => setLoaded(true)}
          style={{ width: SCREEN.width, height: SCREEN.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}
          className="block border-0"
        />
      </div>
      {trouble && (
        <div role="alert" className="absolute inset-x-2 bottom-4 grid justify-items-center gap-2 rounded-[10px] border border-line-strong bg-row p-3 text-center t-small shadow-[var(--paper-lift)]">
          <p className="text-warn-ink">{trouble}</p>
          <Button onPress={reload}>Reload</Button>
        </div>
      )}
    </div>
  );
}

/** The size of a box, kept up to date. */
function useSize() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!node) return;
    const watch = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(node);
    return () => watch.disconnect();
  }, [node]);
  return [setNode, size] as const;
}
