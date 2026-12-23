import { type ComponentType, lazy } from "react";

/** How far below the window a part may be when its script is fetched: one more window. */
const AHEAD = "0px 0px 100% 0px";

/**
 * A part of the page below the first screen. Its words and pictures are in the page's HTML from the
 * start (app/entry.server.tsx waits for them); its script is fetched when the person comes near, and React
 * then takes over what is already there. `id` is the element the part draws.
 *
 * Two things keep the written part in place until then: give it only properties that stay the same, and
 * put it in a <Suspense> of its own.
 */
export function later<P>(id: string, load: () => Promise<ComponentType<P>>) {
  return lazy(async () => {
    await near(id);
    return { default: await load() };
  });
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
    watch.observe(written);
  });
}
