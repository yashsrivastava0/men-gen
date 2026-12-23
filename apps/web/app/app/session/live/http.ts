/**
 * One request to our agents. The browser only ever asks its own address (/agents/...): which agent
 * answers, where it runs and how we sign in to it is the server's business (docs/api/website-connection.md).
 */

export type Reply =
  | { ok: true; status: number; data: unknown }
  | {
      ok: false;
      /** 0 when no answer came. */
      status: number;
      code: string;
      /** In plain words, for the page. */
      text: string;
      /** The agent's whole answer, when it gave one. */
      data: unknown;
      /** It may have arrived all the same: look before sending it again. */
      unsure: boolean;
    };

export interface Question {
  body?: unknown;
  form?: FormData;
  /** The answer is a file's text, not JSON. */
  asText?: boolean;
  /** A turn of an agent can take minutes; everything else should not. */
  timeoutMs?: number;
}

export const AGENTS = "/agents";

const SHORT_MS = 20_000;

/** What a person needs to know about a failure. The agents' own messages are written for programmers. */
const WORDS: Record<string, string> = {
  offline: "The connection was lost. Your work is saved; please try again in a moment.",
  too_slow:
    "This takes longer than it should. Your work is saved; the page shows the result when it is there.",
  too_large: "That is too large to send. Please try something shorter or a smaller file.",
  too_many: "That was a lot at once. Please wait a moment and try again.",
  not_found:
    "This project is not there any more on this computer. You can start a new one with the same idea.",
  agent_down: "Mobigen is not answering right now. Your work is saved; please try again in a moment.",
};
const OTHER = "That did not work. Your work is saved; please try again.";

const codeFor = (status: number): string => {
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 413) return "too_large";
  if (status === 429) return "too_many";
  if (status === 504) return "too_slow";
  return status >= 500 ? "agent_down" : "refused";
};

const failed = (status: number, code: string, unsure: boolean, data: unknown = null): Reply => ({
  ok: false,
  status,
  code,
  text: WORDS[code] ?? OTHER,
  data,
  unsure,
});

/** Sends one request, once. Nothing here repeats a request: that is for the caller to decide. */
export async function ask(method: "GET" | "POST", path: string, question: Question = {}): Promise<Reply> {
  const { body, form, asText = false, timeoutMs = SHORT_MS } = question;
  let res: Response;
  let text: string;
  try {
    res = await fetch(AGENTS + path, {
      method,
      headers: {
        Accept: asText ? "text/plain" : "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(form ? { body: form } : body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      credentials: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    text = await res.text();
  } catch (error) {
    const slow = error instanceof DOMException && error.name === "TimeoutError";
    return failed(0, slow ? "too_slow" : "offline", true);
  }
  let data: unknown = null;
  // a plain file server answers any address with the site's own page; that is not an agent
  const type = res.headers.get("content-type") ?? "";
  const json = type.includes("json");
  if (asText && res.ok)
    return type.includes("html")
      ? failed(res.status, "agent_down", false)
      : { ok: true, status: res.status, data: text };
  try {
    if (json && text) data = JSON.parse(text);
  } catch {
    return failed(res.status, "agent_down", true);
  }
  if (res.ok) return json ? { ok: true, status: res.status, data } : failed(res.status, "agent_down", false);
  // the agent said no before it did anything (4xx); after a 5xx we cannot know
  return failed(res.status, codeFor(res.status), res.status >= 500, data);
}

const AGAIN_AFTER_MS = [400, 1500];

/** Reads something. Reading changes nothing, so a failure that may pass is tried again, twice. */
export async function read(path: string, question: Omit<Question, "body" | "form"> = {}): Promise<Reply> {
  let reply = await ask("GET", path, question);
  for (const wait of AGAIN_AFTER_MS) {
    if (reply.ok || (reply.status > 0 && reply.status < 500 && reply.status !== 429)) return reply;
    await new Promise((resolve) => setTimeout(resolve, wait));
    reply = await ask("GET", path, question);
  }
  return reply;
}
