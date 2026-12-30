/** The data side: everything code writes from things, calls, shared values, rules, demo rows and assets (design 2.7). */
import type { AppModel } from '../../contracts/index.ts';
import { callOutputs } from './calls.ts';
import { demoOutputs } from './demo.ts';
import { factOutputs } from './facts.ts';
import { formulasFile, ruleTests } from './formulas.ts';
import { upgradesFile } from './seeds.ts';
import { thingOutputs } from './things.ts';

export { assetFile } from './facts.ts';
export { dataSeeds } from './seeds.ts';

/** path -> content. Asset files are copied by the writer, because their bytes are not in the model. */
export function dataOutputs(model: AppModel): Map<string, string | Uint8Array> {
  const out = new Map<string, string | Uint8Array>();
  factOutputs(model, out);
  thingOutputs(model, out);
  callOutputs(model, out);
  demoOutputs(model, out);
  out.set('shared/generated/formulas.ts', formulasFile(model));
  out.set('shared/generated/upgrades.ts', upgradesFile(model));
  ruleTests(model, out);
  return out;
}
