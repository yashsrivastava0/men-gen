import { type ReactNode, useEffect, useRef } from "react";
import { replace } from "react-router";
import { loadStudio } from "~/components/studio/load";
import { ProjectDeleted, ProjectGone, ProjectNotFound } from "~/components/studio/NotFound";
import { openProject } from "~/session/open";
import { useProjects } from "~/session/projects";
import { SessionProvider, useStudio } from "~/session/session";
import { stepFor } from "~/session/steps";
import { isGone } from "~/session/trouble";
import type { Route } from "./+types/project";

/** /app/p/:projectId/:step. Without a step, or with one that is not reached yet: where the project is. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const [session, Studio] = await Promise.all([openProject(params.projectId), loadStudio()]);
  if (!session) return { session: null, step: null, Studio };
  const url = new URL(request.url);
  const step = stepFor(session.state, params.step ?? url.searchParams.get("stage"));
  url.searchParams.delete("stage");
  if (step !== params.step) throw replace(`/app/p/${params.projectId}/${step}${url.search}`);
  return { session, step, Studio };
}

export function HydrateFallback() {
  return null;
}

export default function Project({ loaderData, params }: Route.ComponentProps) {
  const { session, step, Studio } = loaderData;
  if (!session || !step) return <ProjectNotFound />;
  return (
    <SessionProvider session={session}>
      <OpenProject key={session.id} id={session.id}>
        <Studio step={step} base={`/app/p/${params.projectId}`} />
      </OpenProject>
    </SessionProvider>
  );
}

function OpenProject({ id, children }: { id: string; children: ReactNode }) {
  const project = useProjects((s) => s.projects[id]);
  // as it was last, with everything typed: another tab can delete it while it is open here
  const last = useRef(project);
  useEffect(() => {
    if (project) last.current = project;
  }, [project]);
  const gone = useStudio(isGone);
  if (!project && last.current) return <ProjectDeleted project={last.current} />;
  if (project && gone) return <ProjectGone project={project} />;
  return children;
}
