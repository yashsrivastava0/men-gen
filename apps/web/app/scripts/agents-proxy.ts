// The way from the website to our agents, for the dev server only (docs/api/website-connection.md says
// what a real server has to do in its place). The browser asks /agents/...; this file decides what may
// pass, signs in at the agent, and hands the answer back. Whatever is not on the list is a 404.
import { type IncomingMessage, request, type ServerResponse } from "node:http";
import type { Plugin } from "vite";

const PREFIX = "/agents";
const HOST = "127.0.0.1";

export interface AgentPorts {
  compass: number;
  spec: number;
  research: number;
}
type Agent = keyof AgentPorts;

/** Where the agents listen on this computer (each agent's own default). */
const PORTS: AgentPorts = { compass: 8110, spec: 8130, research: 8120 };

// ---- the list ---------------------------------------------------------------------------------------

const KB = 1024;
const MB = 1024 * KB;
const SECOND = 1000;
const MINUTE = 60 * SECOND;

interface Rule {
  method: "GET" | "POST";
  /** The whole path after /agents. */
  path: RegExp;
  agent: Agent;
  /** The address at the agent, from the parts of the path. */
  to: (parts: string[]) => string;
  /** Names of the query's values that may pass, each with what it may look like. */
  query?: Record<string, RegExp>;
  largest?: number;
  /** A file is sent as a form; everything else is JSON. */
  form?: boolean;
  /** Without a word from the agent for this long, the request is given up. */
  patience?: number;
}

const S = "(ses_[0-9A-Za-z]{1,40})";
const R = "(run_[0-9A-Za-z]{1,40})";
const NUMBER = /^\d{1,9}$/;
const at = (path: string) => new RegExp(`^${path}$`);

const compass = (method: Rule["method"], path: string, rest: Partial<Rule> = {}): Rule => ({
  method,
  path: at(`/compass/sessions/${S}${path}`),
  agent: "compass",
  to: ([id]) => `/v1/compass/sessions/${id}${path}`,
  ...rest,
});
const spec = (method: Rule["method"], path: string, rest: Partial<Rule> = {}): Rule => ({
  method,
  path: at(`/spec/runs/${R}${path}`),
  agent: "spec",
  to: ([id, part]) => `/api/runs/${id}${path.replace(/\(.*\)/, part ?? "")}`,
  ...rest,
});
const research = (method: Rule["method"], path: string, rest: Partial<Rule> = {}): Rule => ({
  method,
  path: at(`/research/runs/${R}${path}`),
  agent: "research",
  to: ([id]) => `/v1/research/runs/${id}${path}`,
  ...rest,
});
/** Streams show a sign of life every 15 seconds. */
const STREAM = { query: { after: NUMBER }, patience: MINUTE };

const RULES: Rule[] = [
  {
    method: "POST",
    path: at("/compass/sessions"),
    agent: "compass",
    to: () => "/v1/compass/sessions",
    largest: 2 * KB,
  },
  compass("GET", ""),
  // a turn ends when the agent has thought about it, and only then does it answer
  compass("POST", "/events", { largest: 128 * KB, patience: 15 * MINUTE }),
  compass("GET", "/stream", STREAM),
  compass("GET", "/history", { query: { after: NUMBER, limit: NUMBER } }),
  compass("GET", "/brief", { query: { version: NUMBER } }),
  compass("GET", "/brief/view", { query: { version: NUMBER } }),
  compass("POST", "/uploads", { largest: 15 * MB + 64 * KB, form: true, patience: 5 * MINUTE }),
  compass("POST", "/gate", { largest: 2 * KB, patience: 5 * MINUTE }),
  spec("GET", ""),
  spec("GET", "/events", STREAM),
  spec("GET", "/views/(g15|g2|graph|data)", { patience: 2 * MINUTE }),
  spec("GET", "/views/journey/([A-Za-z0-9_-]{1,40})"),
  spec("GET", "/pack/tree"),
  spec("GET", "/pack/file", { query: { path: /^[A-Za-z0-9_][A-Za-z0-9_./-]{0,199}$/ } }),
  spec("POST", "/(g15|g2)", { largest: 64 * KB, patience: MINUTE }),
  spec("POST", "/(stop|resume)", { largest: KB, patience: MINUTE }),
  research("GET", ""),
  research("GET", "/events", STREAM),
  research("GET", "/result", { patience: MINUTE }),
  research("POST", "/skip", { largest: KB }),
];

// ---- answers of our own -----------------------------------------------------------------------------

class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
const notFound = () => new Refusal(404, "not_found", "There is nothing at this address.");

const SAFE = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  // an answer of an agent is data; opened as a page by itself it can do nothing
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
};

function answer(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { ...SAFE, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// ---- who may ask ------------------------------------------------------------------------------------

/**
 * Only the site itself, on this computer. The Host check stops a foreign name that points here; the
 * Origin check stops another site's page, or another program's page on a different port.
 */
function fromOurSite(req: IncomingMessage) {
  const { host = "", origin, "sec-fetch-site": site } = req.headers;
  const local = /^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host);
  const near = req.socket.remoteAddress ?? "";
  const here = near === HOST || near === "::1" || near === `::ffff:${HOST}`;
  const same = origin === undefined || origin === `http://${host}`;
  const direct = site === undefined || site === "same-origin" || (site === "none" && req.method === "GET");
  // every browser names itself when it sends something
  const named = req.method === "GET" || origin !== undefined;
  if (!local || !here || !same || !direct || !named)
    throw new Refusal(403, "other_origin", "Only the website on this computer may ask.");
}

// ---- talking to an agent ----------------------------------------------------------------------------

/** Compass and Research want to know who asks. Here that is always the one person at this computer. */
function identity(agent: Agent): Record<string, string> {
  if (agent === "spec") return {};
  const token = agent === "compass" ? process.env.COMPASS_DEV_TOKEN : process.env.RESEARCH_DEV_TOKEN;
  return {
    Authorization: `Bearer ${token || "dev-token"}`,
    "X-Tenant-Id": "website",
    "X-User-Id": "visitor",
  };
}

interface Asked {
  agent: Agent;
  method: "GET" | "POST";
  path: string;
  type?: string;
  accept?: string;
  body?: Buffer;
  patience: number;
}

/** Sends a request with our own headers only: nothing the browser sent goes along by itself. */
function send(ports: AgentPorts, asked: Asked, stop?: AbortSignal): Promise<IncomingMessage> {
  const { agent, method, path, type, accept = "application/json", body, patience } = asked;
  return new Promise((resolve, reject) => {
    const out = request({
      host: HOST,
      port: ports[agent],
      method,
      path,
      headers: {
        ...identity(agent),
        Accept: accept,
        ...(type ? { "Content-Type": type } : {}),
        ...(method === "POST" ? { "Content-Length": body?.length ?? 0 } : {}),
      },
      timeout: patience,
      ...(stop ? { signal: stop } : {}),
    });
    out.on("response", resolve);
    out.on("timeout", () => out.destroy(new Refusal(504, "too_slow", "The agent took too long.")));
    out.on("error", (error) =>
      reject(error instanceof Refusal ? error : new Refusal(502, "agent_down", "The agent did not answer.")),
    );
    out.end(body);
  });
}

/** A whole body, but never more than `largest` bytes of it. */
function collect(from: IncomingMessage, largest: number): Promise<Buffer> {
  const tooLarge = () => new Refusal(413, "too_large", "That is too large.");
  return new Promise((resolve, reject) => {
    if (Number(from.headers["content-length"] ?? 0) > largest) return reject(tooLarge());
    const parts: Buffer[] = [];
    let size = 0;
    from.on("data", (part: Buffer) => {
      size += part.length;
      if (size > largest) {
        from.pause();
        reject(tooLarge());
      } else parts.push(part);
    });
    from.on("end", () => resolve(Buffer.concat(parts)));
    from.on("error", reject);
    from.on("aborted", () => reject(new Refusal(400, "cut_off", "The request was cut off.")));
  });
}

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);

async function readJson(from: IncomingMessage, largest: number): Promise<Json> {
  const text = (await collect(from, largest)).toString("utf8");
  try {
    const value: unknown = JSON.parse(text);
    if (isObject(value)) return value;
  } catch {
    // said below
  }
  throw new Refusal(400, "bad_request", "The body has to be a JSON object.");
}

/** Asks an agent for JSON on our own behalf. */
async function askAgent(ports: AgentPorts, asked: Asked, largest = MB) {
  const res = await send(ports, asked);
  const data = await readJson(res, largest).catch(() => null);
  return { status: res.statusCode ?? 502, data };
}

// ---- passing one request on ---------------------------------------------------------------------------

const typeOf = (req: IncomingMessage) => (req.headers["content-type"] ?? "").toLowerCase();

function checkedQuery(rule: Rule, query: URLSearchParams): string {
  const passed = new URLSearchParams();
  for (const [name, value] of query) {
    const allowed = rule.query?.[name];
    if (!allowed?.test(value) || value.includes("..") || passed.has(name)) throw notFound();
    passed.set(name, value);
  }
  const text = passed.toString();
  return text ? `?${text}` : "";
}

async function pass(ports: AgentPorts, rule: Rule, req: IncomingMessage, res: ServerResponse, url: URL) {
  const parts = rule.path.exec(url.pathname)?.slice(1) ?? [];
  const path = rule.to(parts) + checkedQuery(rule, url.searchParams);
  const type = typeOf(req);
  let body: Buffer | undefined;
  if (rule.method === "POST") {
    const right = rule.form ? type.startsWith("multipart/form-data;") : type.startsWith("application/json");
    const empty = Number(req.headers["content-length"] ?? 0) === 0 && !req.headers["transfer-encoding"];
    if (!right && !empty) throw new Refusal(415, "wrong_type", "This kind of content is not taken here.");
    body = await collect(req, rule.largest ?? 64 * KB);
  }
  // when the person leaves, the agent does not have to go on talking to nobody
  const left = new AbortController();
  res.on("close", () => left.abort());
  const stream = rule.query === STREAM.query;
  const from = await send(
    ports,
    {
      agent: rule.agent,
      method: rule.method,
      path,
      accept: stream ? "text/event-stream" : "application/json",
      ...(body && body.length > 0 ? { body, type: req.headers["content-type"] ?? "application/json" } : {}),
      patience: rule.patience ?? 30 * SECOND,
    },
    left.signal,
  );
  // only these two things of the agent's own headers are for the browser: no cookies, no names, no addresses
  res.writeHead(from.statusCode ?? 502, {
    ...SAFE,
    "Content-Type": from.headers["content-type"] ?? "application/octet-stream",
    ...(stream ? { "X-Accel-Buffering": "no" } : {}),
  });
  res.flushHeaders();
  from.on("error", () => res.destroy());
  from.on("aborted", () => res.destroy());
  from.pipe(res);
}

// ---- what the proxy answers itself ----------------------------------------------------------------------

/** Which agents answer now. Their health pages say more than a browser needs to know. */
async function status(ports: AgentPorts) {
  const up = async (agent: Agent, path: string, good: (data: Json) => boolean) => {
    try {
      const { status, data } = await askAgent(ports, { agent, method: "GET", path, patience: 1500 }, 64 * KB);
      return status === 200 && data !== null && good(data);
    } catch {
      return false;
    }
  };
  const [compassUp, specUp, researchUp] = await Promise.all([
    up("compass", "/healthz", (d) => d.status === "ok"),
    up("spec", "/api/health", (d) => typeof d.mode === "string"),
    up("research", "/api/health", (d) => d.ready === true),
  ]);
  return { compass: compassUp, spec: specUp, research: researchUp };
}

const SESSION = at(S);
const HASH = /^[0-9a-f]{64}$/;

/**
 * Starts Spec or Research from an approved Brief. The Brief goes from agent to agent here, so the page
 * that asks for it can neither change it nor hand over one that nobody approved.
 */
async function startRun(ports: AgentPorts, agent: "spec" | "research", req: IncomingMessage) {
  const { session, version, hash } = await readJson(req, 2 * KB);
  if (typeof session !== "string" || !SESSION.test(session)) throw notFound();
  if (!Number.isSafeInteger(version) || typeof hash !== "string" || !HASH.test(hash))
    throw new Refusal(400, "bad_request", "Name the version and the hash that were approved.");

  const found = await askAgent(
    ports,
    { agent: "compass", method: "GET", path: `/v1/compass/sessions/${session}/export`, patience: MINUTE },
    8 * MB,
  );
  if (found.status === 404) throw notFound();
  if (found.status !== 200 || !found.data) throw new Refusal(502, "agent_down", "The Brief is not there.");
  const head = isObject(found.data.export) ? found.data.export : {};
  const approved = isObject(head.approved_baseline) ? head.approved_baseline : {};
  if (approved.version !== version || approved.hash !== hash)
    throw new Refusal(409, "not_approved", "This version of the Brief is not the approved one.");

  const post = (path: string, body: unknown, patience: number) =>
    askAgent(ports, {
      agent,
      method: "POST",
      path,
      type: "application/json",
      body: Buffer.from(JSON.stringify(body)),
      patience,
    });
  let started: Awaited<ReturnType<typeof post>>;
  if (agent === "research") {
    started = await post("/v1/research/runs", { brief_export: found.data }, MINUTE);
  } else {
    const health = await askAgent(ports, {
      agent,
      method: "GET",
      path: "/api/health",
      patience: 5 * SECOND,
    });
    const taken = await post("/api/inputs/upload", found.data, 2 * MINUTE);
    if (taken.status >= 300 || !taken.data) return { status: taken.status, body: refusalOf(taken.data) };
    // the agent says which way it can work; the website neither knows nor decides it
    const offline = health.data?.mode !== "live";
    started = await post("/api/runs", { compass_id: taken.data.id, offline }, 2 * MINUTE);
  }
  if (started.status >= 300) return { status: started.status, body: refusalOf(started.data) };
  return { status: 200, body: { run_id: started.data?.run_id } };
}

/** An agent's "no", in one shape and without anything it says about its own computer. */
function refusalOf(data: Json | null) {
  const error = isObject(data?.error) ? data.error : (data ?? {});
  return { code: typeof error.code === "string" ? error.code : "agent_down", message: "The agent said no." };
}

// ---- together ---------------------------------------------------------------------------------------

/** Answers one request below /agents. The caller has checked that it is one. */
export async function answerAgents(req: IncomingMessage, res: ServerResponse, ports: AgentPorts = PORTS) {
  try {
    fromOurSite(req);
    const raw = (req.url ?? "").slice(PREFIX.length);
    // the address is taken as it is written: nothing encoded, no way up, no second reading of it
    if (/%|\\|\/\/|\.\./.test(raw.split("?")[0] ?? "")) throw notFound();
    const url = new URL(raw || "/", "http://agents");
    const { method } = req;
    const own = `${method} ${url.pathname}`;
    if (own === "GET /status") return answer(res, 200, await status(ports));
    if (own === "POST /spec/runs" || own === "POST /research/runs") {
      if (!typeOf(req).startsWith("application/json"))
        throw new Refusal(415, "wrong_type", "This kind of content is not taken here.");
      const { status, body } = await startRun(ports, own.includes("spec") ? "spec" : "research", req);
      return answer(res, status, body);
    }
    const rule = RULES.find((r) => r.method === method && r.path.test(url.pathname));
    if (!rule) throw notFound();
    await pass(ports, rule, req, res, url);
  } catch (error) {
    const known = error instanceof Refusal ? error : new Refusal(500, "failed", "That did not work.");
    // a body that was not read to its end would be taken for the next request
    if (!req.complete) res.setHeader?.("Connection", "close");
    answer(res, known.status, { code: known.code, message: known.message });
  }
}

export const isForAgents = (url: string | undefined) => url === PREFIX || /^\/agents[/?]/.test(url ?? "");

/** For vite.config.ts. Only the dev server has it; the built site is plain files. */
export function agentsProxy(): Plugin {
  return {
    name: "mobigen-agents",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isForAgents(req.url)) void answerAgents(req, res);
        else next();
      });
    },
  };
}
