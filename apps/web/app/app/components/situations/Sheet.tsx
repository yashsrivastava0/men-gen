import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { TopNav } from "~/components/nav/TopNav";
import { useProjects } from "~/session/projects";
import { byLastMove, nameOf, standing } from "~/session/standing";
import { STEP_LABEL } from "~/session/wording";

/**
 * A whole page that is not what the person wanted: what happened, what is safe, what to do next, and
 * below it real things to go on with. One sheet of paper over the meadow, for all of them.
 */
export function SituationPage({
  name,
  title,
  children,
  actions,
  more,
  site,
}: {
  /** For the tab and the top bar. */
  name: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  /** What they may have been looking for. */
  more?: ReactNode;
  /** A page of the public site: it has the site's menu. */
  site?: boolean;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <title>{`${name} · Mobigen`}</title>
      {site ? <TopNav /> : <AppTopBar title={name} />}
      <main
        className={`grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-4 sm:p-6 ${site ? "pt-[96px]" : ""}`}
      >
        <section className="paper sheet w-full max-w-[520px] px-6 py-7 sm:px-9 sm:py-8">
          <h1 className="t-page text-balance">{title}</h1>
          <div className="t-body mt-2.5 space-y-2 text-pretty text-ink-soft">{children}</div>
          <div className="mt-6 flex flex-wrap gap-2.5">{actions}</div>
          {more}
        </section>
      </main>
    </div>
  );
}

/** Things to go on with, one line each. */
export function Ways({
  title,
  items,
}: {
  title: string;
  items: { to: string; name: string; text: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="mt-7 border-t border-line pt-5">
      <h2 className="t-small text-ink-faint">{title}</h2>
      <ul className="-mx-3 mt-1.5">
        {items.map((w) => (
          <li key={w.to}>
            <Link
              to={w.to}
              className="flex min-h-14 items-center gap-3 rounded-[14px] px-3 py-2 hover:bg-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="t-label block truncate">{w.name}</span>
                <span className="t-small block truncate text-ink-soft">{w.text}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The projects this browser does have, the last ones first. */
export function YourProjects() {
  const projects = useProjects((s) => s.projects);
  const now = Date.now();
  const items = Object.values(projects)
    .sort(byLastMove(now))
    .slice(0, 3)
    .map((p) => {
      const { step, line } = standing(p, now);
      return { to: `/app/p/${p.id}/${step}`, name: nameOf(p), text: `${STEP_LABEL[step]}: ${line}` };
    });
  return <Ways title="The projects in this browser" items={items} />;
}
