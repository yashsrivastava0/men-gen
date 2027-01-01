/** Vendor errors as the vendors word them, and what the harness does about each. */
import { describe, expect, it } from 'vitest';
import type { VendorProblem } from '../../../src/contracts/index.ts';
import { oneModelOnly, otherModelHelps, plainWords, sortProblem, waitMs } from '../../../src/models/sort.ts';
import { retryDelayIn } from '../../../src/models/stream.ts';

const retry = { per_request: 5, first_wait_s: 1, max_wait_s: 600 };
const gemini = (quota: string): string => JSON.stringify({ error: {
  code: 429,
  message: 'You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits.',
  status: 'RESOURCE_EXHAUSTED',
  details: [
    { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_input_token_count', quotaId: quota }] },
    { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '34s' },
  ],
} });
const GROQ_MINUTE = '429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-120b` in organization `org_x` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 6100, Requested 4000. Please try again in 15.75s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}';
const GROQ_TOO_BIG = '413 {"error":{"message":"Request too large for model `openai/gpt-oss-120b` in organization `org_x` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Requested 61432, please reduce your message size and try again. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}';
const GROQ_BAD_CALL = '400 {"error":{"message":"Failed to call a function. Please adjust your prompt. See \'failed_generation\' for more details.","type":"invalid_request_error","code":"tool_use_failed","failed_generation":"<function=read{\\"path\\": "}}';

const CASES: [string, string, VendorProblem][] = [
  ['Gemini, the minute is full (it speaks of billing)', gemini('GenerateContentInputTokensPerModelPerMinute-FreeTier'), 'try_again'],
  ['Gemini, the day is full', gemini('GenerateRequestsPerDayPerProjectPerModel-FreeTier'), 'billing'],
  ['Groq, the minute is full (it links to billing)', GROQ_MINUTE, 'try_again'],
  ['Groq, one request is larger than a minute allows', GROQ_TOO_BIG, 'billing'],
  ['Groq, a tool call it could not read', GROQ_BAD_CALL, 'try_again'],
  ['Gemini, a tool call it could not read', 'Provider stopped with: MALFORMED_FUNCTION_CALL', 'try_again'],
  ['OpenRouter, the free day is full', '429 {"error":{"message":"Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day","code":429}}', 'billing'],
  ['OpenRouter, the free model is busy', '429 Provider returned error\nqwen/qwen3-coder:free is temporarily rate-limited upstream. Please retry shortly, or add your own key to accumulate your rate limits', 'try_again'],
  ['OpenRouter, no credit', '402 {"error":{"message":"This request requires more credits, or fewer max_tokens.","code":402}}', 'billing'],
  ['Anthropic, no credit', '400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits."}}', 'billing'],
  ['Anthropic, rate limit', '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your organization\'s rate limit of 400,000 input tokens per minute."}}', 'try_again'],
  ['Anthropic, busy', '529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}', 'try_again'],
  ['OpenAI, no money', '429 You exceeded your current quota, please check your plan and billing details. insufficient_quota', 'billing'],
  ['a wrong key', '401 {"error":{"type":"authentication_error","message":"invalid x-api-key"}}', 'key'],
  ['Meta, no credit', 'meta API error (402): 402 status code (no body)', 'billing'],
  ['Meta, whose request is it', 'meta API error (400): 400 Missing required parameter: safety_identifier', 'key'],
  ['Meta, traffic that rose too fast', 'meta API error (429): 429 Too many requests [retry after 60000 ms]', 'try_again'],
  ['too long', '400 {"error":{"message":"prompt is too long: 1000001 tokens > 1000000 maximum"}}', 'too_long'],
  ['Gemini blocks the words', 'Provider stopped with: BLOCKLIST', 'refused'],
];

describe('vendor errors', () => {
  it.each(CASES)('%s', (_name, errorMessage, problem) => {
    expect(sortProblem({ stopReason: 'error', errorMessage })).toBe(problem);
  });

  it('reads how long the vendor asks to wait, and waits that long', () => {
    expect(retryDelayIn(gemini('PerMinute'))).toBe(34_000);
    expect(retryDelayIn(GROQ_MINUTE)).toBe(15_750);
    expect(retryDelayIn('Please try again in 1m7.5s.')).toBe(67_500);
    expect(retryDelayIn('try again in 850ms')).toBe(850);
    expect(retryDelayIn('try again in 2m')).toBe(120_000);
    expect(retryDelayIn('please try again later')).toBeNull();
    expect(waitMs('try_again', 1, `${gemini('PerMinute')} [retry after 34000 ms]`, retry, 0.5)).toBe(34_000);
  });
});

describe('an allowance that belongs to one model', () => {
  it('is told apart from one of the whole account', () => {
    expect(oneModelOnly(gemini('GenerateRequestsPerDayPerProjectPerModel-FreeTier'))).toBe(true);
    expect(oneModelOnly('429 Quota exceeded for metric: x_free_tier_requests, limit: 20, model: some-model')).toBe(true);
    expect(oneModelOnly('402 This request requires more credits')).toBe(false);
    expect(oneModelOnly('429 Rate limit exceeded: free-models-per-day. Add 10 credits')).toBe(false);
  });
});

describe('what another model of the same vendor can help with', () => {
  it('a model that is busy, unwell or refuses; not the connection, the key or the account', () => {
    const helps = (text: string): boolean => otherModelHelps(sortProblem({ stopReason: 'error', errorMessage: text }), text);
    expect(['429 rate limit', '503 unavailable', 'error busy: m has only answered with errors for 10 minutes.', 'The model refused to complete the request'].map(helps)).toEqual([true, true, true, true]);
    expect(['error outage: no answer', 'Connection error. (ECONNRESET)', '401 no', '402 no', 'error budget: x'].map(helps)).toEqual([false, false, false, false, false]);
  });
});

describe('what a person is told', () => {
  const told = (text: string): string | null => plainWords(sortProblem({ stopReason: 'error', errorMessage: text }), text);
  it.each([
    ['meta API error (402): 402 status code (no body)', /no credit left.*Add credit there, then resume/],
    ['meta API error (400): 400 Missing required parameter: safety_identifier', /safety identifier.*nothing personal.*account/],
    ['meta API error (429): 429 Too many requests [retry after 60000 ms]', /too busy.*Wait a few minutes, then resume/],
    ['401 invalid_api_key', /did not accept the key/],
  ])('%s', (text, words) => expect(told(text)).toMatch(words));
  it('our own limits and errors without better words keep their own', () => {
    expect(['error total: 5 of 5 is spent', 'error budget: x', 'Connection error. (ECONNRESET)', '400 unknown field'].map(told)).toEqual([null, null, null, null]);
  });
});
