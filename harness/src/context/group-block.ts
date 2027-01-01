/** Block 4: the material several tasks share. The screens of a group, or the area of a call worker (design 6.3). */
import type { AppModel, RoleName, TaskRecord } from '../contracts/index.ts';
import { branchLines, callText, ruleText, sharedText } from './records.ts';
import { renderSheet } from './sheet/index.ts';
import { clean, cut, fence, line, oneLine } from './text.ts';
import { callsOf, common, rulesOf, sharedOf } from './used.ts';

const ids = (records: Record<string, unknown>) => Object.keys(records).sort();

export interface GroupBlock { key: string; text: string; names: ReadonlySet<string> }

/** `branches` off: what goes another way stands in each screen's own sheet, so a screen worker reads only its own. */
function journeys(model: AppModel, screens: string[], branches = true): string[] {
  return ids(model.journeys).filter((j) => model.journeys[j]!.steps.some((s) => screens.includes(s.screen))).flatMap((id) => {
    const j = model.journeys[id]!;
    return [`- ${id} ${j.name}. Starts: ${oneLine(j.starts)}`,
      // steps on other groups' screens stand in short: they belong to other workers
      ...j.steps.map((s, n) => `    ${n + 1}. ${s.screen} ${oneLine(s.action)}${screens.includes(s.screen) ? `: ${oneLine(s.does)}${s.hands_over ? ` Hands over: ${oneLine(s.hands_over)}` : ''}` : ''}`),
      ...(branches ? branchLines(model, id, screens) : []),
      ...line('left half way', j.left_half_way, '    '), ...j.done_when.flatMap((d) => line('done when', d.text, '    '))];
  });
}

const screenLines = (model: AppModel, screens: string[]) => screens.flatMap((id) => {
  const s = model.screens[id]!;
  const to = [...new Set(Object.values(s.actions).map((a) => a.leads_to).filter(Boolean))].sort();
  return [`- ${id} ${s.name} "${s.title}": ${oneLine(s.job)}`, ...line('modes', Object.keys(s.modes).join(', '), '    '), ...line('leads to', to.join(', '), '    ')];
});

function forScreens(model: AppModel, group: string): GroupBlock {
  const screens = [...(model.groups[group]?.screens ?? [])].filter((id) => model.screens[id]).sort();
  const list = screens.map((id) => model.screens[id]!);
  const [calls, rules, shared] = [callsOf, rulesOf, sharedOf].map((f) => common(list.map((s) => f(model, s)))) as [string[], string[], string[]];
  const body = [
    `GROUP ${group} ${model.groups[group]?.name ?? ''}`, ...screenLines(model, screens), '', 'JOURNEYS THROUGH THEM (what can go another way is in your screen\'s sheet)', ...journeys(model, screens, false), '',
    'CALLS TWO OR MORE OF THEM USE', ...calls.flatMap((c) => callText(model, c)), '',
    'SHARED VALUES TWO OR MORE USE', ...shared.flatMap((s) => sharedText(model, s)), '',
    'RULES TWO OR MORE USE', ...rules.flatMap((r) => ruleText(model, r)),
  ].join('\n');
  return { key: group, text: clean(fence('the build book', `group ${group}`, body)), names: new Set([...calls, ...rules, ...shared]) };
}

function forArea(model: AppModel, area: string): GroupBlock {
  const calls = ids(model.calls).filter((c) => model.calls[c]!.area === area);
  const used = ids(model.rules).filter((r) => model.rules[r]!.calls.some((c) => calls.includes(c)));
  const body = ['CALLS', ...calls.flatMap((c) => callText(model, c)), '', 'RULES', ...used.flatMap((r) => ruleText(model, r))].join('\n');
  return { key: area, text: clean(fence('the build book', `calls of ${area}`, body)), names: new Set() };
}

/** What one screen's other layouts cost the art director: a line a screen, each idea cut short, and no more than this. */
const LAYOUTS_ROOM = 1500;
const IDEA = 90;
const brief = (text: string) => { const t = oneLine(text); return t.length > IDEA ? `${t.slice(0, IDEA).replace(/\s+\S*$/, '')}…` : t; };

/** Screens for which the book offers more than one layout: the art director may choose another (`layout.set choose`). */
function layoutChoices(model: AppModel, screens: string[]): string[] {
  const rows = screens.flatMap((id) => {
    const s = model.screens[id]!;
    const offered = Object.entries(s.layouts);
    if (offered.length < 2) return [];
    return [`- ${id}: ${offered.map(([layout, l]) => `${layout.replace(`${id}.layout.`, '')}${layout === s.layout ? '*' : ''} "${l.name}" ${brief(l.idea)}`).join(' | ')}`];
  });
  return rows.length ? ['', 'LAYOUTS THE BOOK OFFERS (* is in use; the ID of one is <screen>.layout.<letter>)', cut(rows.join('\n'), LAYOUTS_ROOM, 'shared/model/screens/')] : [];
}

function wholeApp(model: AppModel, role: RoleName): string {
  const screens = ids(model.screens);
  if (role === 'rules') return ['RULES', ...ids(model.rules).flatMap((r) => ruleText(model, r)), '', 'SHARED VALUES', ...ids(model.shared).flatMap((s) => sharedText(model, s))].join('\n');
  if (role === 'data') return ['DEMO ROWS THE BOOK GIVES', ...model.demo.rows.map((r) => `- ${r.set} ${r.thing} ${JSON.stringify(r.values)}`), ...ids(model.demo.recipes).map((r) => `- recipe ${r}: more: ${oneLine(model.demo.recipes[r]!.more)} empty: ${oneLine(model.demo.recipes[r]!.empty)}`)].join('\n');
  if (role === 'kit' || role === 'art-director') {
    return ['COMPONENTS', ...ids(model.components).flatMap((c) => {
      const x = model.components[c]!;
      const p = model.look.parts[c];
      return [`- ${c}: ${oneLine(x.job)}`, ...line('holds', x.holds, '    '), ...line('states', x.states.join(', '), '    '), ...line('used on', x.used_on.join(', '), '    '),
        ...line('screen reader', x.reader, '    '), ...line('looks', p?.looks, '    '), ...line('states look', p?.states, '    ')];
    }), '', 'SCREENS', ...screenLines(model, screens), ...(role === 'art-director' ? layoutChoices(model, screens) : [])].join('\n');
  }
  if (role === 'shared-fixer') return ['SCREENS', ...screenLines(model, screens)].join('\n');
  return ['SCREENS', ...screenLines(model, screens), '', 'JOURNEYS', ...journeys(model, screens)].join('\n');
}

/** Same role and same group, area or app: same bytes. */
export function groupBlock(model: AppModel, task: TaskRecord): GroupBlock {
  const group = task.group ?? (task.screen ? model.screens[task.screen]?.group ?? null : null);
  if ((task.role === 'screen' || task.role === 'example') && group) return forScreens(model, group);
  if (task.role === 'fixer' && task.screen && model.screens[task.screen]) {
    return { key: task.screen, text: clean(fence('the build book', `screen ${task.screen}`, renderSheet(model, task.screen, 'screen'))), names: new Set() };
  }
  if ((task.role === 'calls' || task.role === 'backend') && task.area) return forArea(model, task.area);
  if ((task.role === 'test-writer' || task.role === 'reviewer') && group) {
    const screens = [...(model.groups[group]?.screens ?? [])].filter((id) => model.screens[id]).sort();
    return { key: group, text: clean(fence('the build book', `group ${group}`, ['SCREENS', ...screenLines(model, screens), '', 'JOURNEYS', ...journeys(model, screens)].join('\n'))), names: new Set() };
  }
  return { key: 'app', text: clean(fence('the build book', 'the whole app', wholeApp(model, task.role))), names: new Set() };
}
