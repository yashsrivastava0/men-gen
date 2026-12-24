import { createServer, type IncomingMessage, request, type ServerResponse } from "node:http";
import { answerAgents, isForAgents } from "../../scripts/agents-proxy";
import { Compass } from "./compass";
import { closed, HOST, listening } from "./played";
import { Research, Spec } from "./runs";

/**
 * The built site with agents behind it, for the browser tests: the pages come from the server the other tests
 * use, the real proxy (scripts/agents-proxy.ts) answers /agents, and behind it three played agents repeat what
 * the real ones said in practice runs. Every test has its own, so it can slow them down, break them and count
 * what they were asked without disturbing another test.
 */
export interface StandIn {
  url: string;
  compass: Compass;
  research: Research;
  spec: Spec;
  stop: () => Promise<void>;
}

/** `site`: where the built pages are served as plain files. `research`: Research runs on this computer. */
export async function standIn(site: string, { research: here = true } = {}): Promise<StandIn> {
  const compass = new Compass();
  const research = new Research();
  const spec = new Spec();
  const agents = [compass, research, spec];
  await Promise.all(agents.map((a) => a.start()));
  if (!here) research.goAway();
  const ports = { compass: compass.port, research: research.port, spec: spec.port };
  const front = createServer((req, res) => {
    if (isForAgents(req.url)) void answerAgents(req, res, ports);
    else page(site, req, res);
  });
  const port = await listening(front);
  return {
    url: `http://${HOST}:${port}`,
    compass,
    research,
    spec,
    stop: async () => {
      await closed(front);
      await Promise.all(agents.map((a) => a.stop()));
    },
  };
}

/** A page of the built site. With the header that tells it that there is somebody to ask, as the dev server does. */
function page(site: string, req: IncomingMessage, res: ServerResponse): void {
  const from = request(new URL(req.url ?? "/", site), { method: "GET" }, (found) => {
    const { "content-type": type = "", "cache-control": cache } = found.headers;
    res.writeHead(found.statusCode ?? 502, {
      "Content-Type": type,
      ...(cache ? { "Cache-Control": cache } : {}),
      ...(type.includes("text/html") ? { "Server-Timing": "agents" } : {}),
    });
    found.pipe(res);
  });
  from.on("error", () => res.destroy());
  from.end();
}
