import { replace } from "react-router";
import { cardOf } from "~/demo/recordings";
import { projectsLoaded, startProject } from "~/session/projects";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/new-project";

/**
 * /app/p/new makes a project from the idea typed on the homepage (kept through sign-in), or from an
 * example (`?example=clinic-appointments`), and goes to its address. With nothing typed: the homepage.
 */
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  if (!useUi.persist.hasHydrated()) await useUi.persist.rehydrate();
  await projectsLoaded();
  const card = cardOf(new URL(request.url).searchParams.get("example"));
  const { draftIdea, setDraftIdea } = useUi.getState();
  const idea = card?.idea ?? draftIdea.trim();
  if (!idea) throw replace("/");
  const id = startProject(idea, card?.slug);
  if (!card) setDraftIdea("");
  throw replace(`/app/p/${id}/questions`);
}

export function HydrateFallback() {
  return null;
}

export default function NewProject() {
  return null;
}
