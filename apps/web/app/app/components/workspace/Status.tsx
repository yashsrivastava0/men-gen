import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { ui } from "./bits";

/** Shown for a moment while /app/p/new makes the project. */
export function StartingProject() {
  return (
    <div className="flex h-dvh flex-col">
      <AppTopBar />
      <main className="grid flex-1 place-items-center p-6">
        <p
          className="glass glass-thin rounded-full px-4 py-2 text-[15px] font-[600] text-pretty"
          role="status"
        >
          Starting your project…
        </p>
      </main>
    </div>
  );
}

/** A project id this browser does not know. */
export function ProjectNotFound() {
  return (
    <div className="flex h-dvh flex-col">
      <AppTopBar />
      <main className="grid flex-1 place-items-center p-6">
        <div className="glass glass-strong w-full max-w-md rounded-[22px] p-8 text-center">
          <h1 className="text-[28px] font-[700] tracking-[-0.025em] text-balance">
            We couldn't find that project
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-soft)] text-pretty">
            In this demo, projects live in this browser only. It may have been deleted, or made in another
            browser.
          </p>
          <Link to="/app" className={`${ui.coral} mt-6 pr-2`}>
            Go to your projects
            <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
              <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
            </span>
          </Link>
        </div>
      </main>
    </div>
  );
}
