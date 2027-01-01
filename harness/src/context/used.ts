/** Which calls, rules and shared values a screen uses (design 2.10, "how code computes the three lists"). */
import type { AppModel, ScreenModel } from '../contracts/index.ts';

const head = (source: string) => source.trim().split(/[.\s([]/)[0] ?? '';
const sorted = (names: Iterable<string>) => [...new Set(names)].sort();

function heads(screen: ScreenModel): string[] {
  const from: string[] = Object.values(screen.parts).flatMap((p) => p.sources);
  for (const a of Object.values(screen.actions)) {
    from.push(...Object.values(a.sends), ...Object.values(a.hands_over), ...a.empties);
    for (const way of a.other_ways) from.push(...Object.values(way.hands_over));
  }
  return from.map(head);
}

export function callsOf(model: AppModel, screen: ScreenModel): string[] {
  const names = heads(screen);
  const actions = Object.values(screen.actions);
  for (const a of actions) names.push(a.call);
  // the book lists what a write loads again on other screens too: that is no call of this one (reloadedOnly)
  const elsewhere = new Set(actions.flatMap((a) => a.reloads));
  for (const [name, call] of Object.entries(model.calls)) if (call.screens.includes(screen.id) && !elsewhere.has(name)) names.push(name);
  return sorted(names.filter((n) => model.calls[n]));
}

/** Calls the runtime loads again after a write of this screen, though the screen itself never uses them. */
export function reloadedOnly(model: AppModel, screen: ScreenModel): string[] {
  const own = new Set(callsOf(model, screen));
  return sorted(Object.values(screen.actions).flatMap((a) => [...a.reloads, ...(model.calls[a.call]?.reloads ?? [])]).filter((n) => model.calls[n] && !own.has(n)));
}

export function rulesOf(model: AppModel, screen: ScreenModel): string[] {
  const ids = [...screen.rules, ...Object.values(screen.parts).flatMap((p) => p.rules)];
  for (const [id, rule] of Object.entries(model.rules)) if (rule.screens.includes(screen.id)) ids.push(id);
  return sorted(ids.filter((id) => model.rules[id]));
}

export function sharedOf(model: AppModel, screen: ScreenModel): string[] {
  const names = heads(screen);
  for (const [name, s] of Object.entries(model.shared)) {
    if ([...s.read_by, ...s.written_by].some((r) => r === screen.id || r.startsWith(`${screen.id}.`))) names.push(name);
  }
  return sorted(names.filter((n) => model.shared[n]));
}
