// V3's exact font: its inter.woff2 is this package's Latin weight-axis file, byte for byte
import "@fontsource-variable/inter/wght.css";
import "./app.css";

import { MotionConfig } from "motion/react";
import { type ReactNode, useEffect, ViewTransition } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { PhaseSync } from "~/components/scene/PhaseSync";
import { SceneCanvas } from "~/components/scene/SceneCanvas";
import { buttonClass } from "~/components/ui/buttonClass";
import { followTabs } from "~/lib/keep";
import { PROJECTS_KEY, projectsLoaded, upToDate, useProjects } from "~/session/projects";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/root";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
];

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-phase="day" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#7db8ef" />
        {/* Sets <html data-phase> from the clock before the first paint (no flash of the wrong sky). */}
        <script src="/phase.js" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** Pages of one kind replace each other in place; another kind comes in with a page move (app.css). */
function kindOfPage(pathname: string): string {
  const [first = "home", second] = pathname.split("/").filter(Boolean);
  if (first !== "app") return first;
  return second === "p" ? "studio" : (second ?? "projects");
}

export default function App() {
  const kind = kindOfPage(useLocation().pathname);
  // Load what is saved in this browser only after hydration (see skipHydration in state/ui.ts).
  useEffect(() => {
    void useUi.persist.rehydrate();
    void projectsLoaded();
    const stop = followTabs({
      "mobigen-ui": () => useUi.persist.rehydrate(),
      [PROJECTS_KEY]: () => useProjects.persist.rehydrate(),
    });
    // a project's page reads the projects before this runs; another tab may have saved in between
    upToDate();
    return stop;
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <PhaseSync />
      <SceneCanvas />
      <ViewTransition key={kind} default="none" enter="page" exit="page">
        <div data-page={kind}>
          <Outlet />
        </div>
      </ViewTransition>
    </MotionConfig>
  );
}

/** While the first page's code loads: the tab has a name already. */
export function HydrateFallback() {
  return <title>Mobigen</title>;
}

/**
 * The last resort: the frame around the pages (routes/frame.tsx) shows every other trouble. Something in
 * the site itself is broken here, so this uses nothing of it but its paper.
 */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <title>Something went wrong · Mobigen</title>
      <section className="paper sheet w-full max-w-[520px] px-6 py-7 sm:px-9 sm:py-8">
        <h1 className="t-page">Something went wrong</h1>
        <p className="t-body mt-2.5 text-ink-soft">
          It is on our side, not on yours. Your projects are saved in this browser.
        </p>
        {import.meta.env.DEV && error instanceof Error && (
          <p className="t-small mt-2 text-ink-faint">{error.message}</p>
        )}
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button type="button" className={buttonClass("go")} onClick={() => window.location.reload()}>
            Load the page again
          </button>
          <a href="/" className={buttonClass("paper")}>
            Back to the homepage
          </a>
        </div>
      </section>
    </main>
  );
}
