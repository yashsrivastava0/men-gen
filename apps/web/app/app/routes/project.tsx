import type { Route } from "./+types/project";

export const meta: Route.MetaFunction = () => [{ title: "Workspace · Mobigen" }];

export default function Project({ params }: Route.ComponentProps) {
  return <main className="p-10">Workspace {params.projectId}</main>;
}
