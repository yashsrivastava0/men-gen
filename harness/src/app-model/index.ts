/** The app model: load, save, check, change by named operations, uses, impact, groups (design 2.5, 2.6, 2.11). */
import type { AppModelStore } from '../contracts/index.ts';
import { checkModel } from './check.ts';
import { loadModel, saveModel } from './files.ts';
import { impactOf } from './impact.ts';
import { applyOps } from './ops/index.ts';
import { usesOf } from './uses.ts';

export function createAppModelStore(): AppModelStore {
  return { load: loadModel, save: saveModel, apply: applyOps, check: checkModel, uses: usesOf, impact: impactOf };
}
export { callOrder, jumpsOf, pickExamples, pickHardScreen, planGroups } from './groups.ts';
export { opHelp, opHelpText, type OpHelp } from './ops/index.ts';
export { modelSchema, screenModel as screenSchema } from './schema.ts';
export { contrast } from './ops/look.ts';
