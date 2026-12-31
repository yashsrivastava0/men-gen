/**
 * An addition to a built app (design 2.13), taken in as one normal change. Its files are kept under
 * `state/additions/<change>`; when the change is planned they become named operations, and the change pipeline does the rest.
 */
import { cp, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, AppModelStore, BuildPaths, ChangeRecord, ModelOp, StateStore } from '../../contracts/index.ts';
import { exists, messageOf } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { questionFor, seriousIn } from '../wishes/must-ask.ts';
import { loadPlan, type Reading } from '../wishes/plan-file.ts';
import { LEAVE_IT } from '../wishes/say.ts';
import { chosenLayouts, merge, notCarried, testLines, view, withoutRemoved, type Clash } from './merge.ts';
import { opsBetween, type View } from './ops.ts';

/** what the chat shows as the wish of this change; only this text picks up the waiting files */
export const ADDITION_WISH = 'Add what the new plan brings';
export const KEEP_MINE = 'Keep my changes';
export const USE_PLAN = 'Use the new plan';

export type Read = { hold: string } | { reading: Reading };
export interface Additions {
  /** the waiting files become this change's */
  claim(change: ChangeRecord): Promise<void>;
  has(change: string): Promise<boolean>;
  /** what an addition's change does to the app as it is now; null for a change that is no addition */
  read(change: string, now: AppModel, answer: string | null): Promise<Read | null>;
}
/** The book with all but the last folder, and with all of them: intake does both and runs its checks. */
export interface Books { before: AppModel; after: AppModel; left_out: string[] }
export type Convert = (folders: string[]) => Promise<Books>;

const home = (paths: BuildPaths, name: string) => join(paths.state, 'additions', name);
export const waiting = (paths: BuildPaths): string => home(paths, 'staged');

/** Keeps a copy of the two files until the change for them is made. */
export async function stageAddition(paths: BuildPaths, folder: string): Promise<void> {
  await dropStaged(paths);
  await mkdir(waiting(paths), { recursive: true });
  for (const name of ['records.json', 'add.json']) await cp(join(folder, name), join(waiting(paths), name));
}
export const dropStaged = (paths: BuildPaths): Promise<void> => rm(waiting(paths), { recursive: true, force: true });

/** The folders of the additions that are in the app, oldest first: they made a version that was not undone since. */
export async function appliedAdditions(paths: BuildPaths, state: Pick<StateStore, 'changes'>, except = ''): Promise<string[]> {
  const found: string[] = [];
  for (const c of state.changes()) {
    const plan = () => loadPlan({ paths } as ChangesDeps, c.id); // a plan file is found by its folder alone
    // one that made no version is left out: undo marks only versions, so it could not be told whether it still holds
    if (c.id !== except && c.status === 'done' && c.after_version && (await exists(home(paths, c.id))) && !(await plan()).undone_by) found.push(home(paths, c.id));
  }
  return found;
}

export function createAdditions(deps: ChangesDeps, convert: Convert): Additions {
  const of = (change: string) => home(deps.paths, change);
  return {
    async claim(change) {
      if (change.wish === ADDITION_WISH && (await exists(waiting(deps.paths)))) await rename(waiting(deps.paths), of(change.id));
    },
    has: (change) => exists(of(change)),
    async read(change, now, answer) {
      if (!(await exists(of(change)))) return null;
      let books;
      try {
        books = await convert([...(await appliedAdditions(deps.paths, deps.state, change)), of(change)]);
      } catch (error) {
        return { hold: messageOf(error) };
      }
      return readAgainst(deps.models, books, now, answer, change);
    },
  };
}

export function readAgainst(models: AppModelStore, books: Books, now: AppModel, answer: string | null, change: string): Read {
  const have = view(now, books.before);
  const built = view(books.before, books.before);
  const before = withoutRemoved(built, built, have);
  const after = withoutRemoved(chosenLayouts(view(books.after, books.before), built), built, have);
  const clashes: Clash[] = [];
  // until the user has answered, this is what the plan would do: that is what the questions are about
  const keep = answer !== null && answer !== USE_PLAN;
  const want = merge(before, have, after, keep, clashes) as View;
  const ops = opsBetween(have as unknown as View, want);
  let result = now;
  if (ops.length) {
    const done = models.apply(now, ops, { actor: 'code', by: change, add_only: false, user_change: true });
    if (!done.ok) return { hold: `The new plan could not be taken in (${describe(ops[done.at])}): ${done.why}` };
    result = done.model;
  }
  const lost = notCarried(testLines(have), testLines(want as unknown as typeof have), testLines(view(result, books.before)));
  if (lost.length) {
    const all = named(lost, want, now, true);
    return { hold: `The new plan changes something I have no step for yet: ${all}. Nothing was changed.` };
  }

  const theirs = clashes.map((c) => c.path);
  const serious = seriousIn(now, result);
  let question: Reading['question'] = null;
  if (clashes.length && answer === null) {
    const text = `The new plan changes ${named(theirs, want, now)}, which was changed in your app since it was built. Which shall it be?`;
    const options = [KEEP_MINE, ...(clashes.some((c) => !c.removed) ? [USE_PLAN] : [])];
    // a question about lost entries would push this one out; not asked means kept, so this one goes first
    question = questionFor(now, { ...serious, losses: [] }, { text, options: [...options, ...(serious.rules.length || serious.screens.length ? [] : [LEAVE_IT])] });
  }
  const kept = keep && clashes.length ? ` Where ${named(theirs, want, now)} had been changed in your app, I kept it.` : '';
  const left = books.left_out.length ? ` Not built from it: ${books.left_out.slice(0, 3).join('; ')}${books.left_out.length > 3 ? `; and ${books.left_out.length - 3} more` : ''}.` : '';
  if (!ops.length && !question) {
    return { reading: reading({ kind: 'question', answer: `There is nothing to add: the app already has what the new plan brings.${kept}${left}` }) };
  }
  const differs = notCarried(testLines(have), testLines(want as unknown as typeof have), testLines(have)); // every place that changes
  return {
    reading: reading({
      kind: ops.length && ops.every((o) => o.op === 'look.set') ? 'look' : 'behaviour', operations: ops, question,
      understanding: `${brought(have as unknown as View, want) || `I am changing ${named(differs, want, now)}, as the new plan says`}.${kept}${left}`,
      screens: Object.keys(want.screens).filter((id) => ops.some((o) => o['screen'] === id || (o['screen'] as { id?: string } | undefined)?.id === id)),
    }),
  };
}

const reading = (part: Partial<Reading>): Reading => ({
  kind: 'behaviour', understanding: '', operations: [], screens: [], question: null, overrides: [], answer: '', version: null, ...part,
});
const describe = (o: ModelOp | undefined): string =>
  o ? [o.op, ...['screen', 'thing', 'call', 'name', 'rule', 'key', 'id'].map((k) => o[k]).filter((v) => typeof v === 'string')].join(' ') : 'a step';

const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
function brought(have: View, want: View): string {
  const screens = Object.entries(want.screens).filter(([id]) => !have.screens[id]).map(([, s]) => `the screen “${s.title}”`);
  const fields = Object.entries(want.things).flatMap(([name, t]) =>
    Object.keys(t.fields).filter((f) => !have.things[name]?.fields[f]).map((f) => `“${f.replaceAll('_', ' ')}” of ${t.label || name}`));
  const all = [...screens, ...fields];
  return all.length ? `I am adding what the new plan brings: ${list(all.slice(0, 5))}${all.length > 5 ? ` and ${all.length - 5} more` : ''}` : '';
}

/** Plain words for the places a difference sits in. With `ids` the record is named too, for the plan's writer. */
function named(paths: string[][], want: View, now: AppModel, ids = false): string {
  const one = (path: string[]): string => {
    const [top = '', a = '', b = '', c = ''] = path;
    const screen = now.screens[a] ?? want.screens[a];
    const words = (now.words[a]?.[b] ?? want.words[a]?.[b])?.text;
    const plain = top === 'screens' ? `the screen “${screen?.title ?? a}”`
      : top === 'things' ? (b === 'fields' && c ? `“${c.replaceAll('_', ' ')}” of ${now.things[a]?.label || a}` : `the data “${now.things[a]?.label || a}”`)
        : top === 'words' ? `the words “${words ?? b}”`
          : top === 'rules' ? `the rule “${(now.rules[a] ?? want.rules[a])?.text ?? a}”`
            : top === 'look' ? 'the look' : top === 'demo' ? 'the example entries' : top === 'app' ? 'the facts of the app'
              : top === 'roles' ? 'who uses the app' : top === 'components' ? `the shared part “${a}”` : 'how the app works behind the screens';
    return ids ? `${plain} (${path.join('.')})` : plain;
  };
  const all = [...new Set(paths.map(one))];
  return `${list(all.slice(0, 4))}${all.length > 4 ? ` and ${all.length - 4} more` : ''}`;
}
