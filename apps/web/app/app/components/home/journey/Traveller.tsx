import { animate } from "motion/react";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { useStill } from "~/lib/media";
import {
  clearAt,
  DIVE,
  type Key,
  type Place,
  partOf,
  placeAt,
  SCENES,
  type Scene,
  type Span,
  type Spans,
} from "./path";

/** The phone is drawn this wide and scaled to its place, like the project page's (studio/phone.tsx). */
const BASE = 360;

interface Road {
  /** The whole journey, and its scenes: each stays in the window while its step is scrolled through. */
  root: RefObject<HTMLElement | null>;
}

const scenesIn = (root: HTMLElement) =>
  Object.fromEntries(
    SCENES.map((id) => [id, root.querySelector<HTMLElement>(`[data-scene="${id}"]`)]),
  ) as Record<Scene, HTMLElement | null>;

/** How far from the window's top a scene stays. */
const restOf = (scene: Element) => Number.parseFloat(getComputedStyle(scene).top) || 0;

/** Where every scene stays while the page scrolls on, in scroll positions. */
export function spansOf(root: HTMLElement): Spans | null {
  const scenes = scenesIn(root);
  const spans = {} as Spans;
  for (const id of SCENES) {
    const scene = scenes[id];
    const step = scene?.parentElement;
    if (!scene || !step) return null;
    const from = step.getBoundingClientRect().top + window.scrollY - restOf(scene);
    spans[id] = { from, to: from + step.offsetHeight - scene.offsetHeight };
  }
  return spans;
}

/** The places the scenes keep for the phone, in the window, while they stay. */
function keysOf(root: HTMLElement, spans: Spans, hero: Place | null): Key[] {
  const scenes = scenesIn(root);
  const at = (scene: Scene, what: string): Place | null => {
    const el = scenes[scene];
    const box = el?.getBoundingClientRect();
    const spot = el?.querySelector(what)?.getBoundingClientRect();
    return el && box && spot
      ? { x: spot.left, y: spot.top - box.top + restOf(el), s: spot.width / BASE }
      : null;
  };
  const keys: Key[] = [];
  const stay = (place: Place | null, { from, to }: Span, first?: Key["first"]) => {
    if (place) keys.push({ ...place, at: from, first }, { ...place, at: to });
  };
  const ask = at("ask", "[data-spot]");
  if (hero) keys.push({ ...hero, at: 0 });
  else if (ask) keys.push({ ...ask, y: ask.y + window.innerHeight, at: spans.ask.from - window.innerHeight });
  // beside the papers it has a lane of its own
  stay(ask, spans.ask, "x");
  stay(at("brief", "[data-spot]"), spans.brief);
  const dive = partOf(spans.map, DIVE);
  stay(at("map", "[data-spot]"), { from: spans.map.from, to: dive.from });
  stay(at("map", '[data-tile="bill"]'), { from: dive.to, to: spans.map.to }, "y");
  // back in its lane before the next paper comes up beside it
  const back = spans.map.to + (spans.code.from - spans.map.to) * 0.45;
  stay(at("code", "[data-spot]"), { from: back, to: spans.code.to }, "x");
  return keys;
}

/** The first screen's phone, while nobody is typing there: the journey's phone is that phone. */
const heroPhone = () => {
  const hero = document.querySelector<HTMLElement>(".hero");
  const phone = hero?.querySelector<HTMLElement>(".hero-phone");
  return hero && phone && !hero.hasAttribute("data-composing") ? { hero, phone } : null;
};

/**
 * The one phone. It takes over from the first screen's when the page is scrolled, and goes from scene to
 * scene with the scroll position, nothing else: it never moves by itself and never holds the page.
 *
 * Its layer stays in the window (position: sticky), so the page moves without waiting for a script and
 * the phone only changes its place in it.
 */
export function Traveller({
  root,
  onScroll,
  children,
}: Road & { onScroll: (y: number, spans: Spans) => void; children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const still = useStill();

  useLayoutEffect(() => {
    const journey = root.current;
    const node = phone.current;
    if (!journey || !node || !layer.current) return;
    let spans: Spans | null = null;
    let keys: Key[] = [];
    let handed: HTMLElement | null = null;
    /** How far the phone still is from its place, when it took over in the middle of a scroll. */
    let late = { x: 0, y: 0, s: 0, k: 0 };
    let catching: { stop: () => void } | null = null;
    let frame = 0;

    const measure = () => {
      if (layer.current)
        layer.current.style.top = `${-(journey.getBoundingClientRect().top + window.scrollY)}px`;
      spans = spansOf(journey);
      const here = heroPhone();
      const box = here?.phone.getBoundingClientRect();
      const hero = box ? { x: box.left, y: box.top + window.scrollY, s: box.width / BASE } : null;
      keys = spans ? keysOf(journey, spans, hero) : [];
    };
    const take = (y: number, to: Place) => {
      const here = heroPhone();
      if (!here || handed) return;
      handed = here.hero;
      const box = here.phone.getBoundingClientRect();
      here.hero.dataset.handed = "";
      if (y < 8 || box.bottom < 0) return;
      late = { x: box.left - to.x, y: box.top - to.y, s: box.width / BASE - to.s, k: 1 };
      catching = animate(1, 0, {
        duration: 0.5,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (k) => {
          late.k = k;
          draw();
        },
      });
    };
    const giveBack = () => {
      if (!handed) return;
      delete handed.dataset.handed;
      handed.style.removeProperty("--gone");
      handed = null;
    };
    const draw = () => {
      if (!spans) return;
      const y = window.scrollY;
      const to = placeAt(y, keys);
      // at the very top the first screen has its own phone; while someone types there, too
      const composing = heroPhone() === null && y < window.innerHeight;
      const away = y < 1 || composing;
      if (away) giveBack();
      else take(y, to);
      // the line under the prompt box is where the phone goes through
      handed?.style.setProperty("--gone", String(Math.min(1, y / 40)));
      const x = to.x + late.x * late.k;
      const top = to.y + late.y * late.k;
      node.style.transform = `translate3d(${x}px, ${top}px, 0) scale(${to.s + late.s * late.k})`;
      const clear = away ? 0 : clearAt(y, spans.map);
      node.style.opacity = String(clear);
      node.style.visibility = clear === 0 ? "hidden" : "visible";
      onScroll(y, spans);
    };
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const again = () => {
      measure();
      soon();
    };

    measure();
    draw();
    window.addEventListener("scroll", soon, { passive: true });
    const sizes = new ResizeObserver(again);
    sizes.observe(document.documentElement);
    for (const el of journey.querySelectorAll("[data-spot], [data-scene]")) sizes.observe(el);
    // typing in the first screen starts and ends the time its phone is its own
    const hero = document.querySelector(".hero");
    const typing = new MutationObserver(again);
    if (hero) typing.observe(hero, { attributeFilter: ["data-composing"] });
    return () => {
      cancelAnimationFrame(frame);
      catching?.stop();
      window.removeEventListener("scroll", soon);
      sizes.disconnect();
      typing.disconnect();
      giveBack();
    };
  }, [root, onScroll]);

  return (
    <div ref={layer} className="journey-layer" aria-hidden="true">
      <div className="journey-window">
        <div ref={phone} className="journey-phone" data-still={still || undefined} style={{ width: BASE }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** In a narrow window every scene has its own phone, and only what happens follows the scroll position. */
export function Watcher({ root, onScroll }: Road & { onScroll: (y: number, spans: Spans) => void }) {
  useLayoutEffect(() => {
    const journey = root.current;
    if (!journey) return;
    let spans = spansOf(journey);
    let frame = 0;
    const look = () => spans && onScroll(window.scrollY, spans);
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", soon, { passive: true });
    const sizes = new ResizeObserver(() => {
      spans = spansOf(journey);
      soon();
    });
    sizes.observe(document.documentElement);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      sizes.disconnect();
    };
  }, [root, onScroll]);
  return null;
}
