/** The only file that knows vendor names. Keys are read from the environment here and nowhere else, and never logged. */
import { anthropicMessagesApi } from '@earendil-works/pi-ai/api/anthropic-messages.lazy';
import { googleGenerativeAIApi } from '@earendil-works/pi-ai/api/google-generative-ai.lazy';
import { openAIResponsesApi } from '@earendil-works/pi-ai/api/openai-responses.lazy';
import { ANTHROPIC_MODELS } from '@earendil-works/pi-ai/providers/anthropic.models';
import { GOOGLE_MODELS } from '@earendil-works/pi-ai/providers/google.models';
import { OPENAI_MODELS } from '@earendil-works/pi-ai/providers/openai.models';
import type { Api, Model, ProviderStreams } from '@earendil-works/pi-ai';
import type { ModelRecord } from '../contracts/index.ts';
import { HarnessError, rememberSecret } from '../core/index.ts';

interface Vendor { api: string; baseUrl: string; keys: string[]; catalog: Record<string, unknown>; streams: () => ProviderStreams }

const VENDORS: Record<string, Vendor> = {
  anthropic: { api: 'anthropic-messages', baseUrl: 'https://api.anthropic.com', keys: ['ANTHROPIC_API_KEY'], catalog: ANTHROPIC_MODELS, streams: () => anthropicMessagesApi() as ProviderStreams },
  openai: { api: 'openai-responses', baseUrl: 'https://api.openai.com/v1', keys: ['OPENAI_API_KEY'], catalog: OPENAI_MODELS, streams: () => openAIResponsesApi() as ProviderStreams },
  google: { api: 'google-generative-ai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', keys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], catalog: GOOGLE_MODELS, streams: () => googleGenerativeAIApi() as ProviderStreams },
};

function vendorOf(record: ModelRecord): Vendor {
  const vendor = VENDORS[record.vendor];
  if (!vendor) throw new HarnessError('config', `config/models.yaml: ${record.id} names the vendor ${record.vendor}, which src/models/vendors.ts does not know. Known: ${Object.keys(VENDORS).join(', ')}.`);
  return vendor;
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
  throw new HarnessError('key', `No key for the model ${record.id}: set ${vendorOf(record).keys[0]} in .env.`);
}
