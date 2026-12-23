import { animate } from "motion/react";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import { prepareWater, type Water, waterLine } from "./water";

/**
 * Over the phone's screen: the sketch of a screen that is not written yet, or of one that is loading.
 * When the screen is finished the sketch clears: the first time like water, afterwards with a fade.
 */
export const Sketch = memo(function Sketch({
  screen,
  model,
  on,
  splash,
}: {
  screen: PreviewScreen | undefined;
  model: PreviewModel;
  on: boolean;
  /** Clear like water, once. */
  splash: boolean;
}) {
  const still = useStill();
  const canvas = useRef<HTMLCanvasElement>(null);
  const water = useRef<Water | null>(null);
  const colour = useRef(model.accent);
  const clip = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const splashed = useRef(false);
  const was = useRef(on);
  // the picture stays the same while it clears
  const [drawn, setDrawn] = useState(screen);
  if (on && screen && drawn !== screen) setDrawn(screen);

  useEffect(() => {
    if (still || !splash || !canvas.current) return;
    const stop = prepareWater(canvas.current, (made) => {
      made.tint(colour.current);
      water.current = made;
    });
    return () => {
      stop();
      water.current = null;
    };
  }, [still, splash]);
  useEffect(() => {
    colour.current = model.accent;
    water.current?.tint(model.accent);
  }, [model.accent]);

  useLayoutEffect(() => {
    const box = clip.current;
    const picture = inner.current;
    if (!box || !picture) return;
    const place = (up: number) => {
      box.style.transform = up === 0 ? "none" : `translateY(${-100 * up}%)`;
      picture.style.transform = up === 0 ? "none" : `translateY(${100 * up}%)`;
    };
    const before = was.current;
    was.current = on;
    if (before === on) {
      box.style.opacity = on ? "1" : "0";
      return;
    }
    const w = water.current;
    if (!on && splash && w && !still && !splashed.current) {
      splashed.current = true;
      const from = performance.now();
      const move = animate(0, 1, {
        duration: 0.95,
        ease: [0.42, 0.04, 0.4, 0.98],
        onUpdate: (k) => {
          w.draw(k, (performance.now() - from) / 1000);
          place(waterLine(k));
        },
        onComplete: () => {
          box.style.opacity = "0";
          place(0);
        },
      });
      return () => {
        move.stop();
        w.draw(0, 0);
        place(0);
      };
    }
    const fade = animate(box, { opacity: on ? 1 : 0 }, { duration: still ? 0.1 : on ? 0.2 : 0.34 });
    return () => fade.stop();
  }, [on, splash, still]);

  return (
    <div className="absolute inset-0">
      <div ref={clip} className="absolute inset-0 overflow-hidden opacity-0">
        <div ref={inner} className="app-screen absolute inset-0" style={{ background: "var(--app-paper)" }}>
          {drawn && (
            <ScreenTile
              screen={drawn}
              model={model}
              className="absolute inset-x-0 top-0 origin-top scale-y-[1.034]"
            />
          )}
          <span className={cn("sketch-light", on && !still && "is-on")} />
        </div>
      </div>
      <canvas ref={canvas} width={320} height={714} className="absolute inset-0 h-full w-full" />
      {/* the phone's own camera stays in front of both */}
      <span className="absolute top-[1.24%] left-1/2 h-[3.63%] w-[28.75%] -translate-x-1/2 rounded-full bg-black" />
    </div>
  );
});
