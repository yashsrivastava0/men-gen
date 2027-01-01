// @vitest-environment node
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, request, type Server, type ServerResponse } from "node:http";
import { type AddressInfo, connect } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type AgentPorts, agentsProxy, answerAgents, isForAgents } from "../../scripts/agents-proxy";

/*
 * The proxy with real sockets: a stand-in agent behind it, and in front of it everything a page, another
 * site's page or a program on this computer could try.
 */

const HASH = "a".repeat(64);
const OTHER = "b".repeat(64);
const SES = "/agents/compass/sessions/ses_01ABC";

interface Seen {
  method: string;
  url: string;
  headers: IncomingMessage["headers"];
  body: Buffer;
}
let seen: Seen[] = [];
let agent: (req: Seen, res: ServerResponse) => void;

const listen = (server: Server) =>
  new Promise<number>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)),
  );
const json = (res: ServerResponse, status: number, body: unknown, more: Record<string, string> = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...more });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};

const agentServer = createServer((req, res) => {
  const parts: Buffer[] = [];
  req.on("data", (part: Buffer) => parts.push(part));
  req.on("end", () => {
    const { method = "", url = "", headers } = req;
    const asked = { method, url, headers, body: Buffer.concat(parts) };
    seen.push(asked);
    agent(asked, res);
  });
});
const ports: AgentPorts = { compass: 0, spec: 0, research: 0 };
const front = createServer((req, res) => {
  // what Vite's dev server has put on every answer before the proxy gets it
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  if (isForAgents(req.url)) void answerAgents(req, res, ports);
  else json(res, 200, { page: true });
});
let port = 0;
let dead = 0;
let alive = 0;

beforeAll(async () => {
  alive = await listen(agentServer);
  port = await listen(front);
  const closed = createServer();
  dead = await listen(closed);
  await new Promise((resolve) => closed.close(resolve));
});
afterAll(() => {
  for (const server of [front, agentServer]) {
    server.closeAllConnections();
    server.close();
  }
});
beforeEach(() => {
  seen = [];
  agent = (_, res) => json(res, 200, { ok: true });
  Object.assign(ports, { compass: alive, spec: alive, research: alive });
});
afterEach(() => agentServer.closeAllConnections());

interface Got {
  status: number;
  headers: IncomingMessage["headers"];
  text: string;
  data: Record<string, unknown>;
}
interface Ask {
  method?: string;
  headers?: Record<string, string | undefined>;
  body?: string | Buffer;
}
const own = () => `http://127.0.0.1:${port}`;

/** A request exactly as written: unlike fetch, node's own client does not tidy up the address. */
function ask(path: string, { method = "GET", headers = {}, body }: Ask = {}): Promise<Got> {
  const all = {
    ...(method === "GET" ? {} : { origin: own(), "content-type": "application/json" }),
    "sec-fetch-site": "same-origin",
    ...headers,
  };
  const set = Object.entries(all).flatMap(([k, v]) => (v === undefined ? [] : [[k, v]]));
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "127.0.0.1", port, path, method, agent: false, headers: Object.fromEntries(set) },
      (res) => {
        const parts: Buffer[] = [];
        res.on("data", (part: Buffer) => parts.push(part));
        res.on("error", reject);
        res.on("end", () => {
          const text = Buffer.concat(parts).toString("utf8");
          let data = {};
          try {
            data = JSON.parse(text);
          } catch {
            // not every answer is JSON
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text, data });
        });
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
const post = (path: string, body: unknown, headers: Ask["headers"] = {}) =>
  ask(path, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (is: () => boolean) => {
  for (let i = 0; i < 300 && !is(); i++) await pause(10);
  expect(is()).toBe(true);
};
const SAY = { type: "user_message", event_id: "e1", text: "Hello" };

describe("who may ask", () => {
  it("lets the site itself through", async () => {
    expect((await ask(SES)).status).toBe(200);
    expect((await post(`${SES}/events`, SAY)).status).toBe(200);
    expect(seen).toHaveLength(2);
  });

  it.each([
    ["another site", { origin: "https://evil.example" }],
    ["another port of this computer", { origin: "http://127.0.0.1:9999" }],
    ["another name of this computer", { origin: "http://localhost:1" }],
    ["a page without an origin", { origin: "null" }],
    ["https instead of http", { origin: "https://127.0.0.1" }],
    ["no Origin at all", { origin: undefined }],
    ["a page the browser calls cross-site", { "sec-fetch-site": "cross-site" }],
    ["a page of the same site, but not ours", { "sec-fetch-site": "same-site" }],
    ["something typed by hand", { "sec-fetch-site": "none" }],
    ["a foreign name that points here", { host: "evil.example" }],
    ["a name that only begins like ours", { host: "127.0.0.1.evil.example" }],
    ["a name with ours as the user", { host: "127.0.0.1:80@evil.example" }],
  ])("refuses a POST from %s", async (_, headers) => {
    const got = await post(`${SES}/events`, SAY, headers);
    expect([got.status, got.data.code]).toEqual([403, "other_origin"]);
    expect(seen).toHaveLength(0);
  });

  it.each([
    ["another site's page", { origin: "https://evil.example" }],
    ["another site's picture or link", { "sec-fetch-site": "cross-site" }],
    ["a foreign name that points here", { host: "evil.example" }],
  ])("refuses a GET from %s", async (_, headers) => {
    expect((await ask(SES, { headers })).status).toBe(403);
    expect((await ask("/agents/status", { headers })).status).toBe(403);
    expect(seen).toHaveLength(0);
  });

  it("lets no other page of this computer read an answer", async () => {
    for (const got of [
      await ask(SES),
      await post(`${SES}/events`, SAY),
      await ask(SES, { headers: { origin: "http://127.0.0.1:9999" } }),
    ])
      expect(Object.keys(got.headers).filter((h) => h.startsWith("access-control"))).toEqual([]);
  });
});

describe("what may be asked", () => {
  it.each([
    "/agents",
    "/agents/",
    "/agents?x=1",
    "/agents/compass",
    "/agents/compass/sessions",
    "/agents/compass/sessions/",
    "/agents/compass/sessions/ses_",
    "/agents/compass/sessions/ses_01ABC/",
    "/agents/compass/sessions/run_01ABC",
    "/agents/compass/sessions/ses_01ABC/export",
    "/agents/compass/sessions/ses_01ABC/handoff",
    "/agents/compass/sessions/ses_01ABC/calls",
    "/agents/compass/budget",
    "/agents/v1/compass/sessions/ses_01ABC",
    "/agents/spec/runs",
    "/agents/spec/inputs",
    "/agents/spec/stop",
    "/agents/spec/config",
    "/agents/spec/runs/run_1/views/needs",
    "/agents/spec/runs/run_1/views/g15/more",
    "/agents/spec/runs/run_1/views/journey/a/b",
    // a run of the other agent
    "/agents/spec/runs/rrn_1",
    "/agents/research/runs/run_1/result",
    // Research tells its token here
    "/agents/research/session",
    "/agents/research/api/session",
    "/agents/api/session",
    // written so that a second reading would find something else
    "/agents/compass/sessions/ses_01ABC/%62rief",
    "/agents/compass/sessions/ses_01ABC%2Fexport",
    "/agents/compass/sessions/ses_01ABC/brief/../export",
    "/agents/compass/sessions/ses_01ABC/brief/%2e%2e/export",
    "/agents/compass/sessions//ses_01ABC",
    "/agents//compass/sessions/ses_01ABC",
    "/agents/compass\\sessions\\ses_01ABC",
    "/agents/compass/sessions/ses_01ABC;x",
    "/agents/x/../compass/sessions/ses_01ABC",
  ])("knows nothing at %s", async (path) => {
    const got = await ask(path);
    expect([got.status, got.data.code]).toEqual([404, "not_found"]);
    expect(seen).toHaveLength(0);
  });

  it("does not take a longer name for its own", () => {
    for (const url of ["/agentsmith", "/agents-old/x", "/x/agents/status", undefined])
      expect(isForAgents(url)).toBe(false);
    for (const url of ["/agents", "/agents/status", "/agents?x"]) expect(isForAgents(url)).toBe(true);
  });

  it.each(["PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])("knows no %s", async (method) => {
    expect((await ask(SES, { method })).status).toBe(404);
    expect((await ask(`${SES}/events`, { method })).status).toBe(404);
    expect(seen).toHaveLength(0);
  });

  it("knows a path only with its own method", async () => {
    expect((await ask(`${SES}/gate`)).status).toBe(404);
    expect((await ask(`${SES}/events`)).status).toBe(404);
    expect((await post(`${SES}/brief`, {})).status).toBe(404);
    expect((await post("/agents/status", {})).status).toBe(404);
    expect(seen).toHaveLength(0);
  });

  it("passes on the values of a query that the list names, and only those", async () => {
    await ask(`${SES}/history?after=12&limit=200`);
    await ask("/agents/spec/runs/run_1/pack/file?path=apps/APP-001/app.md");
    expect(seen.map((s) => s.url)).toEqual([
      "/v1/compass/sessions/ses_01ABC/history?after=12&limit=200",
      "/api/runs/run_1/pack/file?path=apps%2FAPP-001%2Fapp.md",
    ]);
    seen = [];
    for (const query of [
      `${SES}?x=1`,
      `${SES}/history?after=1&after=2`,
      `${SES}/history?after=-1`,
      `${SES}/history?after=1e9`,
      `${SES}/history?after=`,
      `${SES}/history?q=secret`,
      `${SES}/history?constructor=1`,
      `${SES}/history?__proto__=1`,
      `${SES}/brief?version=1&lang=en`,
      "/agents/spec/runs/run_1/pack/file?path=../../.env",
      "/agents/spec/runs/run_1/pack/file?path=%2e%2e/%2e%2e/.env",
      "/agents/spec/runs/run_1/pack/file?path=/etc/passwd",
      "/agents/spec/runs/run_1/pack/file?path=a%00.md",
      "/agents/spec/runs/run_1/pack/file?path=.env",
      "/agents/status?x=1",
    ])
      expect([query, (await ask(query)).status]).toEqual([query, 404]);
    expect(seen).toHaveLength(0);
  });

  it("takes only what the site sends", async () => {
    const events = `${SES}/events`;
    for (const body of [
      { type: "gate_decision", event_id: "e", decision: "approve", version: 1 },
      { type: "approve_all", event_id: "e", version: 1, brief_hash: HASH },
      { type: "structure_action", event_id: "e", action: "regenerate" },
      { type: "command", event_id: "e", name: "start_over" },
      { type: "command", event_id: "e" },
      { event_id: "e" },
    ])
      expect((await post(events, body)).status).toBe(400);
    for (const body of ["", "[]", "null", "{", '"text"']) expect((await post(events, body)).status).toBe(400);
    expect((await post("/agents/compass/sessions", { mode: "enterprise" })).status).toBe(400);
    expect(seen).toHaveLength(0);
    expect((await post(events, { type: "command", event_id: "e", name: "undo" })).status).toBe(200);
    // a question that came alone can be skipped or left to us
    for (const type of ["card_skip", "card_you_decide"])
      expect((await post(events, { type, event_id: "e", card_id: "Q-012" })).status).toBe(200);
  });

  it("takes an approval only with the version and the hash it is for", async () => {
    const gate = { type: "approve_all", event_id: "e", version: 9, brief_hash: HASH };
    for (const change of [
      { version: undefined },
      { version: "9" },
      { version: 0 },
      { version: 9.5 },
      { brief_hash: undefined },
      { brief_hash: "" },
      { brief_hash: HASH.toUpperCase() },
      { type: "gate_decision" },
    ])
      expect((await post(`${SES}/gate`, { ...gate, ...change })).status).toBe(400);
    for (const body of [{ decision: "approve" }, { decision: "approve", content_hash: "" }, {}])
      expect((await post("/agents/spec/runs/run_1/g2", body)).status).toBe(400);
    expect(seen).toHaveLength(0);
    expect((await post(`${SES}/gate`, gate)).status).toBe(200);
  });

  it("takes the yes to a complete package, and the touches and looks before it", async () => {
    const section_hashes = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`part${i}`, HASH]));
    const yes = { type: "gate_decision", event_id: "e", decision: "approve", version: 9, brief_hash: HASH };
    expect((await post(`${SES}/gate`, { ...yes, section_hashes })).status).toBe(200);
    expect((await post(`${SES}/gate`, { ...yes, decision: "request_changes" })).status).toBe(400);
    for (const type of ["card_others", "package_action"])
      expect((await post(`${SES}/events`, { type, event_id: "e" })).status).toBe(200);
  });
});

describe("what goes along", () => {
  it("tells the agent who we are, and nothing the browser said about itself", async () => {
    await post(`${SES}/events`, SAY, {
      cookie: "session=secret",
      authorization: "Bearer stolen",
      "x-tenant-id": "somebody-else",
      "x-user-id": "root",
      "x-forwarded-for": "1.2.3.4",
      "last-event-id": "99",
    });
    const { headers, body } = seen[0] as Seen;
    expect(Object.keys(headers).sort()).toEqual([
      "accept",
      "authorization",
      "connection",
      "content-length",
      "content-type",
      "host",
      "x-tenant-id",
      "x-user-id",
    ]);
    expect([headers["x-tenant-id"], headers["x-user-id"]]).toEqual(["website", "visitor"]);
    expect(headers.authorization).not.toContain("stolen");
    expect(JSON.parse(body.toString())).toEqual(SAY);
  });

  it("gives Spec no identity: it has none", async () => {
    await ask("/agents/spec/runs/run_1");
    expect(seen[0]?.headers.authorization).toBeUndefined();
    expect(seen[0]?.headers["x-tenant-id"]).toBeUndefined();
  });

  it("gives the browser no cookie, name or address of an agent", async () => {
    agent = (_, res) =>
      json(
        res,
        200,
        { a: 1 },
        {
          "set-cookie": "token=secret",
          server: "uvicorn",
          "x-request-id": "r1",
          location: "http://127.0.0.1:8110/",
          "access-control-allow-origin": "*",
        },
      );
    const { headers } = await ask(SES);
    for (const name of ["set-cookie", "server", "x-request-id", "location", "access-control-allow-origin"])
      expect([name, headers[name]]).toEqual([name, undefined]);
    expect(headers["content-type"]).toBe("application/json");
    expect(headers["cache-control"]).toContain("no-store");
    expect(headers["x-content-type-options"]).toBe("nosniff");
  });

  it("passes on a refusal of the agent as it is", async () => {
    agent = (_, res) => json(res, 409, { code: "conflict", message: "Brief changed" });
    const got = await ask(SES);
    expect([got.status, got.data.code]).toEqual([409, "conflict"]);
  });
});

describe("bodies", () => {
  it.each(["text/plain", "application/x-www-form-urlencoded", "application/jsonp", "multipart/form-data"])(
    "takes no %s where JSON is expected",
    async (type) => {
      expect((await post(`${SES}/events`, SAY, { "content-type": type })).status).toBe(415);
      expect(seen).toHaveLength(0);
    },
  );

  it("takes a file only as a form", async () => {
    expect((await post(`${SES}/uploads`, {})).status).toBe(415);
    const type = "multipart/form-data; boundary=x";
    expect((await post(`${SES}/uploads`, "--x--", { "content-type": type })).status).toBe(200);
    expect(seen.map((s) => s.headers["content-type"])).toEqual([type]);
  });

  it("refuses what is too large by its own word, and by counting", async () => {
    const large = JSON.stringify({ ...SAY, text: "x".repeat(200 * 1024) });
    const got = await post(`${SES}/events`, large, { "content-length": String(large.length) });
    expect([got.status, got.data.code]).toEqual([413, "too_large"]);
    const counted = await post(`${SES}/events`, large, { "transfer-encoding": "chunked" });
    expect([counted.status, counted.data.code]).toEqual([413, "too_large"]);
    expect(seen).toHaveLength(0);
  });

  it("a browser that sends a file of 16 MB hears that it is too large", async () => {
    // like a browser, fetch reads the answer while it is still sending, and gives up when the line breaks
    for (const megabytes of [16, 40]) {
      const form = new FormData();
      form.set("file", new File([new Uint8Array(megabytes * 1024 * 1024)], "plan.pdf"));
      const res = await fetch(`${own()}${SES}/uploads`, {
        method: "POST",
        body: form,
        headers: { origin: own(), "sec-fetch-site": "same-origin" },
      });
      expect([res.status, ((await res.json()) as { code: string }).code]).toEqual([413, "too_large"]);
    }
    expect(seen).toHaveLength(0);
  });

  /** Writes raw bytes and collects whatever comes back until the line is closed. */
  const raw = (head: string) => {
    const socket = connect(port, "127.0.0.1");
    const said = { text: "", closed: false, socket };
    socket.on("data", (part) => {
      said.text += part;
    });
    socket.on("error", () => {});
    socket.on("close", () => {
      said.closed = true;
    });
    socket.write(head);
    return said;
  };
  const head = (origin: string, more: string) =>
    `POST ${SES}/events HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nOrigin: ${origin}\r\n` +
    `Content-Type: application/json\r\n${more}\r\n\r\n`;

  it("stops reading somebody who never stops sending", async () => {
    const said = raw(head(own(), "Transfer-Encoding: chunked"));
    const chunk = Buffer.alloc(1024 * 1024, "x");
    let sent = 0;
    for (; sent < 400 && !said.closed; sent++) {
      said.socket.write(`${chunk.length.toString(16)}\r\n`);
      said.socket.write(chunk);
      if (!said.socket.write("\r\n")) await pause(2);
    }
    await until(() => said.closed);
    expect(sent).toBeLessThan(400);
    expect(seen).toHaveLength(0);
  });

  it("does not take the rest of a refused body for the next request", async () => {
    const hidden = `GET ${SES}/brief HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`;
    const said = raw(head("https://evil.example", `Content-Length: ${hidden.length}`) + hidden);
    await until(() => said.closed);
    expect(said.text.match(/HTTP\/1\.1 \d+/g)).toEqual(["HTTP/1.1 403"]);
    expect(seen).toHaveLength(0);
  });
});

describe("streams, and agents that are slow or gone", () => {
  it("passes on each event as it comes, and lets go of the agent when the browser leaves", async () => {
    let hungUp = false;
    let say: (text: string) => void = () => {};
    agent = (_, res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("retry: 3000\n\n");
      say = (text) => res.write(text);
      res.on("close", () => {
        hungUp = true;
      });
    };
    const leave = new AbortController();
    const res = await fetch(`${own()}${SES}/stream?after=3`, { signal: leave.signal });
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(seen[0]?.headers.accept).toBe("text/event-stream");
    expect(seen[0]?.url).toBe("/v1/compass/sessions/ses_01ABC/stream?after=3");
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const next = async () => new TextDecoder().decode((await reader.read()).value);
    expect(await next()).toContain("retry");
    say("id: 4\ndata: {}\n\n");
    expect(await next()).toContain("id: 4");
    expect(hungUp).toBe(false);
    leave.abort();
    await until(() => hungUp);
  });

  it("lets a turn go on when the person leaves in the middle of it", async () => {
    let hungUp = false;
    let finish = () => {};
    agent = (_, res) => {
      res.on("close", () => {
        hungUp = !res.writableFinished;
      });
      finish = () => json(res, 200, { accepted: true });
    };
    const leave = new AbortController();
    const asked = fetch(`${own()}${SES}/events`, {
      method: "POST",
      headers: { origin: own(), "content-type": "application/json" },
      body: JSON.stringify(SAY),
      signal: leave.signal,
    }).catch(() => null);
    await until(() => seen.length === 1);
    leave.abort();
    await asked;
    await pause(80);
    expect(hungUp).toBe(false);
    finish();
    await pause(80);
    expect(hungUp).toBe(false);
    // and the proxy is as before
    agent = (_, res) => json(res, 200, { ok: true });
    expect((await ask(SES)).status).toBe(200);
  });

  it("an answer that breaks off in the middle breaks off for the browser too", async () => {
    agent = (_, res) => {
      res.writeHead(200, { "content-type": "application/json", "content-length": "100" });
      res.write('{"items": [');
      setTimeout(() => res.destroy(), 20);
    };
    await expect(ask(SES)).rejects.toThrow();
  });

  it("says plainly that an agent is not there", async () => {
    ports.compass = dead;
    const got = await ask(SES);
    expect([got.status, got.data.code]).toEqual([502, "agent_down"]);
    expect(got.text).not.toContain(String(dead));
  });

  it("asks each agent whether it is there, and does not wait long for the answer", async () => {
    agent = ({ url }, res) =>
      url === "/healthz"
        ? json(res, 200, { status: "ok", token: "secret" })
        : json(res, 200, { mode: "offline_only", ready: false, reasons: ["a key is missing"] });
    expect((await ask("/agents/status")).text).toBe('{"compass":true,"spec":true,"research":false}');
    const nobody = { compass: false, spec: false, research: false };
    agent = (_, res) => json(res, 503, { status: "ok", mode: "x", ready: true });
    expect((await ask("/agents/status")).data).toEqual(nobody);
    // one byte now and then would keep a connection alive for ever
    agent = (_, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      const drip = setInterval(() => res.write(" "), 100);
      res.on("close", () => clearInterval(drip));
    };
    const since = Date.now();
    expect((await ask("/agents/status")).data).toEqual(nobody);
    expect(Date.now() - since).toBeLessThan(3000);
    Object.assign(ports, { compass: dead, spec: dead, research: dead });
    expect((await ask("/agents/status")).data).toEqual(nobody);
  });
});

describe("starting a run from an approved Brief", () => {
  const approval = { session: "ses_01ABC", version: 11, hash: HASH };
  // read and written again, 1.0 would be 1 and the long number another one
  const written = '"weight": 1.0, "id": 12345678901234567890, "name": "Caf\\u00e9"';
  const exported = (more: Record<string, unknown> = {}) => {
    const head = { brief_version: 11, brief_hash: HASH, approved_baseline: { version: 11, hash: HASH } };
    return `{"export": ${JSON.stringify({ ...head, ...more })}, "brief": {${written}}}`;
  };
  let document = "";
  let mode = "offline_only";
  beforeEach(() => {
    document = exported();
    mode = "offline_only";
    agent = ({ method, url }, res) => {
      if (url.endsWith("/export")) return json(res, 200, document);
      if (url === "/api/health") return json(res, 200, { mode });
      if (url === "/api/inputs/upload") return json(res, 201, { id: "input-1" });
      if (method === "POST" && url === "/api/runs") return json(res, 202, { run_id: "run_01XYZ" });
      if (method === "POST" && url === "/v1/research/runs") return json(res, 201, { run_id: "rrn_01XYZ" });
      json(res, 404, {});
    };
  });
  const sent = (path: string) =>
    seen.find((s) => s.method === "POST" && s.url === path)?.body.toString() ?? "";
  const sha = (text: string) => createHash("sha256").update(text).digest("hex");

  it("carries the document from Compass to Spec byte for byte", async () => {
    const got = await post("/agents/spec/runs", approval);
    expect([got.status, got.text]).toEqual([200, '{"run_id":"run_01XYZ","research":false}']);
    expect(sha(sent("/api/inputs/upload"))).toBe(sha(document));
    expect(JSON.parse(sent("/api/runs"))).toEqual({ compass_id: "input-1", offline: true });
  });

  it("carries it to Research byte for byte", async () => {
    const got = await post("/agents/research/runs", approval);
    expect([got.status, got.data]).toEqual([200, { run_id: "rrn_01XYZ" }]);
    expect(sent("/v1/research/runs")).toBe(`{"brief_export":${document}}`);
    expect(sent("/v1/research/runs")).toContain(written);
  });

  it("follows research about this Brief that is already going on", async () => {
    let said: [number, object] = [409, { code: "run_active", message: "x", run_id: "rrn_01OLD" }];
    agent = (req, res) => {
      if (req.url?.endsWith("/export")) return json(res, 200, document);
      return json(res, said[0], said[1]);
    };
    const started = async () => {
      const got = await post("/agents/research/runs", approval);
      return [got.status, got.data.run_id ?? got.data.code];
    };
    expect(await started()).toEqual([200, "rrn_01OLD"]);
    said = [409, { code: "run_active", message: "x", run_id: "../session" }];
    expect(await started()).toEqual([502, "agent_down"]);
    said = [409, { code: "not_ready", message: "x", run_id: "rrn_01OLD" }];
    expect(await started()).toEqual([409, "not_ready"]);
  });

  it("leaves it to Spec how it works", async () => {
    mode = "live";
    await post("/agents/spec/runs", approval);
    expect(JSON.parse(sent("/api/runs")).offline).toBe(false);
  });

  it("says what a plan would cost without starting it, and nothing in practice", async () => {
    expect((await post("/agents/spec/cost", approval)).data).toEqual({ live: false });
    expect([sent("/api/preview"), sent("/api/runs")]).toEqual(["", ""]);

    const counted = { low_micros: 1_210_000, high_micros: 2_220_000, minutes_low: 15, minutes_high: 87 };
    const steps = { settle: 4, screen_works: 12 };
    const preview = { estimate: { ...counted, priced: true }, calls_by_step: steps };
    const before = agent;
    agent = (req, res) => (req.url === "/api/preview" ? json(res, 200, preview) : before(req, res));
    mode = "live";
    const got = await post("/agents/spec/cost", approval);
    expect(got.data).toEqual({ live: true, calls: 16, ...counted });
    expect(JSON.parse(sent("/api/preview"))).toEqual({ compass_id: "input-1", offline: false });
    expect(sent("/api/runs")).toBe("");
  });

  const newer = { brief_version: 12, brief_hash: OTHER };
  it.each([
    ["another version", { version: 10 }, exported()],
    ["another hash", { hash: OTHER }, exported()],
    ["a Brief nobody approved", {}, exported({ approved_baseline: null })],
    ["the newest version, which nobody approved", { version: 12, hash: OTHER }, exported(newer)],
    // the approval stands, but the document Compass hands out has been changed since
    ["a Brief that was changed after its approval", {}, exported(newer)],
    ["a document whose content is not the approved one", {}, exported({ brief_hash: OTHER })],
    ["a document that says nothing about itself", {}, "{}"],
  ])("does not start from %s", async (_, change, found) => {
    document = found;
    for (const name of ["spec", "research"]) {
      const got = await post(`/agents/${name}/runs`, { ...approval, ...change });
      expect([got.status, got.data.code]).toEqual([409, "not_approved"]);
    }
    expect(seen.every((s) => s.method === "GET")).toBe(true);
  });

  it("wants to know exactly what was approved", async () => {
    for (const change of [{ version: undefined }, { version: "11" }, { hash: "" }, { hash: undefined }])
      expect((await post("/agents/spec/runs", { ...approval, ...change })).status).toBe(400);
    for (const session of [undefined, "", "ses_1/../ses_2", "ses_1?x", "run_1"])
      expect((await post("/agents/spec/runs", { ...approval, session })).status).toBe(404);
    expect((await post("/agents/spec/runs", approval, { "content-type": "text/plain" })).status).toBe(415);
    expect((await post("/agents/spec/runs", approval, { origin: "http://evil.example" })).status).toBe(403);
    expect(seen).toHaveLength(0);
  });

  describe("with the research the person has read", () => {
    const paired = { ...approval, research: "rrn_01RES" };
    let result: { status: number; body: unknown };
    let specKnows: boolean;
    beforeEach(() => {
      result = { status: 200, body: { status: "complete", brief_hash: HASH, items: [] } };
      specKnows = true;
      const usual = agent;
      agent = (req, res) => {
        if (req.url === "/v1/research/runs/rrn_01RES/result") return json(res, result.status, result.body);
        if (req.url === "/api/runs" && !specKnows && JSON.parse(req.body.toString()).research_id)
          return json(res, 404, { error: { code: "not_found", message: "There is no usable Research run" } });
        usual(req, res);
      };
    });
    const orders = () => seen.filter((s) => s.url === "/api/runs").map((s) => JSON.parse(s.body.toString()));

    it.each(["complete", "partial", "skipped"])("gives Spec research that is %s", async (status) => {
      result.body = { status, brief_hash: HASH };
      const got = await post("/agents/spec/runs", paired);
      expect([got.status, got.data]).toEqual([200, { run_id: "run_01XYZ", research: true }]);
      expect(orders()).toEqual([{ compass_id: "input-1", offline: true, research_id: "rrn_01RES" }]);
      // Research wants to know who asks: it only answers about runs of that person
      expect(seen.find((s) => s.url.endsWith("/result"))?.headers["x-user-id"]).toBe("visitor");
    });

    it.each([
      ["about another Brief", { status: 200, body: { status: "complete", brief_hash: OTHER } }],
      ["that names no Brief", { status: 200, body: { status: "complete" } }],
      ["that failed", { status: 200, body: { status: "failed", brief_hash: HASH } }],
      ["that is still at work", { status: 404, body: { detail: "result not committed yet" } }],
    ])("does not pair a plan with research %s", async (_, said) => {
      result = said;
      const got = await post("/agents/spec/runs", paired);
      expect([got.status, got.data.code]).toEqual([409, "research_mismatch"]);
      expect(seen.every((s) => s.method === "GET")).toBe(true);
    });

    it("does not call research wrong that it could not look at", async () => {
      result = { status: 500, body: {} };
      expect((await post("/agents/spec/runs", paired)).data.code).toBe("agent_down");
      result = { status: 200, body: '{"status":"complete","brief_ha' };
      expect((await post("/agents/spec/runs", paired)).data.code).toBe("agent_down");
      ports.research = dead;
      const got = await post("/agents/spec/runs", paired);
      expect([got.status, got.data.code]).toEqual([502, "agent_down"]);
      expect(seen.every((s) => s.method === "GET")).toBe(true);
    });

    it("starts from the Brief alone when Spec cannot see the research, and says so", async () => {
      specKnows = false;
      const got = await post("/agents/spec/runs", paired);
      expect([got.status, got.data]).toEqual([200, { run_id: "run_01XYZ", research: false }]);
      expect(orders()).toEqual([
        { compass_id: "input-1", offline: true, research_id: "rrn_01RES" },
        { compass_id: "input-1", offline: true },
      ]);
    });

    it("takes nothing but the name of a run, and only for Spec", async () => {
      for (const research of [
        "",
        "ses_1",
        "run_",
        "run_1/../run_2",
        "run_1?x=1",
        "/tmp/research.json",
        null,
        7,
        {},
      ])
        expect((await post("/agents/spec/runs", { ...approval, research })).status).toBe(400);
      expect((await post("/agents/research/runs", paired)).status).toBe(400);
      // Spec would also read a file by its path: the page has no way to ask for that
      await post("/agents/spec/runs", {
        ...approval,
        research_id: "run_01EVIL",
        research_path: "/etc/passwd",
      });
      expect(orders()).toEqual([{ compass_id: "input-1", offline: true }]);
    });
  });

  it("says no as the agent says no, without its own words", async () => {
    const usual = agent;
    agent = (req, res) =>
      req.url === "/api/runs"
        ? json(res, 409, { error: { code: "run_active", message: "/Users/somebody/data is busy" } })
        : usual(req, res);
    const got = await post("/agents/spec/runs", approval);
    expect([got.status, got.data.code]).toEqual([409, "run_active"]);
    expect(got.text).not.toContain("somebody");
    agent = (req, res) => (req.url === "/api/runs" ? json(res, 200, { run_id: "../x" }) : usual(req, res));
    expect((await post("/agents/spec/runs", approval)).status).toBe(502);
  });
});

describe("in the dev server", () => {
  it("is only there while developing, and a page says that there is somebody to ask", () => {
    const plugin = agentsProxy();
    expect(plugin.apply).toBe("serve");
    type Use = (req: unknown, res: unknown, next: () => void) => void;
    let use: Use = () => {};
    const hook = plugin.configureServer as unknown as (server: unknown) => void;
    hook({
      middlewares: {
        use: (given: Use) => {
          use = given;
        },
      },
    });
    const headers: Record<string, string> = {};
    let passed = 0;
    const next = () => {
      passed++;
    };
    const res = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    };
    use({ url: "/app.css", headers: { accept: "*/*" } }, res, next);
    expect(headers).toEqual({});
    use({ url: "/", headers: { accept: "text/html,*/*" } }, res, next);
    expect(headers).toEqual({ "Server-Timing": "agents" });
    expect(passed).toBe(2);
  });
});

describe("the second yes of a build book", () => {
  const RUN = "/agents/spec/runs/run_1";
  const change = {
    content_hash: HASH,
    offers: { "OFF-01": true },
    answers: { "CHK-001": "Friday" },
    look: 2,
  };

  it("passes the page of the looks and a drawing, and nothing else of the query", async () => {
    expect((await ask(`${RUN}/views/looks`)).status).toBe(200);
    expect((await ask(`${RUN}/drawings/SCR-001.A.svg?look=2&dark=true`)).status).toBe(200);
    expect(seen.map((s) => s.url)).toEqual([
      "/api/runs/run_1/views/looks",
      "/api/runs/run_1/drawings/SCR-001.A.svg?look=2&dark=true",
    ]);
  });

  it("keeps the kind of a drawing and lets it run nothing", async () => {
    agent = (_, res) => {
      res.writeHead(200, { "content-type": "image/svg+xml" });
      res.end("<svg/>");
    };
    const got = await ask(`${RUN}/drawings/SCR-001.A.svg?look=1`);
    expect(got.headers["content-type"]).toBe("image/svg+xml");
    expect(got.headers["content-security-policy"]).toBe("default-src 'none'; sandbox");
  });

  it.each([
    "/drawings/records.json",
    "/drawings/SCR-001.a.svg",
    "/drawings/SCR-001.A.svg?look=4",
    "/drawings/SCR-001.A.svg?look=1&dark=1",
    "/drawings/SCR-001.A.svg?path=x",
    "/views/progress",
  ])("has no %s", async (path) => {
    expect((await ask(RUN + path)).status).toBe(404);
    expect(seen).toHaveLength(0);
  });

  it("passes a change and a yes with a look", async () => {
    expect((await post(`${RUN}/changes`, change)).status).toBe(200);
    expect((await post(`${RUN}/changes`, { content_hash: HASH, look: 1 })).status).toBe(200);
    expect((await post(`${RUN}/g2`, { decision: "approve", content_hash: HASH, look: 3 })).status).toBe(200);
    expect(JSON.parse(seen[0]?.body.toString() ?? "")).toEqual(change);
  });

  it("passes the question what a change costs, and the way back from one", async () => {
    expect((await post(`${RUN}/changes/preview`, change)).status).toBe(200);
    expect((await post(`${RUN}/take-back`, {})).status).toBe(200);
    expect(seen.map((s) => s.url)).toEqual(["/api/runs/run_1/changes/preview", "/api/runs/run_1/take-back"]);
    expect((await post(`${RUN}/changes/preview`, { ...change, look: 4 })).status).toBe(400);
    expect((await post(`${RUN}/changes/other`, change)).status).toBe(404);
  });

  it.each([
    ["no fingerprint", { ...change, content_hash: undefined }],
    ["a fourth look", { ...change, look: 4 }],
    ["something more", { ...change, rerun: true }],
    ["another number", { ...change, offers: { SCR: true } }],
    ["an offer that is neither", { ...change, offers: { "OFF-01": "yes" } }],
    ["an answer that is too long", { ...change, answers: { "CHK-001": "x".repeat(2001) } }],
    ["answers as a list", { ...change, answers: ["Friday"] }],
  ])("refuses a change with %s", async (_, body) => {
    expect((await post(`${RUN}/changes`, body)).status).toBe(400);
    expect(seen).toHaveLength(0);
  });

  it("refuses a yes with a look there is not, and a change from another site", async () => {
    const yes = { decision: "approve", content_hash: HASH };
    expect((await post(`${RUN}/g2`, { ...yes, look: "1" })).status).toBe(400);
    expect((await post(`${RUN}/changes`, change, { origin: "http://evil.example" })).status).toBe(403);
    expect(seen).toHaveLength(0);
  });
});
