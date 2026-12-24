import { prerender } from "react-dom/static";
import { type EntryContext, ServerRouter } from "react-router";
import { LISTEN } from "~/components/home/presses";

/**
 * Writes the pages that are pre-rendered at build time ("/", "/sign-in" and the workspace's empty page).
 * React Router's own version sends a page in pieces that a script puts in place. These are files, so they
 * wait for everything, and all their words are where they belong without a script. That holds for the
 * lower parts of the homepage too, whose scripts come later (components/home/later.tsx).
 */
export default async function handleRequest(
  request: Request,
  status: number,
  headers: Headers,
  context: EntryContext,
): Promise<Response> {
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const { prelude } = await prerender(<ServerRouter context={context} url={request.url} />, {
    progressiveChunkSize: Number.POSITIVE_INFINITY,
    // a press on a part whose script is still on its way
    bootstrapScriptContent: new URL(request.url).pathname === "/" ? LISTEN : undefined,
  });
  headers.set("Content-Type", "text/html");
  return new Response(prelude, { status, headers });
}
