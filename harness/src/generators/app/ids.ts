/** Test IDs of every screen (design 7.12): root, parts, inputs, buttons, their failures and "done", moments. */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { block, file, fileName, ordered, sortedKeys } from '../shared/text.ts';
import { imports } from './code.ts';
import { screensInOrder } from './places.ts';

/** `SCR-006.done` whether the model's key is `done` or already the full ID. */
export function fullId(owner: string, key: string): string {
  return key === owner || key.startsWith(`${owner}.`) || /^SCR-[A-Z]?\d+\./.test(key) ? key : `${owner}.${key}`;
}

export interface ScreenIds { root: string; parts: string[]; inputs: string[]; actions: string[]; messages: string[]; moments: string[] }

export function idsOf(screen: ScreenModel): ScreenIds {
  const full = (keys: string[]) => keys.map((key) => fullId(screen.id, key));
  const actions = ordered(screen.actions, screen.order.actions);
  return {
    root: screen.id,
    parts: full(ordered(screen.parts, screen.order.parts)),
    inputs: full(ordered(screen.inputs, screen.order.inputs)),
    actions: full(actions),
    messages: [...new Set([...full(ordered(screen.inputs, screen.order.inputs)).map((input) => `${input}.error`), ...actions.flatMap((key) => messagesOf(screen, key))])],
    moments: sortedKeys(screen.moments).map((key) => (/^SCR-[A-Z]?\d+\./.test(key) ? key : `${screen.id}.m.${key.replace(/^m\./, '')}`)),
  };
}

/** What may appear after a press: each reason a grey button gives, each named failure, and how the call can end. */
function messagesOf(screen: ScreenModel, key: string): string[] {
  const record = screen.actions[key]!;
  const action = fullId(screen.id, key);
  return [
    ...record.works_when.map((_reason, i) => `${action}.not_${i + 1}`),
    ...sortedKeys(record.failures).map((failure) => fullId(action, failure)),
    ...(record.call ? ['failed', 'answer_lost', 'no_internet'].map((end) => `${action}.${end}`) : []),
    `${action}.done`,
  ];
}

export function idFiles(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  const screens = screensInOrder(model);
  const constant = (id: string) => id.replace(/[^A-Za-z0-9]+/g, '_');
  for (const screen of screens) {
    out.set(`shared/generated/ids/${fileName(screen.id)}.ts`, file([`export const ${constant(screen.id)} = ${block(idsOf(screen))} as const;`]));
  }
  out.set('shared/generated/ids/index.ts', file([
    ...screens.map((screen) => imports(`{ ${constant(screen.id)} }`, `./${fileName(screen.id)}`)),
    '',
    'export const ids = {',
    ...screens.map((screen) => `  '${fileName(screen.id)}': ${constant(screen.id)},`),
    '} as const;',
    '',
    'type Ids = (typeof ids)[keyof typeof ids];',
    '/** Every ID a screen may give to `testID`. A repeated item adds its own: `tid(id, item.id)`. */',
    "export type ElementId = Ids['root'] | Ids['parts' | 'inputs' | 'actions' | 'messages' | 'moments'][number];",
  ]));
  return out;
}
