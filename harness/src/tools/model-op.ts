/** Changes the app model by named operations, in the copy; the gate applies them again on the newest model (design 2.6). */
import { MODEL_OPS } from '../contracts/index.ts';
import type { ModelOp, ModelOpName, OpActor } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { changeTask } from './lib/record.ts';
import type { Args, Session, ToolSpec } from './lib/types.ts';
import { withFileMutationQueue } from './pi/file-mutation-queue.ts';

const ACTORS: Record<string, OpActor> = { 'art-director': 'art-director', rules: 'rules', 'shared-fixer': 'shared-fixer', editor: 'editor' };

function opOf(raw: Args, s: Session): ModelOp {
  const { op, why, values, ops: _ops, ...rest } = raw;
  const name = str(op) as ModelOpName;
  if (!MODEL_OPS.includes(name)) fail('bad_args', `there is no operation "${name}"`, `Use one of ${MODEL_OPS.join(', ')}.`);
  if (!str(why)) fail('bad_args', `${name}: why is missing`, `Say in a few words why.${help(s, name)}`);
  return { ...rest, ...(values && typeof values === 'object' ? values as Args : {}), op: name, why: str(why) };
}

const help = (s: Session, op: ModelOpName) => (s.deps.opHelp ? ` ${op} takes: ${s.deps.opHelp(op)}` : '');

export const model_op: ToolSpec = {
  name: 'model_op',
  description: 'Change the app model by one named operation, or by several with ops (all or none). Code checks it and makes the generated files again. Example: {"op":"field.add","why":"show how long a task takes","values":{"thing":"Task","field":{"name":"minutes","type":"whole_number","required":false}}}',
  parameters: {
    type: 'object',
    properties: {
      op: { type: 'string', description: `One of ${MODEL_OPS.join(', ')}` },
      why: { type: 'string' },
      values: { type: 'object', description: 'What the operation needs', additionalProperties: true },
      ops: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'Several operations in order, each with op, why and values; then leave the other fields out' },
    },
    additionalProperties: true,
  },
  mode: 'sequential',
  timeoutMs: 60_000,
  async run(input, _call, s) {
    const raw = Array.isArray(input.ops) && input.ops.length ? input.ops as Args[] : [input];
    const ops = raw.map((r) => opOf(r, s));
    const actor = ACTORS[s.role.name] ?? fail('refused', 'your role does not change the app model', 'Use request.');
    return withFileMutationQueue(`${s.copy}/shared/model/app.json`, async () => {
      const task = currentTask(s);
      const { models, generators, state } = s.deps;
      const before = await models.load(s.copy);
      const add_only = !task.change && ['4', '5'].includes(state.build().phase);
      const result = models.apply(before, ops, { actor, by: task.change ?? s.role.name, add_only, user_change: task.change !== null });
      if (!result.ok) {
        const bad = ops[result.at] ?? ops[0]!;
        fail('refused', `${ops.length > 1 ? `operation ${result.at + 1}, ` : ''}${bad.op}: ${result.why}`, `Nothing was applied.${help(s, bad.op)}`);
      }
      try {
        await models.save(s.copy, result.model);
        await generators.generate(result.model, s.copy);
        await generators.seed(result.model, s.copy);
      } catch (error) {
        await models.save(s.copy, before);
        await generators.generate(before, s.copy);
        fail('harness', `the generated files could not be made: ${messageOf(error)}`, 'Nothing was applied. Try another way.');
      }
      await changeTask(s, (t) => ({ model_ops: [...t.model_ops, ...result.applied] }));
      const names = ops.map((o) => o.op).join(', ');
      const same = result.applied.length ? '' : ' It was so already; nothing changed.';
      return { text: `model_op: ${names} applied.${same}${result.touched.length ? ` Changed: ${result.touched.slice(0, 20).join(', ')}.` : ''}${result.warnings.map((w) => `\nwarning: ${w}`).join('')}` };
    });
  },
};
