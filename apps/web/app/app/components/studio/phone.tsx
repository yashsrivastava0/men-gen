import {
  animate,
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
} from "motion/react";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import { Phone, type TapAt } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import { SPRING } from "~/lib/motion";

/**
 * The one phone of a project. It is drawn once, above the stage, and never unmounts: a step says where it
 * wants the phone with a <PhoneSlot>, and the phone travels there like a camera move. A move can be
 * interrupted by the next one at any time. When no slot is on the page the phone goes away: into a tile
 * of the plan (`settleInto`), or by fading.
 */

/** The phone is drawn this wide and scaled to its place. */
const BASE = 360;
const RATIO = 19.4 / 9;

export interface PhoneView {
  model: PreviewModel;
  screenId?: string;
  /** Parts already decided; the others are drawn lighter. Undefined: all of them. */
  reveal?: number;
  /** The part that just changed; it lights up once for every new `touchKey`. */
  touched?: number;
  touchKey?: string | number;
  /** What a screen reader says for the picture. */
  label?: string;
  /** Real content instead of the drawn screen. */
  screen?: ReactNode;
  /** Real content in place of the screen's parts; the app's tabs stay. */
  instead?: ReactNode;
  /** Over the screen, for a moment (the water that turns a sketch into the real screen). */
  over?: ReactNode;
  /** What is on the back when the phone is turned around. */
  back?: ReactNode;
  turned?: boolean;
  /** Leans a little towards the pointer. */
  tilt?: boolean;
  /** The person can use it: what a tap on each part does. */
  tapAt?: TapAt;
}

interface Place {
  x: number;
  y: number;
  s: number;
}

interface Slot {
  id: string;
  el: HTMLElement;
  view: Partial<PhoneView>;
}

interface PhoneState {
  /** The last one mounted has the phone. */
  slots: Slot[];
  /** Where the phone comes from when it next appears, and where it goes when nobody wants it. */
  from: Place | null;
  into: (Place & { seconds: number }) | null;
}

/** An element, or anything that knows where it is on the page. */
type Seen = Pick<Element, "getBoundingClientRect">;

interface Stage {
  store: StoreApi<PhoneState>;
  box: RefObject<HTMLDivElement | null>;
}

const StageContext = createContext<Stage | null>(null);

const useStage = (): Stage => {
  const stage = useContext(StageContext);
  if (!stage) throw new Error("PhoneSlot: not inside a <PhoneStage>");
  return stage;
};

/** The area the phone moves in. `view` is what it shows when the slot does not say otherwise. */
export function PhoneStage({
  view,
  className,
  children,
}: {
  view: PhoneView;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [store] = useState(() => createStore<PhoneState>(() => ({ slots: [], from: null, into: null })));
  const stage = useMemo(() => ({ store, box }), [store]);
  return (
    <StageContext value={stage}>
      <div ref={box} className={cn("relative", className)}>
        {children}
        <PhoneLayer view={view} />
      </div>
    </StageContext>
  );
}

/**
 * The place where a step wants the phone. Give it a height (or a width); the shape follows. A height in
 * per cent needs a parent with a height of its own (a flex box, not a grid that centres). Do not move it
 * with a transform (those are ignored), and never put it inside something that scrolls: the phone is not
 * in the page's flow.
 */
export function PhoneSlot({
  className,
  style,
  ...view
}: Partial<PhoneView> & { className?: string; style?: CSSProperties }) {
  const id = useId();
  const { store } = useStage();
  const el = useRef<HTMLDivElement>(null);
  const latest = useRef(view);
  latest.current = view;

  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    store.setState((s) => ({ slots: [...s.slots, { id, el: node, view: latest.current }] }));
    return () => store.setState((s) => ({ slots: s.slots.filter((x) => x.id !== id) }));
  }, [id, store]);

  useLayoutEffect(() => {
    store.setState((s) => {
      const mine = s.slots.find((x) => x.id === id);
      if (!mine || sameView(mine.view, view)) return s;
      return { slots: s.slots.map((x) => (x.id === id ? { ...x, view } : x)) };
    });
  });

  return <div ref={el} aria-hidden="true" className={cn("aspect-[9/19.4]", className)} style={style} />;
}

function sameView(a: Partial<PhoneView>, b: Partial<PhoneView>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof PhoneView>;
  for (const key of keys) if (!Object.is(a[key], b[key])) return false;
  return true;
}

/** Moves that start or end somewhere else than a slot: a tile of the plan's map. */
export function usePhoneMoves() {
  const { store, box } = useStage();
  return useMemo(
    () => ({
      /** The next time the phone appears it rises from here. */
      riseFrom(el: Element | null) {
        store.setState({ from: el && box.current ? seenAt(el, box.current) : null });
      },
      /**
       * When its slot goes away the phone shrinks into here. `now`: it goes at once, also when the step that
       * had it is still fading out.
       */
      settleInto(el: Seen | null, { seconds = 0.5, now = false } = {}) {
        const into = el && box.current ? { ...seenAt(el, box.current), seconds } : null;
        store.setState(now ? { into, slots: [] } : { into });
      },
    }),
    [store, box],
  );
}

/** Where a slot lies in the stage, whatever is animating around it. */
function placeOf(el: HTMLElement, box: HTMLElement): Place {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== box) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y, s: el.offsetWidth / BASE };
}

/** Where something is seen now, zoomed and scrolled. */
function seenAt(el: Seen, box: HTMLElement): Place {
  const a = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, s: a.width / BASE };
}

const close = (a: Place | null, b: Place) =>
  a !== null && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.s - b.s) < 0.001;

function PhoneLayer({ view: base }: { view: PhoneView }) {
  const { store, box } = useStage();
  const slot = useStore(store, (s) => s.slots.at(-1) ?? null);
  const still = useStill();
  const outer = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const s = useMotionValue(1);
  const o = useMotionValue(0);
  const target = useRef<Place | null>(null);
  const there = useRef(false);
  const opened = useRef(false);

  // while it fades away it keeps showing what it showed last
  const lastView = useRef<PhoneView>(base);
  const view: PhoneView = slot ? { ...base, ...slot.view } : there.current ? lastView.current : base;
  useEffect(() => {
    if (slot) lastView.current = view;
  });

  const moves = useMemo(() => {
    const set = (to: Place) => {
      target.current = to;
      x.jump(to.x);
      y.jump(to.y);
      s.jump(to.s);
    };
    const glide = (to: Place, seconds?: number) => {
      target.current = to;
      const node = outer.current;
      if (node) node.style.willChange = "transform";
      const spring = seconds ? { ...SPRING.camera, visualDuration: seconds } : SPRING.camera;
      const all = [animate(x, to.x, spring), animate(y, to.y, spring), animate(s, to.s, spring)];
      // sharp text again once it rests: the browser redraws the layer at its final size
      void Promise.all(all).then(() => {
        if (node && close(target.current, to)) node.style.willChange = "auto";
      });
    };
    return { set, glide };
  }, [x, y, s]);

  // the slot changed: go there, appear there, or go away
  const el = slot?.el ?? null;
  useLayoutEffect(() => {
    const node = outer.current;
    const area = box.current;
    if (!node || !area) return;
    if (!el) {
      if (!there.current) {
        // never shown yet: its opacity has not changed, so the rule below has not hidden it either
        if (!opened.current) node.style.visibility = "hidden";
        return;
      }
      there.current = false;
      const { into } = store.getState();
      if (into && !still) {
        moves.glide(into, into.seconds);
        animate(o, 0, { duration: 0.18, delay: into.seconds * 0.84 });
      } else animate(o, 0, { duration: still ? 0.1 : 0.22 });
      store.setState({ into: null });
      return;
    }
    const to = placeOf(el, area);
    if (there.current) {
      if (still) moves.set(to);
      else moves.glide(to);
      return;
    }
    there.current = true;
    const { from } = store.getState();
    store.setState({ from: null, into: null });
    const first = !opened.current;
    opened.current = true;
    if (first && !from) {
      // The page has just opened. React takes its picture for the move from the homepage right after
      // this, before Motion's next frame: the place is written by hand once.
      moves.set(to);
      o.jump(1);
      node.style.transform = `translateX(${to.x}px) translateY(${to.y}px) scale(${to.s})`;
      node.style.opacity = "1";
      node.style.visibility = "visible";
      return;
    }
    if (from && !still) {
      moves.set(from);
      moves.glide(to, 0.8);
      animate(o, 1, { duration: 0.12 });
    } else {
      moves.set(still ? to : { x: to.x + 0.02 * BASE * to.s, y: to.y + 14, s: to.s * 0.96 });
      if (!still) moves.glide(to, 0.4);
      animate(o, 1, { duration: still ? 0.1 : 0.3 });
    }
  }, [el, box, store, moves, o, still]);

  // The page is laid out differently now: follow at once when the window changed, glide otherwise. The
  // slot also moves when something beside it comes, goes or grows, so its neighbours are watched too.
  useEffect(() => {
    const area = box.current;
    if (!el || !area) return;
    let window_ = `${window.innerWidth}x${window.innerHeight}`;
    const follow = () => {
      const to = placeOf(el, area);
      if (to.s === 0 || close(target.current, to)) return;
      const now = `${window.innerWidth}x${window.innerHeight}`;
      if (now !== window_ || still) moves.set(to);
      else moves.glide(to);
      window_ = now;
    };
    const sizes = new ResizeObserver(follow);
    const around: HTMLElement[] = [];
    for (let node = el.parentElement; node; node = node.parentElement) {
      around.push(node);
      if (node === area) break;
    }
    const watch = () => {
      for (const node of around) for (const child of node.children) sizes.observe(child);
    };
    const neighbours = new MutationObserver(watch);
    for (const node of around) neighbours.observe(node, { childList: true });
    sizes.observe(area);
    watch();
    return () => {
      sizes.disconnect();
      neighbours.disconnect();
    };
  }, [el, box, moves, still]);

  // gone means gone: nothing invisible in the way of a tap or of a screen reader
  useMotionValueEvent(o, "change", (v) => {
    if (outer.current) outer.current.style.visibility = v < 0.01 ? "hidden" : "visible";
  });

  const lean = useLean(box, x, y, s, Boolean(view.tilt) && Boolean(slot) && !still);
  const turn = useMotionValue(view.turned ? 180 : 0);
  useEffect(() => {
    const to = view.turned ? 180 : 0;
    const move = animate(
      turn,
      to,
      still ? { duration: 0 } : { type: "spring", visualDuration: 0.9, bounce: 0.14 },
    );
    return () => move.stop();
  }, [view.turned, turn, still]);
  const rotateY = useTransform([lean.ry, turn] as MotionValue<number>[], ([a = 0, b = 0]: number[]) => a + b);
  const glint = useTransform(lean.ry, (v) => v * 1.8);

  const { model, screenId, reveal, touched, touchKey, label, screen, instead, over, back, turned, tapAt } =
    view;
  return (
    <ViewTransition name="app-phone" share={slot || !opened.current ? "phone-glide" : "none"} default="none">
      <motion.div
        ref={outer}
        data-phone=""
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-20 [perspective:1500px]",
          tapAt && "[&_[data-face]]:pointer-events-auto",
        )}
        style={{ x, y, scale: s, opacity: o, originX: 0, originY: 0, width: BASE, height: BASE * RATIO }}
      >
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          style={{ rotateX: lean.rx, rotateY, "--glint": glint } as object}
        >
          <div
            data-face="front"
            className="absolute inset-0 [backface-visibility:hidden]"
            inert={Boolean(turned)}
          >
            <Phone
              model={model}
              screenId={screenId}
              reveal={reveal}
              placeholders
              touched={touched}
              touchKey={touchKey}
              label={label}
              tapAt={turned ? undefined : tapAt}
              instead={instead}
              className="w-full"
            >
              {screen}
            </Phone>
            {over && (
              <div className="pointer-events-none absolute top-[1.42%] z-40 left-[3.05%] h-[97.2%] w-[93.9%] overflow-hidden rounded-[13%/6%]">
                {over}
              </div>
            )}
          </div>
          {back && (
            <div
              data-face="back"
              className="absolute inset-0 [container-type:inline-size] [transform:rotateY(180deg)] [backface-visibility:hidden]"
              inert={!turned}
            >
              {back}
            </div>
          )}
        </motion.div>
      </motion.div>
    </ViewTransition>
  );
}

/** The phone leans towards the pointer, 4 degrees at most. Not for touch, and not when motion is off. */
function useLean(
  box: RefObject<HTMLDivElement | null>,
  x: MotionValue<number>,
  y: MotionValue<number>,
  s: MotionValue<number>,
  on: boolean,
) {
  const rx = useSpring(0, { stiffness: 110, damping: 19 });
  const ry = useSpring(0, { stiffness: 110, damping: 19 });
  useEffect(() => {
    const area = box.current;
    if (!area || !on) {
      rx.set(0);
      ry.set(0);
      return;
    }
    const lean = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = area.getBoundingClientRect();
      const cx = b.left + x.get() + (BASE * s.get()) / 2;
      const cy = b.top + y.get() + (BASE * RATIO * s.get()) / 2;
      const part = (d: number, size: number) => Math.max(-1, Math.min(1, d / (size * 0.6)));
      ry.set(part(e.clientX - cx, b.width) * 4);
      rx.set(part(e.clientY - cy, b.height) * -3);
    };
    const rest = () => {
      rx.set(0);
      ry.set(0);
    };
    area.addEventListener("pointermove", lean, { passive: true });
    area.addEventListener("pointerleave", rest);
    return () => {
      area.removeEventListener("pointermove", lean);
      area.removeEventListener("pointerleave", rest);
    };
  }, [box, on, x, y, s, rx, ry]);
  return { rx, ry };
}
