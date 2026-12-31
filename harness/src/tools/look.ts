/** One picture of one screen in one state, small, counted, and never the same one twice in a row (design 5.3, 6.9). */
import { sha256 } from '../core/index.ts';
import { str } from './lib/args.ts';
import { starts, testsDirOf, within } from './lib/limit.ts';
import { GALLERY, screenOf } from './lib/screens.ts';
import { cap } from './lib/text.ts';
import type { ToolSpec } from './lib/types.ts';
import { shrink } from './read.ts';

export const look: ToolSpec = {
  name: 'look',
  description: 'See a screen of the running app: a picture, its elements, measured faults and the console. state is the name of a starting state from your sheet. Screen "__kit" is the gallery of parts; it has no states.',
  parameters: {
    type: 'object',
    properties: {
      screen: { type: 'string', description: 'Screen ID, for example SCR-006; your own screen if left out' },
      state: { type: 'string', description: 'Name of a starting state' },
      device: { type: 'string', enum: ['web-small', 'web-large', 'phone'] },
      dark: { type: 'boolean' },
      large_text: { type: 'boolean' },
      full_page: { type: 'boolean' },
      part: { type: 'string', description: 'Screen "__kit" only: the name of one part, for a close picture of it' },
      words_only: { type: 'boolean', description: 'true: no picture, only the elements and measures' },
    },
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const model = await s.deps.models.load(s.copy);
    const screen = screenOf(s, model, input.screen);
    const { max, max_side_px } = s.deps.config.settings.pictures;
    const full = s.pictures >= max;
    const words = input.words_only === true || full;
    const device = (str(input.device) || 'web-small') as 'web-small' | 'web-large' | 'phone';
    const state = screen === GALLERY ? '' : str(input.state);
    const part = screen === GALLERY ? str(input.part) : '';
    const seen = await within(900_000, call.signal, (signal) => s.deps.trials.look({
      task: s.deps.state.task(s.taskId), model, testsDir: testsDirOf(s), appDir: s.copy, screen, device,
      ...(state ? { state } : {}), ...(part ? { element: `kit.${part}` } : {}), dark: input.dark === true, large_text: input.large_text === true,
      full_page: input.full_page === true, words_only: words, signal,
    }));
    if (seen.shot) s.lastShot = seen.shot;
    const extra = seen.problems.filter((p) => !seen.text.includes(p.message)).map((p) => `\nproblem: ${p.message}`).join('');
    let text = starts('look', seen.text, seen.ok ? 'pass' : seen.problems.length ? 'fail' : 'did-not-run') + extra;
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
