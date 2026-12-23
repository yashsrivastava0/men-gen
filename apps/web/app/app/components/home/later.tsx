import { type ComponentType, lazy, useLayoutEffect } from "react";

/** How far below the window a part may be when its script is fetched: one more window. */
const AHEAD = "0px 0px 100% 0px";
/** How long until a script that did not arrive is asked for again. */
const AGAIN = 4000;

/**
 * A part of the page below the first screen. Its words and pictures are in the page's HTML from the
 * start (app/entry.server.tsx waits for them); its script is fetched when the person comes near, and React
 * then takes over what is already there. `id` is the element the part draws; it carries `data-later`, so
 * that a press before that moment is kept (presses.ts).
 *
 * Two things keep the written part in place until then: give it only properties that stay the same, and
 * put it in a <Suspense> of its own.
 */
export function later<P extends object>(id: string, load: () => Promise<ComponentType<P>>) {
  return lazy(async () => {
    await near(id);
    const Part = await arrived(load);
    return {
      default: function Later(props: P) {
        // before anything on the part changes: a press means what its reader saw
        useLayoutEffect(() => window.mobigenPresses?.ready(id), []);
        return <Part {...props} />;
      },
    };
  });
}

/** Without a connection the part stays as it was written, and becomes usable when there is one again. */
async function arrived<T>(load: () => Promise<T>): Promise<T> {
  for (;;) {
    try {
      return await load();
    } catch (error) {
      if (import.meta.env.SSR) throw error;
      await new Promise<void>((again) => {
        window.setTimeout(again, AGAIN);
        window.addEventListener("online", () => again(), { once: true });
      });
    }
  }
}

function near(id: string): Promise<void> {
  // on another page's way here there is nothing written yet: the part is fetched at once
  const written = import.meta.env.SSR ? null : document.getElementById(id);
  if (!written) return Promise.resolve();
  return new Promise((done) => {
    const watch = new IntersectionObserver(
      ([seen]) => {
        if (!seen?.isIntersecting) return;
        watch.disconnect();
        done();
      },
      { rootMargin: AHEAD },
    );
    // someone who never scrolls needs none of it
    const start = () => watch.observe(written);
    if (window.scrollY > 0) start();
    else window.addEventListener("scroll", start, { once: true, passive: true });
    window.mobigenPresses?.onPress(id, done);
  });
}
