/** The practice files for given places: a folder ends with "/", a file does not. Only what is asked for is made. */
import type { AppModel } from '../../contracts/index.ts';
import { handlerOf } from './calls.ts';
import { data } from './data.ts';
import { kit } from './kit.ts';
import { rules } from './rules.ts';
import { screenFile } from './screen.ts';
import type { PracticeFile } from './types.ts';

export function filesAt(model: AppModel, places: string[]): PracticeFile[] {
  const inside = (path: string): boolean => places.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));
  const near = (folder: string): boolean => places.some((p) => p.startsWith(folder) || (p.endsWith('/') && folder.startsWith(p)));
  const screens = Object.keys(model.screens).sort().map((id) => ({ id, path: `frontend/screens/${id}/Screen.tsx` })).filter((s) => inside(s.path));
  const calls = Object.keys(model.calls).sort().map((name) => ({ name, path: `shared/calls/${model.calls[name]!.area}/${name}.ts` })).filter((c) => inside(c.path));
  return [
    ...screens.map((s) => ({ path: s.path, content: screenFile(model, model.screens[s.id]!).content })),
    ...(near('frontend/kit/') ? kit(model).files.filter((f) => inside(f.path)) : []),
    ...(near('shared/rules/') ? rules(model).files.filter((f) => inside(f.path)) : []),
    ...(near('shared/demo/') ? data(model).files.filter((f) => inside(f.path)) : []),
    ...calls.map((c) => ({ path: c.path, content: handlerOf(model, c.name, model.calls[c.name]!).content })),
  ];
}
