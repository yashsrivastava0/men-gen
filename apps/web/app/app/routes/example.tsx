import { data, replace } from "react-router";
import { ExampleFrame } from "~/components/examples/ExampleFrame";
import { Studio } from "~/components/studio/Studio";
import { openExample } from "~/session/open";
import { SessionProvider } from "~/session/session";
import { stepFor } from "~/session/steps";
import type { Route } from "./+types/example";

/** /examples/:slug/:step: a finished example to look through, without signing in. It opens at the start. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const session = await openExample(params.slug);
  if (!session) throw data(null, { status: 404, statusText: "There is no example by that name." });
  const step = stepFor(session.state, params.step ?? "questions");
  if (step !== params.step) throw replace(`/examples/${params.slug}/${step}${new URL(request.url).search}`);
  return { session, step };
}

export function HydrateFallback() {
  return null;
}

export default function Example({ loaderData, params }: Route.ComponentProps) {
  const { session, step } = loaderData;
  return (
    <SessionProvider session={session}>
      <ExampleFrame slug={params.slug} step={step} state={session.state}>
        <Studio key={session.id} step={step} base={`/examples/${params.slug}`} />
      </ExampleFrame>
    </SessionProvider>
  );
}
