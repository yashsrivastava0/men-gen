/** Marks against sending twice: the same try keeps its mark; a clear answer or other values make a new one. */
import { stable } from './stable';
let counter = 0;
export function newMark(): string {
  counter += 1;
  const r = () => Math.floor(Math.random() * 0x100000000).toString(36).padStart(7, '0');
  return `mk_${Date.now().toString(36)}${counter.toString(36)}${r()}${r()}`;
}
export function createMarks(make: () => string = newMark) {
  const open = new Map<string, { values: string; mark: string }>();
  return {
    markFor(name: string, values: unknown): string {
      const text = stable(values);
      const old = open.get(name);
      if (old && old.values === text) return old.mark;
      const mark = make();
      open.set(name, { values: text, mark });
      return mark;
    },
    clearAnswer(name: string) { open.delete(name); },
    empty() { open.clear(); },
  };
}
