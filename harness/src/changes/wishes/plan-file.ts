/** What a change needs to remember besides its record: state/change-plans/<chg>.json. Written before each step, so a restart goes on. */
import { join } from 'node:path';
import type { ImpactReport, ModelOp } from '../../contracts/index.ts';
import { canonicalJson, exists, readJson, writeAtomic } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { NOTHING } from './must-ask.ts';
import type { LookProof } from './look-proof.ts';
import type { Serious } from './must-ask.ts';

export const WISH_KINDS = ['look', 'words', 'behaviour', 'data', 'new_screen', 'remove_screen', 'big', 'question', 'bug', 'restore', 'not_possible'] as const;
export type WishKind = (typeof WISH_KINDS)[number];

export interface Reading {
  kind: WishKind;
  understanding: string; // one plain sentence
  operations: ModelOp[];
  screens: string[]; // screens the wish is about
  question: { text: string; options: string[] } | null;
  overrides: string[]; // rule IDs of the book it goes against
  answer: string; // for a question, or what is possible instead
  version: string | null; // for going back
}
export interface Plan {
  id: string;
  reading: Reading | null;
  question: string | null;
  answer: string | null;
  copy: string | null;
  live_commit: string | null; // live when the change began
  copy_commit: string | null; // the copy when the change began
  impact: ImpactReport | null;
  screens: string[];
  publish_task: string | null;
  restore: { version: string; data: 'keep' | 'that-day'; from: string } | null;
  supersedes: string[];
  undone_by: string | null;
  shape_checked: boolean; // the model was compared again after the shared parts were made
  planned?: boolean; // a new piece whose plan a worker wrote first (M6): it may be big
  covered: Serious; // what the user was asked about and said yes to
  proof?: LookProof | null; // of a change of looks: what was compared, and the two pictures
}

const at = (deps: ChangesDeps, id: string) => join(deps.paths.state, 'change-plans', `${id}.json`);

export async function loadPlan(deps: ChangesDeps, id: string): Promise<Plan> {
  if (await exists(at(deps, id))) return readJson<Plan>(at(deps, id));
  return { id, reading: null, question: null, answer: null, copy: null, live_commit: null, copy_commit: null, impact: null, screens: [], publish_task: null, restore: null, supersedes: [], undone_by: null, shape_checked: false, covered: NOTHING };
}
export const savePlan = (deps: ChangesDeps, plan: Plan): Promise<void> => writeAtomic(at(deps, plan.id), canonicalJson(plan));
