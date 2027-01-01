/** Applies named operations to the app model: all of one call, or none (design 2.6). */
import type { z } from 'zod';
import { MODEL_OPS, type AppModel, type ModelOp, type ModelOpName, type OpActor, type OpContext, type OpResult } from '../../contracts/index.ts';
import { shapeChanged } from '../impact.ts';
import { appOps } from './app.ts';
import { assetOps } from './asset.ts';
import { callOps } from './call.ts';
import { demoOps } from './demo.ts';
import { Draft, Refusal, refuse, type Operation } from './draft.ts';
import { elementOps } from './element.ts';
import { fieldOps } from './field.ts';
import { journeyOps } from './journey.ts';
import { judge, staleTests } from './judge.ts';
import { languageOps } from './language.ts';
import { layoutOps } from './layout.ts';
import { lookOps } from './look.ts';
import { messageOps } from './message.ts';
import { phoneOps } from './phone.ts';
import { ruleOps } from './rule.ts';
import { screenOps } from './screen.ts';
import { sharedOps } from './shared.ts';
import { stateOps } from './state.ts';
import { testLineOps } from './test-line.ts';
import { thingOps } from './thing.ts';
import { wordOps } from './word.ts';

const byName = new Map<string, Operation>([
  ...screenOps, ...elementOps, ...testLineOps, ...layoutOps, ...fieldOps, ...thingOps, ...stateOps, ...callOps, ...sharedOps, ...ruleOps, ...journeyOps,
  ...messageOps, ...phoneOps, ...wordOps, ...lookOps, ...demoOps, ...appOps, ...languageOps, ...assetOps,
].map((o) => [o.op, o]));

export interface OpHelp { op: ModelOpName; about: string; who: OpActor[]; removes: boolean; args: { name: string; required: boolean }[]; example: Record<string, unknown> }
/** One entry per operation, for the model_op tool and the prompts. */
export const opHelp: OpHelp[] = MODEL_OPS.map((name) => {
  const o = byName.get(name)!;
  const args = Object.entries(o.args.shape).map(([n, s]) => ({ name: n, required: !(s as z.ZodType).safeParse(undefined).success }));
  return { op: name, about: o.about, who: o.who, removes: o.removes, args, example: { op: name, ...o.example, why: '…' } };
});
/** The lines a worker reads: only what this actor may use now. */
export function opHelpText(actor: OpActor, addOnly = false): string {
  return opHelp.filter((h) => h.who.includes(actor) && !(addOnly && h.removes))
    .map((h) => `${h.op}(${h.args.map((a) => a.name + (a.required ? '' : '?')).join(', ')}): ${h.about} Example: ${JSON.stringify(h.example)}`).join('\n');
}

function readArgs(o: Operation, given: ModelOp): Record<string, unknown> {
  const { op: _op, why, ...args } = given;
  if (typeof why !== 'string' || !why.trim()) refuse('bad_args', `${o.op} needs \`why\`: one short sentence.`);
  const parsed = o.args.safeParse(args);
  if (parsed.success) return parsed.data;
  const problems = parsed.error.issues.slice(0, 4).map((i) => {
    const at = i.path.map(String).join('.');
    if (i.code === 'unrecognized_keys') return `unknown argument ${i.keys.map((k) => `\`${at ? `${at}.` : ''}${k}\``).join(', ')}${at ? ` (allowed there: ${allowedAt(o.args, i.path)})` : ''}`;
    return `\`${at || 'arguments'}\`: ${i.message}`;
  });
  return refuse('bad_args', `${o.op}: ${problems.join('; ')}. Allowed arguments: ${[...Object.keys(o.args.shape), 'why'].join(', ')}. Example: ${JSON.stringify({ op: o.op, ...o.example, why: '…' })}`);
}
/** the names a nested object takes, found by walking the schema along the path of the mistake */
function allowedAt(schema: unknown, path: PropertyKey[]): string {
  type Node = { shape?: Record<string, unknown>; element?: unknown; valueType?: unknown; unwrap?: () => unknown };
  const open = (n: Node | undefined): Node | undefined => (n && !n.shape && !n.element && !n.valueType && n.unwrap ? open(n.unwrap() as Node) : n);
  let node = open(schema as Node);
  for (const step of path) node = open((node?.shape?.[String(step)] ?? node?.element ?? node?.valueType) as Node | undefined);
  return node?.shape ? Object.keys(node.shape).join(', ') : 'see the example';
}

export function applyOps(model: AppModel, ops: ModelOp[], ctx: OpContext): OpResult {
  const draft = new Draft(model, ctx);
  const applied: ModelOp[] = [];
  try {
    if (!ops.length) refuse('bad_args', 'No operation was given.');
    ops.forEach((asked, i) => {
      let given = asked;
      draft.index = i;
      draft.changed = false;
      draft.assigned = {};
      draft.why = typeof given.why === 'string' ? given.why : '';
      const o = byName.get(given.op) ?? refuse('bad_args', `There is no operation "${String(given.op)}". The operations: ${MODEL_OPS.join(', ')}.`);
      if (!o.who.includes(ctx.actor)) refuse('not_allowed', `${ctx.actor} may not use ${o.op}. It is for: ${o.who.join(', ')}.`);
      if (o.removes && ctx.add_only) refuse('add_only', `${o.op} is refused while screens are built side by side: only add or correct. A rename is a remove and an add.`);
      if (o.shape) {
        const { op, why, ...args } = given;
        given = { ...o.shape(args, draft.model), op, why }; // kept in the applied operation, so that a replay gives the same
      }
      o.run(draft, readArgs(o, given));
      if (draft.changed) applied.push({ ...given, ...draft.assigned });
    });
    if (!applied.length) return { ok: true, model, applied, touched: [], warnings: draft.warnings };
    judge(model, draft, ops.length - 1);
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, at: draft.index, code: error.code, why: error.message };
    throw error;
  }
  draft.model.model_version = model.model_version + 1;
  if (shapeChanged(model, draft.model)) {
    draft.model.shape_version = (model.shape_version ?? 1) + 1;
    draft.warn('Stored data has a new shape: saved rows need an upgrade step in shared/upgrades/.');
  }
  return { ok: true, model: draft.model, applied, touched: [...draft.touched].sort(), warnings: [...draft.warnings, ...staleTests(model, draft)] };
}
