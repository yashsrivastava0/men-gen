import type { Route } from "./+types/projects";

export const meta: Route.MetaFunction = () => [{ title: "Your projects · Mobigen" }];

export default function Projects() {
  return <main className="p-10">Projects</main>;
}
