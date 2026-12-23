// V3's exact font: its inter.woff2 is this package's Latin weight-axis file, byte for byte
import "@fontsource-variable/inter/wght.css";
import "./app.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { type ReactNode, useEffect, useState, ViewTransition } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";
import { PhaseSync } from "~/components/scene/PhaseSync";
import { SceneCanvas } from "~/components/scene/SceneCanvas";
import { followOtherTabs, projectsLoaded } from "~/session/projects";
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
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }),
  );
  // Load what is saved in this browser only after hydration (see skipHydration in state/ui.ts).
  useEffect(() => {
    void useUi.persist.rehydrate();
    void projectsLoaded();
    return followOtherTabs();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <PhaseSync />
        <SceneCanvas />
        <ViewTransition key={kind} default="none" enter="page" exit="page">
          <div data-page={kind}>
            <Outlet />
          </div>
        </ViewTransition>
      </MotionConfig>
    </QueryClientProvider>
  );
}

/** While the first page's code loads: the tab has a name already. */
export function HydrateFallback() {
  return <title>Mobigen</title>;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let detail = "Please reload the page.";
  if (isRouteErrorResponse(error)) {
    title = error.status === 404 ? "Page not found" : `Error ${error.status}`;
    detail = error.statusText || detail;
  } else if (import.meta.env.DEV && error instanceof Error) {
    detail = error.message;
  }
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="glass glass-strong max-w-md rounded-[var(--radius-glass)] p-8 text-center">
        <h1 className="text-2xl font-[680] tracking-[-0.02em]">{title}</h1>
        <p className="mt-2 text-[var(--ink-soft)]">{detail}</p>
        <a href="/" className="btn-coral mt-6 inline-flex rounded-full px-5 py-2.5 font-[620]">
          Back to the meadow
        </a>
      </div>
    </main>
  );
}
