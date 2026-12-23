import { useEffect, useRef } from "react";
import { replace } from "react-router";
import { ProjectDeleted, ProjectGone, ProjectNotFound } from "~/components/studio/NotFound";
import { Studio } from "~/components/studio/Studio";
import { openProject } from "~/session/open";
import { useProjects } from "~/session/projects";
import { SessionProvider, useStudio } from "~/session/session";
import { stepFor } from "~/session/steps";
import type { Step } from "~/session/types";
import type { Route } from "./+types/project";

/** /app/p/:projectId/:step. Without a step, or with one that is not reached yet: where the project is. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const session = await openProject(params.projectId);
  if (!session) return { session: null, step: null };
  const url = new URL(request.url);
  const step = stepFor(session.state, params.step ?? url.searchParams.get("stage"));
  url.searchParams.delete("stage");
  if (step !== params.step) throw replace(`/app/p/${params.projectId}/${step}${url.search}`);
  return { session, step };
}

export function HydrateFallback() {
  return null;
}

export default function Project({ loaderData, params }: Route.ComponentProps) {
  const { session, step } = loaderData;
  if (!session || !step) return <ProjectNotFound />;
  return (
    <SessionProvider session={session}>
      <OpenProject key={session.id} id={session.id} step={step} base={`/app/p/${params.projectId}`} />
    </SessionProvider>
  );
}

function OpenProject({ id, step, base }: { id: string; step: Step; base: string }) {
  const project = useProjects((s) => s.projects[id]);
  // as it was last, with everything typed: another tab can delete it while it is open here
  const last = useRef(project);
  useEffect(() => {
    if (project) last.current = project;
  }, [project]);
  const gone = useStudio((s) => s.idea === "" && s.failure?.code === "not_found");
  if (!project && last.current) return <ProjectDeleted project={last.current} />;
  if (project && gone) return <ProjectGone project={project} />;
  return <Studio step={step} base={base} />;
}
