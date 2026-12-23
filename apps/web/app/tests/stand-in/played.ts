import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export type Json = Record<string, unknown>;

export const HOST = "127.0.0.1";

/** What the agents answered in practice runs, kept for this. */
const ANSWERS = new URL("../../../../../docs/frontend/handoff-2026-12-23/agent-answers/", import.meta.url);
export const savedAnswer = <T = Json>(path: string, from: URL = ANSWERS): T => {
  const kept = JSON.parse(readFileSync(new URL(`${path}.json`, from), "utf8")) as T | { body: T };
  // some were saved together with their status
  return typeof kept === "object" && kept !== null && "body" in kept ? kept.body : (kept as T);
};

export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface Answer {
  status: number;
  body: unknown;
}
export const ok = (body: unknown, status = 200): Answer => ({ status, body });
export const NOT_FOUND: Answer = { status: 404, body: { code: "not_found", message: "No such thing." } };

/** What an agent says by itself, in order and for everyone who listens. */
export class Feed {
  private said: { seq: number; type: string; data: unknown }[] = [];
  private listeners = new Set<ServerResponse>();
  /** After such an event the agent closes the stream. */
  private ends: (type: string) => boolean;

  constructor(ends: (type: string) => boolean = () => false) {
    this.ends = ends;
  }

  get last(): number {
    return this.said.at(-1)?.seq ?? 0;
  }

  say(seq: number, type: string, data: unknown): void {
    const event = { seq, type, data };
    this.said.push(event);
    for (const res of this.listeners) this.send(res, event);
  }

  listen(res: ServerResponse, after: number): void {
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.flushHeaders();
    this.listeners.add(res);
    res.on("close", () => this.listeners.delete(res));
    for (const event of this.said) if (event.seq > after && !res.writableEnded) this.send(res, event);
  }

  private send(res: ServerResponse, { seq, type, data }: (typeof this.said)[number]): void {
    res.write(`id: ${seq}\nevent: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    if (!this.ends(type)) return;
    this.listeners.delete(res);
    res.end();
  }

  /** The connection breaks in the middle of an event. */
  cut(): void {
    for (const res of this.listeners) res.write('id: 9999\ndata: {"half', () => res.destroy());
    this.listeners.clear();
  }
}

/** One agent that plays what was saved. It has the addresses of the real one and a server of its own. */
export abstract class Played {
  /** It does not answer at all, like a program that has stopped. */
  private away = false;
  private server: Server | null = null;
  port = 0;
  /** Everything the page asked it to do, as it arrived. */
  readonly asked: { path: string; body: Json }[] = [];

  abstract answer(method: string, path: string, body: Json, query: URLSearchParams): Promise<Answer> | Answer;
  /** The stream at this address, if there is one. */
  abstract feed(path: string): Feed | null;
  protected abstract feeds(): Iterable<Feed>;

  /** How often the page did this. */
  times = (path: RegExp): number => this.asked.filter((a) => path.test(a.path)).length;

  goAway(): void {
    this.away = true;
    this.cut();
  }
  comeBack(): void {
    this.away = false;
  }
  cut(): void {
    for (const feed of this.feeds()) feed.cut();
  }

  async start(): Promise<void> {
    this.server = createServer((req, res) => {
      void this.reply(req, res).catch((error: unknown) => {
        // a mistake in here must not look like a mistake of the page
        console.error("stand-in:", error);
        res.destroy();
      });
    });
    this.port = await listening(this.server);
  }
  async stop(): Promise<void> {
    this.away = true;
    await closed(this.server);
  }

  private async reply(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (this.away) return void req.socket.destroy();
    const { pathname, searchParams } = new URL(req.url ?? "/", "http://agent");
    const { method = "GET" } = req;
    const feed = method === "GET" ? this.feed(pathname) : null;
    if (feed) return feed.listen(res, Number(searchParams.get("after") ?? 0));
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);
    const sent = Buffer.concat(parts).toString("utf8");
    const body = sent ? (JSON.parse(sent) as Json) : {};
    if (method === "POST") this.asked.push({ path: pathname, body });
    const { status, body: answer } = await this.answer(method, pathname, body, searchParams);
    // it went away while it was thinking
    if (this.away) return void req.socket.destroy();
    const isText = typeof answer === "string";
    res.writeHead(status, { "Content-Type": isText ? "text/plain; charset=utf-8" : "application/json" });
    res.end(isText ? answer : JSON.stringify(answer));
  }
}

/** Starts to listen on a port that is free, and says which. */
export const listening = (server: Server): Promise<number> =>
  new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, HOST, () => resolve((server.address() as AddressInfo).port));
  });

export const closed = (server: Server | null): Promise<void> =>
  new Promise((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
    server.closeAllConnections();
  });
