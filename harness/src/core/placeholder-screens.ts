/** Which screens of the app are still a stand-in, read from the records. */
import type { ChangeRecord, TaskRecord } from '../contracts/index.ts';

/** The screens that show a placeholder now: the newest publication of the screen's own code says so. */
export function placeholderScreens(tasks: TaskRecord[], changes: ChangeRecord[]): Set<string> {
  // a change's tasks work on the change's own copy: the app has their screens only when the whole change has landed
  const landed = new Set(changes.filter((c) => c.status === 'done').map((c) => c.id));
  const newest = new Map<string, TaskRecord['status']>();
  for (const t of tasks) {
    // `past`: of a try before "try again"; what landed is the later try
    if ((t.status !== 'done' && t.status !== 'placeholder') || (t.change && (!landed.has(t.change) || t.brief.past))) continue;
    // an editor of a change names no one screen: its files say which ones it wrote
    const wrote = t.files.flatMap((f) => /^frontend\/screens\/([^/]+)\//.exec(f.path)?.[1] ?? []);
    const named = t.screen && !['tests', 'journey-tests', 'review'].includes(t.kind) ? [t.screen] : [];
    for (const screen of [...named, ...wrote]) newest.set(screen, t.status);
  }
  return new Set([...newest].flatMap(([screen, status]) => (status === 'placeholder' ? [screen] : [])));
}
