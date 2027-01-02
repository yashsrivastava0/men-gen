/** One picture of one screen in one state, small, counted, and never the same one twice in a row (design 5.3, 6.9). */
import { sha256 } from '../core/index.ts';
import { str } from './lib/args.ts';
import { starts, testsDirOf, within } from './lib/limit.ts';
import { GALLERY, screenOf } from './lib/screens.ts';
import { cap } from './lib/text.ts';
import type { Session, ToolSpec } from './lib/types.ts';
import { shrink } from './read.ts';

const LIST = /^elements: (.*)$/m;

/** A close look at one part lists that part only; a list the worker has in front of it is not sent again (each costs 2,000 tokens in every later turn). */
function shorter(text: string, part: string, s: Session, all: boolean): string {
  const list = LIST.exec(text)?.[1];
  if (!list) return text;
  if (part) {
    const own = list.split(/; (?=kit\.)/).filter((e) => e.startsWith(`kit.${part} `) || e.startsWith(`kit.${part}:`) || e === `kit.${part}`);
    return text.replace(LIST, () => `elements: ${own.join('; ') || 'none of this part with a testID'}`);
  }
  const same = list === s.lastElements;
  s.lastElements = list;
  return same && !all && list.length > 500 ? text.replace(LIST, () => 'elements: the same as in your last look (words_only lists them again)') : text;
}

export const look: ToolSpec = {
  name: 'look',
  description: 'See a screen of the running app: a picture, its elements, measured faults and the console. state is the name of a starting state from your sheet. Screen "__kit" is the gallery of parts; it has no states.',
  parameters: {
    type: 'object',
    properties: {
      screen: { type: 'string', description: 'Screen ID, for example SCR-006; your own screen if left out' },
      state: { type: 'string', description: 'Name of a starting state' },
      device: { type: 'string', enum: ['web-small', 'web-large'], description: 'web-small is the size of a phone' },
      dark: { type: 'boolean' },
      large_text: { type: 'boolean' },
      full_page: { type: 'boolean' },
      part: { type: 'string', description: 'Screen "__kit" only: the name of one part, for a close picture of it' },
      words_only: { type: 'boolean', description: 'true: no picture, only the elements and measures' },
    },
  },
  // no phone can be attached to a build yet; a worker who asks for one gets the browser of that size, and the answer says so
  prepare: (input) => (input.device === 'phone' ? { ...input, device: 'web-small' } : input),
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const model = await s.deps.models.load(s.copy);
    const screen = screenOf(s, model, input.screen);
    const { max, max_side_px } = s.deps.config.settings.pictures;
    const full = s.pictures >= max;
    const words = input.words_only === true || full;
    const device = (str(input.device) || 'web-small') as 'web-small' | 'web-large';
    const state = screen === GALLERY ? '' : str(input.state);
    const part = screen === GALLERY ? str(input.part) : '';
    const seen = await within(900_000, call.signal, (signal) => s.deps.trials.look({
      task: s.deps.state.task(s.taskId), model, testsDir: testsDirOf(s), appDir: s.copy, screen, device,
      ...(state ? { state } : {}), ...(part ? { element: `kit.${part}` } : {}), dark: input.dark === true, large_text: input.large_text === true,
      full_page: input.full_page === true, words_only: words, signal,
    }));
    if (seen.shot) s.lastShot = seen.shot;
    const extra = seen.problems.filter((p) => !seen.text.includes(p.message)).map((p) => `\nproblem: ${p.message}`).join('');
    let text = starts('look', shorter(seen.text, part, s, input.words_only === true), seen.ok ? 'pass' : seen.problems.length ? 'fail' : 'did-not-run') + extra;
    if (full && input.words_only !== true) text += `\nNo picture: you have seen ${max}, the most for one conversation.`;
    const image = part ? seen.element?.picture : seen.picture?.base64;
    if (!image || words) return { text: await cap(s, text) };
    const hash = sha256(image);
    if (hash === s.lastPicture) return { text: await cap(s, `${text}\npicture: same as before`) };
    s.lastPicture = hash;
    s.pictures += 1;
    const { mime, base64 } = await shrink(Buffer.from(image, 'base64'), max_side_px);
    return { text: await cap(s, text), pictures: [{ mime, base64 }] };
  },
};
