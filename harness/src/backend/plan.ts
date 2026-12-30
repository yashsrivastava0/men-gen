/** The backend tasks: one for each call area that keeps something, each with its own folder (design 3.9). */
import type { AppModel, TaskRecord } from '../contracts/index.ts';

const MAY = [
  'Read shared/ and the runtime. Write only in this folder.',
  'indexes.json: a list of { thing, fields, why }, only for a field a handler here filters or sorts by. Code makes the migration.',
  'services/<name>.ts: a real mail, message, file or payment service behind the interface in runtime/server/services. The demo stays the default until the operator sets a key.',
  'Never rewrite a handler, a rule, a screen or a generated file. A fault found there is a request.',
];
const STAYS_DEMO = 'Sign-in stays the demo sign-in: a demo user is picked or created and only the user ID is sent.';

export function planBackend(model: AppModel): Partial<TaskRecord>[] {
  const areas = new Map<string, string[]>();
  for (const [name, call] of Object.entries(model.calls)) areas.set(call.area, [...(areas.get(call.area) ?? []), name]);
  return [...areas].sort(([a], [b]) => (a < b ? -1 : 1)).map(([area, calls], place) => ({
    kind: 'backend', role: 'backend', phase: '7', title: `Backend for ${area}`, area, place, priority: 0,
    lease: [`backend/${area}/`], depends_on: [], brief: { calls: calls.sort(), may: MAY, stays_a_demo: STAYS_DEMO },
  }));
}
