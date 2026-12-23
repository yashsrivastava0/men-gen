import { replace } from "react-router";
import { ProjectNotFound } from "~/components/studio/NotFound";
import { Studio } from "~/components/studio/Studio";
import { openProject } from "~/session/open";
import { SessionProvider } from "~/session/session";
import { stepFor } from "~/session/steps";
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
      <Studio key={session.id} step={step} base={`/app/p/${params.projectId}`} />
    </SessionProvider>
  );
}
