import { Link, replace } from "react-router";
import { CARDS, cardOf } from "~/demo/recordings";
import type { Until } from "~/session/director";
import { projectAt } from "~/session/examples";
import { projectsLoaded, startProject, useProjects } from "~/session/projects";

const PLACES: readonly Until[] = ["questions", "brief", "research", "plan", "build", "end"];

/**
 * /dev/states: every example at every step, for looking at and for pictures.
 * `?example=table-ordering&at=plan&after=4000` opens a project that got there 4 seconds ago and goes on
 * from there; `&step=brief` opens another step of it. `&at=size` is a project that has just begun, with
 * the example's idea or with `&idea=` one of your own.
 */
export async function clientLoader({ request }: { request: Request }) {
  const q = new URL(request.url).searchParams;
  const card = cardOf(q.get("example"));
  const at = PLACES.find((p) => p === q.get("at"));
  if (!card || (!at && q.get("at") !== "size")) return null;
  await projectsLoaded();
  if (!at) throw replace(`/app/p/${startProject(q.get("idea") ?? card.idea, card.slug)}`);
  const project = await projectAt(card.slug, at, Number(q.get("after") ?? 0) / 60_000);
  const id = `dev-${card.slug}-${at}`;
  useProjects.getState().add({ ...project, id });
  throw replace(`/app/p/${id}/${q.get("step") ?? ""}`);
}

export default function States() {
  return (
    <main className="paper min-h-dvh p-8">
      <h1 className="t-page">Every example at every step</h1>
      <ul className="mt-6 space-y-4">
        {CARDS.map((c) => (
          <li key={c.slug}>
            <p className="t-label">{c.title}</p>
            <p className="t-body flex gap-4">
              {["size", ...PLACES].map((p) => (
                <Link key={p} to={`?example=${c.slug}&at=${p}`} className="underline">
                  {p}
                </Link>
              ))}
              <Link to={`/examples/${c.slug}`} className="underline">
                finished example
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
