/** The only file that knows vendor names. Keys are read from the environment here and nowhere else, and never logged. */
import { anthropicMessagesApi } from '@earendil-works/pi-ai/api/anthropic-messages.lazy';
import { googleGenerativeAIApi } from '@earendil-works/pi-ai/api/google-generative-ai.lazy';
import { openAICompletionsApi } from '@earendil-works/pi-ai/api/openai-completions.lazy';
import { openAIResponsesApi } from '@earendil-works/pi-ai/api/openai-responses.lazy';
import { ANTHROPIC_MODELS } from '@earendil-works/pi-ai/providers/anthropic.models';
import { GOOGLE_MODELS } from '@earendil-works/pi-ai/providers/google.models';
import { GROQ_MODELS } from '@earendil-works/pi-ai/providers/groq.models';
import { META_MODELS } from '@earendil-works/pi-ai/providers/meta.models';
import { OPENAI_MODELS } from '@earendil-works/pi-ai/providers/openai.models';
import { OPENROUTER_MODELS } from '@earendil-works/pi-ai/providers/openrouter.models';
import type { Api, Model, ProviderStreams } from '@earendil-works/pi-ai';
import type { ModelRecord } from '../contracts/index.ts';
import { HarnessError, rememberSecret, sha256 } from '../core/index.ts';

/** What a web search may do: how many searches, and only on these sites. */
export interface SearchLimits { uses: number; domains: string[] }
/** A vendor's own search, run on its servers: the request to make, and what a stream event says was searched. */
export interface VendorSearch {
  add(payload: unknown, o: SearchLimits): unknown;
  seen(event: unknown): { asked: number; found: number };
}

interface Vendor { api: string; baseUrl: string; keys: string[]; catalog: Record<string, unknown>; streams: () => ProviderStreams; search?: VendorSearch; fix?: (payload: unknown, build?: string) => unknown }

type Payload = { tools?: unknown[] };
interface Event { type?: string; content_block?: { type?: string; name?: string; content?: unknown }; item?: { type?: string; status?: string } }
const withTool = (payload: unknown, tool: object, more: object = {}): unknown => ({ ...(payload as Payload), tools: [...((payload as Payload).tools ?? []), tool], ...more });

// Google's and Meta's search cannot be held to a list of sites, so they have none here.
const SEARCH: Record<string, VendorSearch> = {
  anthropic: {
    add: (payload, o) => withTool(payload, { type: 'web_search_20250305', name: 'web_search', max_uses: o.uses, allowed_domains: o.domains }),
    seen: (event) => {
      const { type, content_block: block } = event as Event;
      if (type !== 'content_block_start') return { asked: 0, found: 0 };
      // a search that failed answers with one object instead of a list
      return { asked: block?.type === 'server_tool_use' && block.name === 'web_search' ? 1 : 0, found: block?.type === 'web_search_tool_result' && Array.isArray(block.content) ? 1 : 0 };
    },
  },
  openai: {
    add: (payload, o) => withTool(payload, { type: 'web_search', filters: { allowed_domains: o.domains } }, { max_tool_calls: o.uses }),
    seen: (event) => {
      const { type, item } = event as Event;
      const one = type === 'response.output_item.done' && item?.type === 'web_search_call';
      return { asked: one ? 1 : 0, found: one && item.status === 'completed' ? 1 : 0 };
    },
  },
};

const VENDORS: Record<string, Vendor> = {
  anthropic: { api: 'anthropic-messages', baseUrl: 'https://api.anthropic.com', keys: ['ANTHROPIC_API_KEY'], catalog: ANTHROPIC_MODELS, streams: () => anthropicMessagesApi() as ProviderStreams, search: SEARCH['anthropic']! },
  openai: { api: 'openai-responses', baseUrl: 'https://api.openai.com/v1', keys: ['OPENAI_API_KEY'], catalog: OPENAI_MODELS, streams: () => openAIResponsesApi() as ProviderStreams, search: SEARCH['openai']! },
  google: { api: 'google-generative-ai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', keys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], catalog: GOOGLE_MODELS, streams: () => googleGenerativeAIApi() as ProviderStreams, fix: signGoogleCalls },
  openrouter: { api: 'openai-completions', baseUrl: 'https://openrouter.ai/api/v1', keys: ['OPENROUTER_API_KEY'], catalog: OPENROUTER_MODELS, streams: () => openAICompletionsApi() as ProviderStreams },
  groq: { api: 'openai-completions', baseUrl: 'https://api.groq.com/openai/v1', keys: ['GROQ_API_KEY'], catalog: GROQ_MODELS, streams: () => openAICompletionsApi() as ProviderStreams },
  // Meta Model API, the Muse models: it speaks OpenAI's Responses shape
  meta: { api: 'openai-responses', baseUrl: 'https://api.meta.ai/v1', keys: ['META_API_KEY'], catalog: META_MODELS, streams: () => openAIResponsesApi() as ProviderStreams, fix: forMeta },
};

/**
 * Google refuses a tool call in the history that has no signature of its own, so a conversation another model began (a
 * backup, or a build resumed with other settings) cannot go on. Google documents this placeholder for that case.
 */
function signGoogleCalls(payload: unknown): unknown {
  const body = payload as { contents?: { role?: string; parts?: Record<string, unknown>[] }[] };
  return {
    ...body,
    contents: body.contents?.map((content) => {
      const first = content.role === 'model' ? content.parts?.find((part) => 'functionCall' in part) : undefined;
      if (!first || first['thoughtSignature']) return content; // only the first call of a turn carries one
      return { ...content, parts: content.parts!.map((part) => (part === first ? { ...part, thoughtSignature: 'skip_thought_signature_validator' } : part)) };
    }),
  };
}

/**
 * Meta may refuse a request that does not say whose it is (400, `safety_identifier`), so every request says it: the
 * build's random ID, hashed. Nothing about a person or the app is in it.
 */
function forMeta(payload: unknown, build?: string): unknown {
  const body = picturesFromTheUser(payload);
  return build ? { ...(body as object), safety_identifier: sha256(build).slice(0, 32) } : body;
}

/**
 * Meta reads pictures in messages of the user only (dev.meta.ai/docs/media-understanding, read 2027-01-01). A tool that
 * shows a picture would be answered blind, so its pictures go into a user message right after the results of that turn.
 */
function picturesFromTheUser(payload: unknown): unknown {
  type Item = { type?: string; output?: unknown };
  const body = payload as { input?: Item[] };
  if (!Array.isArray(body.input)) return payload;
  const input: unknown[] = [];
  let shown: unknown[] = [];
  const show = (): void => {
    if (shown.length) input.push({ role: 'user', content: [{ type: 'input_text', text: 'The pictures of the tool results above, in their order:' }, ...shown] });
    shown = [];
  };
  for (const item of body.input) {
    if (item.type !== 'function_call_output') show();
    const parts = item.type === 'function_call_output' && Array.isArray(item.output) ? (item.output as { type?: string; text?: string }[]) : [];
    const pictures = parts.filter((part) => part.type === 'input_image');
    shown.push(...pictures);
    const text = parts.flatMap((part) => (part.text ? [part.text] : [])).join('\n');
    input.push(pictures.length ? { ...item, output: text || '(the picture follows)' } : item);
  }
  show();
  return { ...body, input };
}

function vendorOf(record: ModelRecord): Vendor {
  const vendor = VENDORS[record.vendor];
  if (!vendor) throw new HarnessError('config', `config/models.yaml: ${record.id} names the vendor ${record.vendor}, which src/models/vendors.ts does not know. Known: ${Object.keys(VENDORS).join(', ')}.`);
  return vendor;
}

/** The variables a vendor's key may stand in; the first is the usual one. */
export const keyNamesOf = (vendor: string): string[] => VENDORS[vendor]?.keys ?? [];
export const vendorNames = (): string[] => Object.keys(VENDORS);
export const searchOf = (vendor: string): VendorSearch | undefined => VENDORS[vendor]?.search;
/** What one vendor needs changed in a request just before it is sent; most need nothing. */
export const fixRequest = (vendor: string, payload: unknown, build?: string): unknown => VENDORS[vendor]?.fix?.(payload, build) ?? payload;

/** What to do when no model has a key. `choices`: the models these settings can pick at all, so nobody is sent for another vendor's key. */
export function noKeyHelp(models: Record<string, ModelRecord>, choices: string[] = Object.keys(models)): string {
  const could = choices.flatMap((id) => models[id] ?? []); // in the order of the lists, so the default vendor is named first
  const paid = could.filter((m) => !m.free); // a vendor that only gives small free models is named when there is nothing else
  const names = [...new Set((paid.length ? paid : could).flatMap((m) => keyNamesOf(m.vendor).slice(0, 1)))];
  return names.length === 1 ? `Put the key in the .env at the top of the repository: ${names[0]}.` : `Put one key in the .env at the top of the repository: ${names.join(' or ')}. One vendor is enough.`;
}

/** Whether the installed library lists the price of our table. Our table is what the money limit uses. */
export function listedPrice(record: ModelRecord): 'same' | 'different' | 'not listed' {
  const cost = (vendorOf(record).catalog[record.id] as Model<Api> | undefined)?.cost;
  if (!cost) return 'not listed';
  const same = (usd: number, micro: number): boolean => Math.round(usd * 1_000_000) === micro;
  return same(cost.input, record.price.input) && same(cost.output, record.price.output) && same(cost.cacheRead, record.price.read) ? 'same' : 'different';
}

/** Starts from Pi's catalog; our record wins where both speak. The vendor may never swap the model by itself (6.10). */
export function piModel(record: ModelRecord): Model<Api> {
  const vendor = vendorOf(record);
  const known = vendor.catalog[record.id] as Model<Api> | undefined;
  return {
    id: record.id, name: record.id, reasoning: true, ...known,
    api: vendor.api, provider: record.vendor, baseUrl: known?.baseUrl ?? vendor.baseUrl,
    input: record.pictures.input ? ['text', 'image'] : ['text'],
    cost: known?.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: record.window, maxTokens: record.max_output,
    compat: { ...known?.compat, supportsMidConvoSystemMessages: record.system_mid_conversation, allowedFallbackModels: [] },
  } as unknown as Model<Api>;
}

export function streamsOf(record: ModelRecord): ProviderStreams {
  return vendorOf(record).streams();
}

export function keyFor(record: ModelRecord, env: Record<string, string | undefined>): string {
  for (const name of vendorOf(record).keys) {
    const value = env[name];
    if (value) {
      rememberSecret(value);
      return value;
    }
  }
  throw new HarnessError('key', `No key for the model ${record.id}: set ${vendorOf(record).keys[0]} in the .env at the top of the repository.`);
}
