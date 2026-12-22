import { ArrowLeft, Signpost } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { TopNav } from "~/components/nav/TopNav";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/not-found";

export const meta: Route.MetaFunction = () => [{ title: "Not found · Mobigen" }];

/** Any address the site does not know: a small glass card over the meadow and two ways back. */
export default function NotFound() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  const { pathname } = useLocation();
  useEffect(() => setSceneMode("page"), [setSceneMode]);

  return (
    <>
      <TopNav />
      <main className="flex min-h-dvh items-center justify-center px-4 pt-[84px] pb-10">
        <section
          aria-labelledby="nf-title"
          className="glass glass-strong w-full max-w-[460px] rounded-[var(--radius-glass)] px-6 pt-8 pb-7 text-center sm:px-9 sm:pt-10"
        >
          <span className="glass glass-thin mx-auto grid h-14 w-14 place-items-center rounded-full">
            <Signpost className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p className="mx-auto mt-5 max-w-full truncate text-[13px] font-[560] text-[var(--ink-soft)]">
            Nothing lives at <span className="tabular font-[640] text-[var(--ink)]">{pathname}</span>
          </p>
          <h1
            id="nf-title"
            className="mt-2 text-[clamp(26px,4.2vw,32px)] leading-[1.12] font-[690] tracking-[-0.032em] text-balance"
          >
            This path leads off the meadow.
          </h1>
          <p className="mx-auto mt-3 max-w-[34ch] text-[15px] leading-[1.5] text-[var(--ink-soft)]">
            The page may have moved, or the address may have a typo.
          </p>
          <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to="/app"
              viewTransition
              className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 text-[15px] font-[600] text-[var(--ink)] transition-colors hover:bg-[var(--glass-strong)]"
            >
              My projects
            </Link>
            <Link
              to="/"
              viewTransition
              className="btn-coral inline-flex h-11 items-center justify-center gap-2 rounded-full pr-5 pl-4 text-[15px] font-[640]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
              Back to the homepage
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
