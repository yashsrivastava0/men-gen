import type { Route } from "./+types/not-found";

export const meta: Route.MetaFunction = () => [{ title: "Not found · Mobigen" }];

export default function NotFound() {
  return <main className="p-10">Not found</main>;
}
