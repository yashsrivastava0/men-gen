import { useEffect, useRef } from "react";
import { redirect, useNavigate, useSearchParams } from "react-router";
import { ProjectNotFound, StartingProject } from "~/components/workspace/Status";
import { Workspace } from "~/components/workspace/Workspace";
import { HOME_SCENARIO, scenarioById } from "~/demo";
import { useProjects } from "~/demo/projects";
import { isConsistent, isStage, jumpPatch } from "~/demo/workspace";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/project";

export const meta: Route.MetaFunction = () => [{ title: "Workspace · Mobigen" }];

/**
 * Before the workspace shows: `?stage=interview|brief|research|plan|handoff` moves the project
 * to that stage (earlier answers filled with the recommended options, earlier gates approved),
 * then the parameter is dropped so a reload does not repeat it. A project whose answers and
 * approvals do not fit its stage (a seeded example) is repaired the same way.
 */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  if (params.projectId === "new") return null;
  const url = new URL(request.url);
  const wanted = url.searchParams.get("stage");
  const store = useProjects.getState();
  const project = store.projects[params.projectId];
  if (!project) return null;
  const scenario = scenarioById(project.scenarioId) ?? HOME_SCENARIO;
  if (isStage(wanted)) {
    store.update(project.id, await jumpPatch(scenario, project, wanted));
    url.searchParams.delete("stage");
    const rest = url.searchParams.toString();
    throw redirect(`${url.pathname}${rest ? `?${rest}` : ""}`);
  }
  if (!isConsistent(scenario, project))
    store.update(project.id, await jumpPatch(scenario, project, project.stage));
  return null;
}

export function HydrateFallback() {
  return null;
}

export default function Project({ params }: Route.ComponentProps) {
  if (params.projectId === "new") return <NewProject />;
  return <ExistingProject id={params.projectId} />;
}

/**
 * /app/p/new: makes a project from the idea typed on the homepage (kept through sign-in), or
 * from `?scenario=<id>` for demos, or from the homepage example, then replaces the address with
 * the project's own. Waits for the saved UI state, which loads after hydration.
 */
function NewProject() {
  const ready = useUiReady();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const scenario = scenarioById(search.get("scenario"));
    const draft = useUi.getState().draftIdea.trim();
    const idea = scenario ? scenario.idea : draft || HOME_SCENARIO.idea;
    const id = useProjects.getState().create(idea, scenario?.id);
    if (!scenario && draft) useUi.getState().setDraftIdea("");
    const rest = new URLSearchParams(search);
    rest.delete("scenario");
    const query = rest.toString();
    navigate(`/app/p/${id}${query ? `?${query}` : ""}`, { replace: true });
  }, [ready, navigate, search]);

  return <StartingProject />;
}

function ExistingProject({ id }: { id: string }) {
  const project = useProjects((s) => s.projects[id]);
  if (!project) return <ProjectNotFound />;
  const scenario = scenarioById(project.scenarioId) ?? HOME_SCENARIO;
  return <Workspace key={project.id} project={project} scenario={scenario} />;
}
