/**
 * Phase 0 for models, R1 to R6 (design 2.4). Real calls only in live mode; without them the answer is did-not-run.
 * A busy vendor is asked again, as in a build. A model that is only ever a backup warns and never stops the start:
 * the owner's other keys add backups, and one busy vendor must not stop a build whose own models answer.
 */
import { crc32, deflateSync } from 'node:zlib';
import type { CallIdentity, Clock, HarnessConfig, IntakeItem, JobName, ModelPort, Picture, ResolvedModel } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import { askOnce } from './ask.ts';
import { noKeyHelp } from './vendors.ts';

const TRIES = 3; // of a model that a job works with; a backup is asked once
const MOST_WAIT_MS = 60_000; // a vendor that asks for more is not worth waiting for at the start

const ANSWER = { name: 'answer', description: 'Gives the answer.', parameters: { type: 'object', properties: { word: { type: 'string' } }, required: ['word'] } };

export async function probeModels(port: Pick<ModelPort, 'resolve' | 'streamFor' | 'sort' | 'waitBeforeRetry' | 'plainWords'>, clock: Pick<Clock, 'sleep'>, config: HarnessConfig, build: string, jobs: JobName[]): Promise<IntakeItem[]> {
  const items: IntakeItem[] = [];
  const models = new Map<string, { model: ResolvedModel; looks: boolean; main: boolean }>();
  for (const job of jobs) {
    for (const backup of [false, true]) {
      try {
        const model = port.resolve(job, { backup });
        const looks = model.pictures === 'required';
        if (looks && !model.record.pictures.input) items.push({ id: 'R4', level: 'block', verdict: 'fail', say: `The job ${job} must see pictures, but ${model.record.id} cannot.`, do: 'Choose a model with picture input in config/settings.yaml.' });
        const key = `${model.record.id}|${model.level}`;
        models.set(key, { model, looks: looks || (models.get(key)?.looks ?? false), main: !backup || (models.get(key)?.main ?? false) });
      } catch (error) {
        items.push({ id: 'R1', level: 'block', verdict: 'fail', say: messageOf(error), do: 'Correct config/settings.yaml or config/models.yaml.' });
      }
    }
  }
  if (!items.some((i) => i.id === 'R1')) items.push({ id: 'R1', level: 'block', verdict: 'pass', say: 'Every job and its backup has a model record with window, largest answer and price.' });
  if (!config.live) {
    items.push({ id: 'R2', level: 'info', verdict: 'did-not-run', say: 'Practice mode: no real model was called, so R2 to R6 did not run.' });
    return items;
  }
  const keys = config.keys as Record<string, boolean>;
  if (![...models.values()].some(({ model }) => keys[model.record.vendor])) {
    items.push({ id: 'R2', level: 'block', verdict: 'fail', say: 'No AI key is set for any model of this build, so no model can be asked.', do: noKeyHelp(config.models, config.choices) });
    return items;
  }
  // the models side by side: one after the other a start waited half a minute for them (seen live 2027-01-02)
  const each = await Promise.all([...models.values()].map(async ({ model, looks, main }): Promise<IntakeItem[]> => {
    const items: IntakeItem[] = [];
    const { record } = model;
    const small = { ...model, output: Math.min(model.output, 4000) };
    const who: CallIdentity = { build, phase: '0', job: model.job, role: null, task: null, conversation: `probe-${record.id}`, group: null, priority: 0 };
    const level = main ? 'block' : 'warn';
    const name = main ? record.id : `${record.id}, a backup model,`;
    const tried = async (prompt: Parameters<typeof askOnce>[3], tools?: Parameters<typeof askOnce>[4]) => {
      for (let attempt = 1; ; attempt += 1) {
        const reply = await askOnce(port, small, who, prompt, tools);
        if (reply.stopReason !== 'error' || !main || attempt >= TRIES) return reply;
        const wait = port.waitBeforeRetry(port.sort(reply), attempt, reply.errorMessage ?? '');
        if (wait === null || wait > MOST_WAIT_MS) return reply;
        await clock.sleep(wait);
      }
    };
    const silent = (id: string, reply: Awaited<ReturnType<typeof tried>>): IntakeItem => ({
      id, level, verdict: 'fail', say: `${name} does not answer: ${reply.errorMessage ?? 'no reason given'}`,
      do: !main ? 'The build works without this backup.' : port.sort(reply) === 'try_again' ? 'This vendor is busy. Try again in a few minutes.' : port.plainWords?.(port.sort(reply), reply.errorMessage ?? '') ?? 'Check the key and the credit of this vendor.',
    });
    // Long enough to be cached: the smallest cached size differs by vendor.
    const system = `You answer in one word.\n${'This line only fills the cache test. '.repeat(Math.ceil(record.cache.min_tokens / 6))}`;
    const first = await tried(looks ? { system, user: 'Which colour is the square in the picture? One word.', pictures: [redSquare()] } : { system, user: 'Say yes.' });
    if (first.stopReason === 'error') {
      items.push(silent('R2', first));
      return items;
    }
    items.push({ id: 'R2', level, verdict: 'pass', say: `${record.id} answers.` });
    if (looks) {
      const saw = first.content.some((c) => c.type === 'text' && /red/i.test(c.text));
      items.push({ id: 'R4', level, verdict: saw ? 'pass' : 'fail', say: saw ? `${record.id} reads pictures.` : `${name} did not see the red square in the test picture.` });
    }
    items.push({ id: 'R5', level: 'warn', verdict: 'pass', say: `${record.id} accepts the level ${model.level}${first.providerThinkingLevel ? ` and used ${first.providerThinkingLevel}` : ''}.` });
    const second = await tried({ system, user: 'Say no.' });
    if (second.stopReason === 'error') items.push({ id: 'R6', level: 'warn', verdict: 'did-not-run', say: `The cache of ${record.id} was not tried: no answer.` });
    else items.push({ id: 'R6', level: 'warn', verdict: second.usage.cacheRead > 0 ? 'pass' : 'fail', say: second.usage.cacheRead > 0 ? `${record.id} reads its cache.` : `${record.id} did not read its cache on the second call; the build will cost more.` });
    const third = await tried({ system, user: 'Call the tool `answer` with word "ready".' }, [ANSWER]);
    if (third.stopReason === 'error') {
      items.push(silent('R3', third));
      return items;
    }
    const called = third.content.some((c) => c.type === 'toolCall' && c.name === 'answer' && typeof c.arguments['word'] === 'string');
    items.push({ id: 'R3', level, verdict: called ? 'pass' : 'fail', say: called ? `${record.id} calls tools.` : `${name} did not call the test tool as its schema says.` });
    return items;
  }));
  return [...items, ...each.flat()];
}

const SIDE = 256; // at 32 a model that reads screenshots well called it white (seen live 2027-01-02)
/** A red picture, made here so that no file is needed. */
export function redSquare(): Picture {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(SIDE, 0);
  head.writeUInt32BE(SIDE, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array.from({ length: SIDE }, () => Buffer.from([220, 0, 0])))]);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: SIDE }, () => row)))), chunk('IEND', Buffer.alloc(0)),
  ]);
  return { mime: 'image/png', base64: png.toString('base64') };
}
