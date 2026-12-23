import { animate } from "motion/react";
import type { Box, Size } from "./layout";
import { between, keepIn, stretch, type View, zoomAt, zoomOnto } from "./view";

/** What the camera looks at, and through which window. */
export interface Scene {
  map: Size;
  /** The free part of the window: not under the controls or a panel. */
  room: Box;
  /** The smallest and the largest zoom. */
  least: number;
  most: number;
}

interface Watcher {
  /** Draws the map in this view. At most once per frame. */
  paint: (view: View) => void;
  /** The first frame of a move, and the first quiet moment after one: that view is drawn as well. */
  start: () => void;
  rest: (view: View) => void;
}

interface Hand {
  view: View;
  x: number;
  y: number;
  /** The distance between two fingers, or 0 for one. */
  apart: number;
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** How long a throw runs on, in seconds, and the spring that slows down from the first moment on. */
const THROW = 0.3;
const THROW_SPRING = { type: "spring", visualDuration: THROW * 2.618, bounce: 0 } as const;

/**
 * The camera over the map. It follows the hand (drag, wheel, two fingers, keys), glides where it is sent,
 * and tells its watcher what to draw. React does not know it moves: nothing is rendered while it does.
 */
export class Camera {
  view: View = { x: 0, y: 0, z: 1 };
  /** Reduced motion: it is there at once, without the way. */
  still = false;
  /** The last press was a drag: the click that follows it means nothing. */
  dragged = false;

  private scene: Scene = { map: { w: 1, h: 1 }, room: { x: 0, y: 0, w: 1, h: 1 }, least: 1, most: 1 };
  private goal: View | null = null;
  private flight: { to: View; stop: () => void } | null = null;
  private frame = 0;
  private quiet: ReturnType<typeof setTimeout> | undefined;
  private moving = false;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private hand: Hand | null = null;
  private trace: { x: number; y: number; t: number }[] = [];

  constructor(private readonly watcher: Watcher) {}

  look(scene: Scene): void {
    this.scene = scene;
  }

  /** Where it is, or where it will be when it has arrived. */
  get heading(): View {
    return this.flight?.to ?? this.goal ?? this.view;
  }

  /** There at once: the first view, or a new window. */
  jump(view: View): void {
    this.halt();
    this.view = view;
    this.settle();
  }

  /**
   * Glides there. `straight` moves every point of the map in a straight line with the phone's own spring,
   * so a screen and the phone that grows out of it stay together.
   */
  glide(to: View, { seconds = 0.62, bounce = 0, straight = false, speed = 0 } = {}): Promise<void> {
    this.halt();
    if (this.still) {
      this.jump(to);
      return Promise.resolve();
    }
    const from = this.view;
    return new Promise((done) => {
      const run = animate(0, 1, {
        ...(speed > 0 ? THROW_SPRING : { type: "spring", visualDuration: seconds, bounce }),
        velocity: speed,
        restDelta: 0.0004,
        // drawn at once: the phone moves in the same frame
        onUpdate: (k) => this.draw(between(from, to, k, !straight)),
        onComplete: () => {
          this.flight = null;
          this.view = to;
          this.settle();
          done();
        },
      });
      this.flight = {
        to,
        stop: () => {
          run.stop();
          done();
        },
      };
    });
  }

  /** Draws another view for as long as `read` needs to look at it. Nobody sees it. */
  peek(view: View, read: () => void): void {
    this.watcher.paint(view);
    read();
    this.watcher.paint(this.view);
  }

  /** Larger or smaller by a factor, around a point of the window or its middle. */
  zoom(factor: number, at = this.middle()): void {
    const from = this.goal ?? this.view;
    const z = clamp(from.z * factor, this.scene.least, this.scene.most);
    this.follow(this.kept(zoomAt(from, z, at.x, at.y)));
  }

  /** Larger by a factor, and closer to the nearest of these boxes. */
  nearer(factor: number, boxes: readonly Box[]): void {
    const from = this.goal ?? this.view;
    const { least, most, room } = this.scene;
    this.follow(this.kept(zoomOnto(from, clamp(from.z * factor, least, most), boxes, room)));
  }

  /** Moves the window over the map; the keys use it. */
  pan(dx: number, dy: number): void {
    const from = this.goal ?? this.view;
    this.follow(this.kept({ ...from, x: from.x - dx, y: from.y - dy }));
  }

  /** Listens to everything the hand can do on this element, until the returned function is called. */
  attach(el: HTMLElement): () => void {
    const off = new AbortController();
    const { signal } = off;
    const at = (e: { clientX: number; clientY: number }) => {
      const b = el.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    el.addEventListener("wheel", (e) => this.onWheel(e, at(e)), { signal, passive: false });
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if ((e.target as Element).closest("[data-map-control]")) return;
        if (this.fingers.size === 0) this.dragged = false;
        this.fingers.set(e.pointerId, at(e));
        this.halt();
        this.grip();
      },
      { signal },
    );
    el.addEventListener("pointermove", (e) => this.fingers.has(e.pointerId) && this.onMove(e, at(e), el), {
      signal,
    });
    const up = (e: PointerEvent) => {
      if (this.fingers.delete(e.pointerId)) this.onRelease(e.timeStamp);
    };
    for (const type of ["pointerup", "pointercancel"] as const) el.addEventListener(type, up, { signal });
    // the browser's own dragging of links and pictures would take the pointer away
    el.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
    // a move under way ends by itself, also when nobody looks any more
    return () => off.abort();
  }

  // ---- the hand -------------------------------------------------------------------------------------------

  /** Takes hold of the map where the fingers are now. */
  private grip(): void {
    const [a, b] = [...this.fingers.values()];
    if (!a) this.hand = null;
    else if (!b) this.hand = { view: this.view, x: a.x, y: a.y, apart: 0 };
    else
      this.hand = {
        view: this.view,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        apart: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      };
    this.trace = [];
  }

  private onMove(e: PointerEvent, at: { x: number; y: number }, el: HTMLElement): void {
    const { hand } = this;
    if (!hand) return;
    this.fingers.set(e.pointerId, at);
    const [a, b] = [...this.fingers.values()];
    if (!a) return;
    const x = b ? (a.x + b.x) / 2 : a.x;
    const y = b ? (a.y + b.y) / 2 : a.y;
    if (!this.dragged) {
      // a press is a click until it has clearly moved
      if (!b && Math.hypot(x - hand.x, y - hand.y) < (e.pointerType === "mouse" ? 4 : 9)) return;
      this.dragged = true;
    }
    if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
    let view = hand.view;
    if (b) {
      const { least, most } = this.scene;
      const wanted = hand.view.z * (Math.hypot(a.x - b.x, a.y - b.y) / hand.apart);
      // it gives a little past the smallest and the largest, and comes back when it is let go
      view = zoomAt(view, clamp(wanted, least * 0.8, most * 1.15), hand.x, hand.y);
    }
    view = { ...view, x: view.x + x - hand.x, y: view.y + y - hand.y };
    this.set(stretch(view, this.kept(view)));
    this.trace.push({ x, y, t: e.timeStamp });
    if (this.trace.length > 8) this.trace.shift();
  }

  private onRelease(now: number): void {
    if (this.fingers.size > 0) {
      this.grip();
      return;
    }
    this.hand = null;
    if (!this.dragged) return;
    const last = this.trace.at(-1);
    const first = this.trace.find((p) => last && last.t - p.t < 90);
    const seconds = last && first ? (last.t - first.t) / 1000 : 0;
    const thrown = last && first && seconds > 0.01 && now - last.t < 60;
    const v = thrown ? { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds } : { x: 0, y: 0 };
    const z = clamp(this.view.z, this.scene.least, this.scene.most);
    const middle = this.middle();
    const calm = z === this.view.z ? this.view : zoomAt(this.view, z, middle.x, middle.y);
    const to = this.kept({ z, x: calm.x + v.x * THROW, y: calm.y + v.y * THROW });
    const way = { x: to.x - this.view.x, y: to.y - this.view.y };
    const far = Math.hypot(way.x, way.y);
    if (far < 1 && z === this.view.z) {
      this.settle();
      return;
    }
    // the throw goes on with the speed of the hand
    const speed = far < 1 ? 0 : Math.max(0, (v.x * way.x + v.y * way.y) / (far * far));
    void this.glide(to, { seconds: 0.4, speed: Math.min(speed, 14) });
  }

  private onWheel(e: WheelEvent, at: { x: number; y: number }): void {
    if ((e.target as Element).closest("[data-map-control]")) return;
    e.preventDefault();
    this.flight?.stop();
    this.flight = null;
    // lines or pages (some mice) are made pixels
    const unit = e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? 24 : 400;
    const [dx, dy] = [e.deltaX * unit, e.deltaY * unit];
    const from = this.goal ?? this.view;
    const sideways = e.shiftKey && dx === 0;
    const { least, most } = this.scene;
    const to =
      e.ctrlKey || e.metaKey
        ? zoomAt(from, clamp(from.z * Math.exp(-clamp(dy, -45, 45) * 0.0085), least, most), at.x, at.y)
        : { z: from.z, x: from.x - (sideways ? dy : dx), y: from.y - (sideways ? 0 : dy) };
    // a notch of a wheel is a jump and needs smoothing; a touchpad sends many small steps by itself
    if (Math.abs(dy) >= 60 && dx === 0) this.follow(this.kept(to));
    else this.put(this.kept(to));
  }

  // ---- moving ---------------------------------------------------------------------------------------------

  private kept(view: View): View {
    return keepIn(view, this.scene.map, this.scene.room);
  }

  private middle(): { x: number; y: number } {
    const { room } = this.scene;
    return { x: room.x + room.w / 2, y: room.y + room.h / 2 };
  }

  /** Stops whatever it is doing, where it is. */
  private halt(): void {
    this.flight?.stop();
    this.flight = null;
    this.goal = null;
  }

  /** One step of the hand: drawn with the next frame. */
  private put(view: View): void {
    this.goal = null;
    this.set(view);
    this.soon();
  }

  /** The hand can move several times in a frame; the map is drawn once. */
  private set(view: View): void {
    this.begin(view);
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.watcher.paint(this.view);
    });
  }

  private draw(view: View): void {
    this.begin(view);
    this.watcher.paint(view);
  }

  private begin(view: View): void {
    this.view = view;
    clearTimeout(this.quiet);
    if (this.moving) return;
    this.moving = true;
    this.watcher.start();
  }

  /** Runs after `goal`, faster the further away it is. The next notch only moves the goal. */
  private follow(to: View): void {
    if (this.still) {
      this.jump(to);
      return;
    }
    const running = this.goal !== null;
    this.flight?.stop();
    this.flight = null;
    this.goal = to;
    if (running) return;
    let before = performance.now();
    const step = (now: number) => {
      const { goal } = this;
      if (!goal) return;
      const k = 1 - Math.exp(-Math.min(50, now - before) / 65);
      before = now;
      const next = between(this.view, goal, k, false);
      const near =
        Math.hypot(goal.x - next.x, goal.y - next.y) < 0.4 && Math.abs(goal.z / next.z - 1) < 0.0008;
      this.draw(near ? goal : next);
      if (near) {
        this.goal = null;
        this.settle();
      } else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Quiet for a moment: the move is over. */
  private soon(): void {
    clearTimeout(this.quiet);
    this.quiet = setTimeout(() => this.settle(), 200);
  }

  private settle(): void {
    clearTimeout(this.quiet);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    // whole pixels of the display: text and lines are sharp, and the next move needs no new drawing
    const fine = window.devicePixelRatio || 1;
    const whole = (n: number) => Math.round(n * fine) / fine;
    this.view = { z: this.view.z, x: whole(this.view.x), y: whole(this.view.y) };
    this.moving = false;
    this.watcher.rest(this.view);
  }
}
