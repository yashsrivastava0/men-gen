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
  /** What the body has to say, where an agent would also take things the site never sends. */
  says?: (body: Json) => boolean;
  /** Without a word from the agent for this long, the request is given up. */
  patience?: number;
}

const S = "(ses_[0-9A-Za-z]{1,40})";
/** Each agent has its own names for its runs. */
const RUN_OF = { spec: "(run_[0-9A-Za-z]{1,40})", research: "(rrn_[0-9A-Za-z]{1,40})" };
const NUMBER = /^\d{1,9}$/;
const HASH = /^[0-9a-f]{64}$/;
const isHash = (x: unknown): x is string => typeof x === "string" && HASH.test(x);
const isLook = (x: unknown) => x === undefined || x === 1 || x === 2 || x === 3;
/** What was chosen at the second yes: numbers of the page, and a yes, a no or a short answer for each. */
const isChoice = (x: unknown, name: RegExp, good: (value: unknown) => boolean) =>
  isObject(x) &&
  Object.keys(x).length <= 20 &&
  Object.entries(x).every(([key, value]) => name.test(key) && good(value));
const CHANGE = ["content_hash", "offers", "answers", "look"];
const isVersion = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) > 0;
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
  path: at(`/spec/runs/${RUN_OF.spec}${path}`),
  agent: "spec",
  to: ([id, part]) => `/api/runs/${id}${path.replace(/\(.*\)/, part ?? "")}`,
  ...rest,
});
const research = (method: Rule["method"], path: string, rest: Partial<Rule> = {}): Rule => ({
  method,
  path: at(`/research/runs/${RUN_OF.research}${path}`),
  agent: "research",
  to: ([id]) => `/v1/research/runs/${id}${path}`,
  ...rest,
});
/** What a person can do on the site. Compass takes more than this from its own test page. */
const EVENTS = new Set([
  "command",
  "user_message",
  "batch_answer",
  "card_answer",
  "card_skip",
  "card_you_decide",
  "answer_edit",
  "brief_edit",
  "assumption_decision",
  "link_added",
  "card_others",
  "package_action",
]);
const COMMANDS = new Set(["undo"]);

/** Streams show a sign of life every 15 seconds. */
const STREAM = { query: { after: NUMBER }, patience: MINUTE };

const RULES: Rule[] = [
  {
    method: "POST",
    path: at("/compass/sessions"),
    agent: "compass",
    to: () => "/v1/compass/sessions",
    largest: 2 * KB,
    says: (b) => b.mode === "guided",
  },
  compass("GET", ""),
  // a turn ends when the agent has thought about it, and only then does it answer
  compass("POST", "/events", {
    largest: 128 * KB,
    patience: 15 * MINUTE,
    says: (b) => EVENTS.has(String(b.type)) && (b.type !== "command" || COMMANDS.has(String(b.name))),
  }),
  compass("GET", "/stream", STREAM),
  compass("GET", "/history", { query: { after: NUMBER, limit: NUMBER } }),
  compass("GET", "/brief", { query: { version: NUMBER } }),
  compass("GET", "/brief/view", { query: { version: NUMBER } }),
  compass("GET", "/package"),
  compass("GET", "/package/document"),
  compass("POST", "/uploads", { largest: 15 * MB + 64 * KB, form: true, patience: 5 * MINUTE }),
  // an approval names what it approves, or it does not leave this computer
  compass("POST", "/gate", {
    // a yes to a complete package names the hash of every part as well
    largest: 8 * KB,
    patience: 5 * MINUTE,
    says: (b) =>
      (b.type === "approve_all" || (b.type === "gate_decision" && b.decision === "approve")) &&
      isVersion(b.version) &&
      isHash(b.brief_hash),
  }),
  spec("GET", ""),
  spec("GET", "/events", STREAM),
  spec("GET", "/views/(g15|g2|graph|data|looks)", { patience: 2 * MINUTE }),
  // the drawn screen of a look: a picture, shown as one
  spec("GET", "/drawings/(SCR-[0-9]{1,4}\\.[A-Z]\\.svg)", {
    query: { look: /^[1-3]$/, dark: /^(true|false)$/ },
  }),
  spec("GET", "/views/journey/([A-Za-z0-9_-]{1,40})"),
  spec("GET", "/pack/tree"),
  spec("GET", "/pack/file", { query: { path: /^[A-Za-z0-9_][A-Za-z0-9_./-]{0,199}$/ } }),
  spec("POST", "/(g15)", { largest: 64 * KB, patience: MINUTE }),
  spec("POST", "/(g2)", {
    largest: 2 * KB,
    patience: MINUTE,
    says: (b) => b.decision === "approve" && isHash(b.content_hash) && isLook(b.look),
  }),
  // offers, answers and a look before the yes: about one book, named by its fingerprint
  spec("POST", "/(changes|changes/preview)", {
    largest: 64 * KB,
    patience: MINUTE,
    says: (b) =>
      Object.keys(b).every((key) => CHANGE.includes(key)) &&
      isHash(b.content_hash) &&
      isLook(b.look) &&
      isChoice(b.offers ?? {}, /^OFF-[0-9]{1,4}$/, (v) => typeof v === "boolean") &&
      isChoice(b.answers ?? {}, /^CHK-[0-9]{1,4}$/, (v) => typeof v === "string" && v.length <= 2000),
  }),
  spec("POST", "/(stop|resume|take-back)", { largest: KB, patience: MINUTE }),
  research("GET", ""),
  research("GET", "/events", STREAM),
  research("GET", "/result", { patience: MINUTE }),
  research("POST", "/skip", { largest: KB }),
  research("POST", "/yes", { largest: KB }),
];

// ---- answers of our own -----------------------------------------------------------------------------

class Refusal extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const notFound = () => new Refusal(404, "not_found", "There is nothing at this address.");
const wrongType = () => new Refusal(415, "wrong_type", "This kind of content is not taken here.");
const badRequest = (what: string) => new Refusal(400, "bad_request", what);

const SAFE = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  // an answer of an agent is data; opened as a page by itself it can do nothing
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
};

function answer(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent || res.destroyed) return res.destroy();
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
  /** Given up after this long without a byte. */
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
      // a connection of its own: a kept one may be closed by the agent in the moment it is used again,
      // and then nobody knows whether an approval arrived
      agent: false,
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
    let parts: Buffer[] = [];
    let size = 0;
    from.on("data", (part: Buffer) => {
      size += part.length;
      if (size <= largest) return parts.push(part);
      parts = [];
      reject(tooLarge());
    });
    from.on("end", () => resolve(Buffer.concat(parts)));
    from.on("error", reject);
    // after the end this says nothing new; before it, somebody hung up
    from.on("close", () => reject(badRequest("The request was cut off.")));
  });
}

/**
 * Reads the rest of a refused body and forgets it, up to a limit. A browser only looks at the answer when it
 * could send everything; without this a file that is too large would look like a lost connection.
 */
function drained(req: IncomingMessage): Promise<void> {
  return new Promise((resolve) => {
    const enough = setTimeout(resolve, 10 * SECOND);
    const done = () => {
      clearTimeout(enough);
      resolve();
    };
    let size = 0;
    req.on("data", (part: Buffer) => {
      size += part.length;
      if (size > 64 * MB) done();
    });
    for (const over of ["end", "close", "error"]) req.on(over, done);
    req.resume();
  });
}

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);

function parsed(body: Buffer): Json {
  try {
    const value: unknown = JSON.parse(body.toString("utf8"));
    if (isObject(value)) return value;
  } catch {
    // said below
  }
  throw badRequest("The body has to be a JSON object.");
}

interface AgentSaid {
  status: number;
  /** Null when it was not JSON, or did not come to its end. */
  data: Json | null;
  /** The same answer, byte for byte. */
  bytes: Buffer;
}

/** Asks an agent for JSON on our own behalf. `patience` is for the whole answer here, however slowly it drips. */
async function askAgent(ports: AgentPorts, asked: Asked, largest = MB): Promise<AgentSaid> {
  const res = await send(ports, asked, AbortSignal.timeout(asked.patience));
  const status = res.statusCode ?? 502;
  try {
    const bytes = await collect(res, largest);
    return { status, data: parsed(bytes), bytes };
  } catch {
    res.destroy();
    return { status, data: null, bytes: Buffer.alloc(0) };
  }
}

// ---- passing one request on ---------------------------------------------------------------------------

const isJson = (req: IncomingMessage) =>
  /^application\/json\s*(;|$)/i.test(req.headers["content-type"] ?? "");
const isForm = (req: IncomingMessage) => /^multipart\/form-data\s*;/i.test(req.headers["content-type"] ?? "");

function checkedQuery(rule: Rule, query: URLSearchParams): string {
  const passed = new URLSearchParams();
  for (const [name, value] of query) {
    const allowed = rule.query && Object.hasOwn(rule.query, name) ? rule.query[name] : undefined;
    if (!allowed?.test(value) || value.includes("..") || passed.has(name)) throw notFound();
    passed.set(name, value);
  }
  const text = passed.toString();
  return text ? `?${text}` : "";
}

async function pass(ports: AgentPorts, rule: Rule, req: IncomingMessage, res: ServerResponse, url: URL) {
  const parts = rule.path.exec(url.pathname)?.slice(1) ?? [];
  const path = rule.to(parts) + checkedQuery(rule, url.searchParams);
  let body: Buffer | undefined;
  if (rule.method === "POST") {
    const right = rule.form ? isForm(req) : isJson(req);
    const empty = Number(req.headers["content-length"] ?? 0) === 0 && !req.headers["transfer-encoding"];
    if (!right && !empty) throw wrongType();
    body = await collect(req, rule.largest ?? 64 * KB);
    if (rule.says && !rule.says(parsed(body))) throw badRequest("The site does not ask for this.");
  }
  // When the person leaves, nobody has to go on reading to them. What they asked an agent to do goes on:
  // the turn ends, and its answer is in the agent's log when they come back.
  const left = new AbortController();
  if (rule.method === "GET") res.on("close", () => left.abort());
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
  if (res.destroyed) return void from.resume();
  // only the kind of content is for the browser: no cookies, no names, no addresses
  res.writeHead(from.statusCode ?? 502, {
    ...SAFE,
    "Content-Type": from.headers["content-type"] ?? "application/octet-stream",
    ...(stream ? { "X-Accel-Buffering": "no" } : {}),
  });
  res.flushHeaders();
  // cut off in the middle: the browser has to notice, and not take half an answer for a whole one
  from.on("error", () => res.destroy());
  from.on("close", () => from.complete || res.destroy());
  res.on("close", () => from.resume());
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
const RUNS = { spec: at(RUN_OF.spec), research: at(RUN_OF.research) };
const isRun = (of: keyof typeof RUNS, x: unknown): x is string => typeof x === "string" && RUNS[of].test(x);

/** Research that ended with something to read, also when it did not find everything or was cut short. */
const FINISHED = new Set(["complete", "partial", "skipped"]);

/** Spec finds a Research run by its name alone; whether it is about this Brief is for us to check. */
async function checkResearch(ports: AgentPorts, run: string, hash: string) {
  const path = `/v1/research/runs/${run}/result`;
  const found = await askAgent(ports, { agent: "research", method: "GET", path, patience: MINUTE }, 32 * MB);
  const known = found.status === 200 && found.data !== null;
  // cut off or in trouble: that says nothing about the run, and trying again may help
  if (!known && found.status !== 404) throw new Refusal(502, "agent_down", "The research is not there now.");
  if (!known || found.data?.brief_hash !== hash || !FINISHED.has(String(found.data.status)))
    throw new Refusal(409, "research_mismatch", "That research is not finished, or not about this Brief.");
}

/**
 * Starts Spec or Research from an approved Brief. The Brief goes from agent to agent here, so the page
 * that asks for it can neither change it nor hand over one that nobody approved.
 */
async function startRun(
  ports: AgentPorts,
  agent: "spec" | "research",
  req: IncomingMessage,
  costOnly = false,
) {
  if (!isJson(req)) throw wrongType();
  const { session, version, hash, research: about } = parsed(await collect(req, 2 * KB));
  if (typeof session !== "string" || !SESSION.test(session)) throw notFound();
  if (!isVersion(version) || !isHash(hash))
    throw badRequest("Name the version and the hash that were approved.");
  if (about !== undefined && (agent !== "spec" || !isRun("research", about)))
    throw badRequest("This cannot be started from research.");

  const found = await askAgent(
    ports,
    { agent: "compass", method: "GET", path: `/v1/compass/sessions/${session}/export`, patience: MINUTE },
    8 * MB,
  );
  if (found.status === 404) throw notFound();
  if (found.status !== 200 || !found.data) throw new Refusal(502, "agent_down", "The Brief is not there.");
  const head = isObject(found.data.export) ? found.data.export : {};
  const approved = isObject(head.approved_baseline) ? head.approved_baseline : {};
  // the export holds the newest Brief. After an approval somebody may have changed it again: then the
  // approved version exists, but it is not the one in this document
  const same = (v: unknown, h: unknown) => v === version && h === hash;
  if (!same(approved.version, approved.hash) || !same(head.brief_version, head.brief_hash))
    throw new Refusal(409, "not_approved", "This version of the Brief is not the approved one.");

  if (about !== undefined) await checkResearch(ports, about, hash);

  // The document goes on as Compass wrote it, byte for byte: written again by us, 1.0 would become 1 and
  // a fingerprint over the content would no longer fit.
  const post = (path: string, body: Buffer, patience: number) =>
    askAgent(ports, { agent, method: "POST", path, type: "application/json", body, patience });
  let started: Awaited<ReturnType<typeof post>>;
  let used = about !== undefined;
  if (agent === "research") {
    started = await post(
      "/v1/research/runs",
      Buffer.concat([Buffer.from('{"brief_export":'), found.bytes, Buffer.from("}")]),
      MINUTE,
    );
  } else {
    const health = await askAgent(ports, {
      agent,
      method: "GET",
      path: "/api/health",
      patience: 5 * SECOND,
    });
    const taken = await post("/api/inputs/upload", found.bytes, 2 * MINUTE);
    if (taken.status >= 300 || !taken.data) return { status: taken.status, body: refusalOf(taken.data) };
    // the agent says which way it can work; the website neither knows nor decides it
    const offline = health.data?.mode !== "live";
    const order = { compass_id: taken.data.id, offline };
    if (costOnly) return await costOfRun(post, order, used ? about : undefined);
    const begin = (more: Json) =>
      post("/api/runs", Buffer.from(JSON.stringify({ ...order, ...more })), 2 * MINUTE);
    started = await begin(used ? { research_id: about } : {});
    // Spec looks for the research in Research's own folder. Where it cannot, the plan is still worth writing
    // from the Brief, as long as the page knows
    if (used && started.status === 404) {
      used = false;
      started = await begin({});
    }
  }
  // two windows, or a page that was closed too early: the research about this Brief is already going on
  const running = agent === "research" && started.status === 409 && started.data?.code === "run_active";
  if (started.status >= 300 && !running) return { status: started.status, body: refusalOf(started.data) };
  const run = started.data?.run_id;
  if (!isRun(agent, run)) throw new Refusal(502, "agent_down", "No run was started.");
  return { status: 200, body: { run_id: run, ...(agent === "spec" ? { research: used } : {}) } };
}

/** What writing the plan would cost, before anything runs: Spec counts it without calling a model. */
async function costOfRun(
  post: (path: string, body: Buffer, patience: number) => ReturnType<typeof askAgent>,
  order: Json & { offline: boolean },
  research: unknown,
) {
  if (order.offline) return { status: 200, body: { live: false } };
  const count = (more: Json) =>
    post("/api/preview", Buffer.from(JSON.stringify({ ...order, ...more })), 2 * MINUTE);
  let said = await count(research === undefined ? {} : { research_id: research });
  if (research !== undefined && said.status === 404) said = await count({});
  const estimate = isObject(said.data?.estimate) ? said.data.estimate : null;
  if (said.status >= 300 || !estimate) return { status: said.status, body: refusalOf(said.data) };
  const steps = isObject(said.data?.calls_by_step) ? Object.values(said.data.calls_by_step) : [];
  const calls = steps.reduce<number>((sum, n) => sum + (typeof n === "number" ? n : 0), 0);
  const { low_micros, high_micros, minutes_low, minutes_high } = estimate;
  return { status: 200, body: { live: true, calls, low_micros, high_micros, minutes_low, minutes_high } };
}

/** An agent's "no", in one shape and without anything it says about its own computer. */
function refusalOf(data: Json | null) {
  const error = isObject(data?.error) ? data.error : (data ?? {});
  return { code: typeof error.code === "string" ? error.code : "agent_down", message: "The agent said no." };
}

// ---- together ---------------------------------------------------------------------------------------

/** Answers one request below /agents. The caller has checked that it is one. */
export async function answerAgents(req: IncomingMessage, res: ServerResponse, ports: AgentPorts = PORTS) {
  // Vite's dev server lets every page on this computer read its answers; these are only for the site
  for (const name of res.getHeaderNames()) if (name.startsWith("access-control-")) res.removeHeader(name);
  try {
    fromOurSite(req);
    const raw = (req.url ?? "").slice(PREFIX.length);
    // the address is taken as it is written: nothing encoded, no way up, no second reading of it
    if (/%|\\|\/\/|\.\./.test(raw.split("?")[0] ?? "")) throw notFound();
    const url = new URL(raw || "/", "http://agents");
    const { method } = req;
    // our own addresses take no query, so one with a query is not ours
    const own = `${method} ${url.pathname}${url.search}`;
    if (own === "GET /status") return answer(res, 200, await status(ports));
    if (own === "POST /spec/runs" || own === "POST /spec/cost" || own === "POST /research/runs") {
      const agent = own.includes("spec") ? "spec" : "research";
      const { status, body } = await startRun(ports, agent, req, own === "POST /spec/cost");
      return answer(res, status, body);
    }
    const rule = RULES.find((r) => r.method === method && r.path.test(url.pathname));
    if (!rule) throw notFound();
    await pass(ports, rule, req, res, url);
  } catch (error) {
    const known = error instanceof Refusal ? error : new Refusal(500, "failed", "That did not work.");
    if (!req.complete && !res.headersSent) {
      // what is left of the body must not be taken for the next request
      res.setHeader("Connection", "close");
      if (known.status !== 403) await drained(req);
    }
    answer(res, known.status, { code: known.code, message: known.message });
  }
}

export const isForAgents = (url: string | undefined) => url === PREFIX || /^\/agents[/?]/.test(url ?? "");

/**
 * For vite.config.ts. Only the dev server has it; the built site is plain files. A page that comes from here
 * carries the header `Server-Timing: agents`, a header a page can read about itself: so the site knows that
 * there is somebody to ask, and on a plain file server it never asks (session/live/here.ts).
 */
export function agentsProxy(): Plugin {
  return {
    name: "mobigen-agents",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isForAgents(req.url)) return void answerAgents(req, res);
        if (req.headers.accept?.includes("text/html")) res.setHeader("Server-Timing", "agents");
        next();
      });
    },
  };
}
