/** Vendor error -> our name, by the code inside the error, never by the HTTP status alone (design 6.12). */
import type { VendorProblem } from '../contracts/index.ts';

const has = (text: string, ...parts: RegExp[]): boolean => parts.some((p) => p.test(text));

/** A limit a little waiting lifts. Vendors word it with "quota" and "billing" too, so these are read before money. */
const RATE = [/rate.?limit|too many requests|slow_down|resource_?exhausted/i, /(?<![\w.])429(?!\w)/];
/** Words that are only ever said about money: no waiting helps. */
const MONEY = [/enforced_spend_limit_reached/i, /specified API usage limits/i, /credit balance/i, /insufficient.?balance|insufficient.?credits/i, /no balance/i, /requires more credits/i, /(?<![\w.])402(?!\w)/];
/** A free tier's day is used up, or one request is bigger than the free tier takes in a minute: waiting does not help. */
const DONE_FOR_NOW = [/per_?day|per-day|per day|\bRPD\b|\bTPD\b|PerDay/i, /request too large/i];
/** The model wrote a tool call the vendor could not read: the same request usually works the next time. */
const BAD_CALL = [/tool_use_failed|failed_generation|failed to call a function/i, /MALFORMED_FUNCTION_CALL|MALFORMED_RESPONSE|UNEXPECTED_TOOL_CALL|TOO_MANY_TOOL_CALLS/, /stopped with: (OTHER|FINISH_REASON_UNSPECIFIED)\b/];

/** The vendor wants to know, by a random name, whose request it is, or did not take the name it got. */
const SAFETY_ID = /safety_identifier/i;
const BUSY = [...RATE, /slow_down|overloaded/i, /^error busy/, /(?<![\w.])(503|529)(?!\w)/];

export const isBadToolCall = (text: string): boolean => has(text, ...BAD_CALL);

export function sortProblem(message: { stopReason?: string; errorMessage?: string; rawStopReason?: string; provider?: string } | Error): VendorProblem {
  const failed = message instanceof Error ? { errorMessage: message.message } : message;
  if ('stopReason' in failed && failed.stopReason === 'aborted') return 'aborted';
  const text = failed.errorMessage ?? '';
  const raw = 'rawStopReason' in failed ? (failed.rawStopReason ?? '') : '';
  if (has(text, /^error (silent|busy)/)) return 'try_again';
  if (has(text, /^error outage/)) return 'offline';
  if (has(text, /^error budget/)) return 'budget';
  if (has(text, /^error total/)) return 'billing'; // our own total for this vendor: another vendor may still do it
  if (has(text, /^error (key|practice)/)) return 'key'; // both are settled at the terminal, and no other model helps
  if (has(text, /^error (harness|config)/)) return 'bad_request';
  if (has(text, SAFETY_ID)) return 'key'; // the account must settle it: every other request would fail the same way
  if (/refusal|content_filter/.test(raw) || has(text, /refused to complete the request/i, /content_filter|content_policy|"refusal"/i, /stopped with: (sensitive|safety|prohibited|blocklist|spii|recitation|model_armor|image_)/i)) return 'refused';
  if (has(text, /ramp/i)) return 'ramp';
  // Some vendors use this code for tokens a minute, not for money.
  if (has(text, /insufficient_quota/i)) return failed.provider !== undefined && /qwen/i.test(String(failed.provider)) ? 'try_again' : 'billing';
  if (has(text, ...MONEY)) return 'billing';
  if (has(text, ...RATE)) return has(text, ...DONE_FOR_NOW) ? 'billing' : 'try_again';
  if (has(text, ...DONE_FOR_NOW.slice(1))) return 'billing';
  if (has(text, /billing/i)) return 'billing';
  if (isBadToolCall(text)) return 'try_again';
  if (has(text, /authentication_error|permission_error|invalid_api_key|api key not valid|incorrect api key/i, /(?<![\w.])40[13](?!\w)/)) return 'key';
  if (has(text, /model_context_window_exceeded|context_length_exceeded|request_too_large/i, /prompt (is )?too long/i, /exceeds the context window/i, /maximum context length/i, /input token count.*exceeds/i, /(?<![\w.])413(?!\w)/)) return 'too_long';
  if (has(text, /rate.?limit|too many requests|slow_down|overloaded|resource_?exhausted/i, /(?<![\w.])(429|408|409|500|502|503|504|529)(?!\w)/, /api_error|server.?error|internal.?error|unavailable/i, /ended (before|without)|stream was interrupted|terminated|timed? ?out/i, /schema_enforcement_failed/)) return 'try_again';
  if (has(text, /connection|network|fetch failed|socket|ECONN|ENOTFOUND|EAI_AGAIN|EPIPE|ETIMEDOUT/i)) return 'offline';
  return 'bad_request';
}

/** A free tier counts some allowances per model ("20 requests a day for this model"): another model still answers. */
export const oneModelOnly = (message: string): boolean => /PerModel|\bper model\b|limit: *\d+, *model:/i.test(message);

/** Another model of the same vendor may still answer: this one is busy or unwell, or it refused. Not for the key, the account or the connection. */
export const otherModelHelps = (problem: VendorProblem, message: string): boolean =>
  problem === 'refused' || problem === 'try_again' || problem === 'ramp' || (problem === 'billing' && oneModelOnly(message));

/** What a person is told when a vendor's answer stops the work, and what to do. null: nothing better than the error itself. */
export function plainWords(problem: VendorProblem, message: string): string | null {
  if (/^error (total|budget)/.test(message)) return null; // our own limits say it themselves
  if (message.startsWith('error practice: ')) return message.slice('error practice: '.length);
  if (has(message, /model_not_found|requested model was not found/i)) return 'The AI service has no model of this name. Correct the name in config/settings.yaml or config/models.yaml.';
  if (problem === 'billing') return 'The AI service wants to be paid first: the account has no credit left, its billing is not set up, or its free allowance is used up. Add credit there, then resume.';
  if (has(message, SAFETY_ID)) return 'The AI service did not accept the safety identifier of the request (safety_identifier). The harness sends a random one for each build, nothing personal. Look for a notice in the account at the AI service, then resume.';
  if (problem === 'key') return 'The AI service did not accept the key. Check the key in the .env at the top of the repository, then resume.';
  if ((problem === 'try_again' || problem === 'ramp') && has(message, ...BUSY)) return 'The AI service is too busy, or the account sends more than it may in a minute. It was asked again several times. Wait a few minutes, then resume.';
  return null;
}

/**
 * What the server asked for, else 1 s doubling with jitter; four times that for too many requests, a limit that is
 * counted by the minute. null: do not wait, go to the backup or stop.
 */
export function waitMs(problem: VendorProblem, attempt: number, message: string, retry: { per_request: number; first_wait_s: number; max_wait_s: number }, jitter: number): number | null {
  if (problem !== 'try_again' && problem !== 'ramp' && problem !== 'offline') return null;
  if (/^error (outage|busy)/.test(message) || attempt > retry.per_request) return null;
  const asked = /\[retry after (\d+) ms\]/.exec(message)?.[1];
  const wait = asked ? Number(asked) : retry.first_wait_s * 1000 * 2 ** (attempt - 1) * (problem === 'ramp' || has(message, ...RATE) ? 4 : 1) * (0.75 + jitter * 0.5);
  return wait > retry.max_wait_s * 1000 ? null : Math.ceil(wait);
}
