/** Which screen a look or a tap is about. Screen builders see only their own screens (design 5.3). */
import type { AppModel } from '../../contracts/index.ts';
import { str } from './args.ts';
import { fail } from './errors.ts';
import type { Session } from './types.ts';

export function screenOf(s: Session, model: AppModel, asked: unknown): string {
  const task = s.deps.state.task(s.taskId);
  const own = [...(task.screen ? [task.screen] : []), ...task.screens];
  const name = str(asked) || own[0] || '';
  const id = Object.keys(model.screens).find((k) => k.toLowerCase() === name.toLowerCase() || model.screens[k]!.name === name);
  if (!id) fail('not_found', name ? `there is no screen ${name}` : 'screen is missing', `Use one of ${Object.keys(model.screens).slice(0, 60).join(', ')}.`);
  if (['screen', 'example'].includes(s.role.name) && !own.includes(id)) fail('refused', `${id} is not your screen`, `You may look at ${own.join(', ')}.`);
  return id;
}
