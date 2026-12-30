/**
 * A wish about looks is proven changed: the pointed element, or else the screen, is compared before and after, and
 * the two pictures are kept for the user to see (design 8.5, B6).
 */
import { join } from 'node:path';
import type { AppModel, ChangeRecord, LookInput, TaskRecord, TrialService } from '../../contracts/index.ts';
import { writeAtomic } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';

/** What `look` answers about one element, when the trials can measure it: its box and a picture of only it. */
export interface ElementShot { x: number; y: number; width: number; height: number; picture: string /* base64 */ }
type Looked = Awaited<ReturnType<TrialService['look']>> & { element?: ElementShot | null };

export interface LookProof {
  screen: string;
  element: string | null; // what the user pointed at
  compared: 'element' | 'screen';
  changed: boolean;
  before: string; after: string; // file names in shots/<screen>/
  size?: { before: string; after: string }; // of the pointed element, when it was measured
}
export interface LookResult {
  /** why the change must not be published; null when it may */
  hold: string | null;
  proven: 'measured' | 'not proven';
  proof: LookProof | null;
}

const MOST = 3; // screens looked at when the wish names none
const sizeOf = (e: ElementShot) => `${Math.round(e.width)} by ${Math.round(e.height)}`;
/** The element's place, size and pixels when both were measured, otherwise the whole picture. */
const differs = (before: Looked, after: Looked) => (before.element && after.element
  ? JSON.stringify(before.element) !== JSON.stringify(after.element)
  : before.picture!.base64 !== after.picture!.base64);

export async function proveLook(deps: ChangesDeps, change: ChangeRecord, o: { screens: string[]; copy: string; task: TaskRecord }): Promise<LookResult> {
  const { paths } = deps;
  const [live, copy] = [await deps.models.load(paths.live), await deps.models.load(o.copy)];
  const both = (id: string) => Boolean(live.screens[id] && copy.screens[id]);
  const pointed = change.at_screen && both(change.at_screen) ? change.at_screen : null;
  const named = pointed ? [pointed] : o.screens.filter(both);
  // nothing named: a look of the whole app, so a few screens are looked at and "nothing changed" cannot be claimed
  const screens = (named.length ? named : Object.keys(copy.screens).filter(both).sort((a, b) => Number(copy.screens[b]!.main) - Number(copy.screens[a]!.main))).slice(0, MOST);
  const complete = named.length > 0 && named.length <= MOST;

  const look = async (appDir: string, model: AppModel, screen: string, element: string | null): Promise<Looked> => {
    // `element` is more than the contract asks: a trial service that cannot measure one leaves it out of the answer
    const input: LookInput & { element?: string } = { task: o.task, model, testsDir: paths.live, appDir, screen, device: 'web-small', ...(element ? { element } : {}) };
    return deps.trials.look(input);
  };
  const keep = async (screen: string, name: string, picture: string) => {
    await writeAtomic(join(paths.shots, screen, name), Buffer.from(picture, 'base64'));
    return name;
  };
  const proofOn = async (screen: string, before: Looked, after: Looked): Promise<LookProof> => ({
    screen, element: change.at_element, compared: before.element && after.element ? 'element' : 'screen', changed: differs(before, after),
    before: await keep(screen, `${change.id}-before.png`, before.picture!.base64),
    after: await keep(screen, `${change.id}-after.png`, after.picture!.base64),
    ...(before.element && after.element ? { size: { before: sizeOf(before.element), after: sizeOf(after.element) } } : {}),
  });

  let same: { screen: string; before: Looked; after: Looked } | null = null;
  let seen = 0;
  for (const screen of screens) {
    const element = screen === pointed ? change.at_element : null;
    const before = await look(paths.live, live, screen, element);
    const after = await look(o.copy, copy, screen, element);
    if (!before.picture || !after.picture) continue;
    seen += 1;
    if (before.element && after.element === null) {
      return { hold: 'What you pointed at is not on the screen any more.', proven: 'not proven', proof: await proofOn(screen, before, after) };
    }
    if (differs(before, after)) return { hold: null, proven: 'measured', proof: await proofOn(screen, before, after) };
    same ??= { screen, before, after };
  }
  if (!same) return { hold: null, proven: 'not proven', proof: null };
  const proof = await proofOn(same.screen, same.before, same.after);
  if (!complete || seen < screens.length) return { hold: null, proven: 'not proven', proof };
  return { hold: proof.compared === 'element' ? 'What you pointed at looks the same as before.' : 'Nothing looks different after it.', proven: 'not proven', proof };
}
