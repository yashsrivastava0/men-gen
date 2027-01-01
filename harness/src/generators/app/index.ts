/** The app side of the generators: routes, words, IDs, look, kit, pictures of the app itself, and the seeds of screens and components. */
import type { AppModel } from '../../contracts/index.ts';
import { brandFiles } from './brand.ts';
import { idFiles } from './ids.ts';
import { kitFiles, kitStubs } from './kit.ts';
import { lookFiles } from './look.ts';
import { routeFiles, routesFile } from './routes.ts';
import { screenSeeds } from './screens.ts';
import { wordFiles } from './words.ts';

/** Made again on every change of the model. Path inside the app -> content. */
export function appOutputs(model: AppModel): Map<string, string | Uint8Array> {
  return new Map<string, string | Uint8Array>([
    ...routeFiles(model),
    ['shared/generated/routes.ts', routesFile(model)],
    ...wordFiles(model),
    ...idFiles(model),
    ...kitFiles(model),
    ...lookFiles(model),
    ...brandFiles(model),
  ]);
}

/** Written only where the file is absent. */
export function appSeeds(model: AppModel): Map<string, string> {
  return new Map([...kitStubs(model), ...screenSeeds(model)]);
}

export { shell, placeholder } from './screens.ts';
export { isStub } from './stub.ts';
export { lookProblems } from './contrast.ts';
export { fontProblems, withLibraryFonts } from './fonts.ts';
export type { FontProblem, LibraryFamily, StandIns } from './fonts.ts';
export type { LookProblem } from './contrast.ts';
export { idsOf } from './ids.ts';
export { placesOf } from './places.ts';
