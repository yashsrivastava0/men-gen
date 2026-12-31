/** The screen sheet: everything the book says about one screen, for one of three readers (design 2.10). */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { HarnessError } from '../../core/index.ts';
import { branchLines, callText, people, ruleText, sharedText } from '../records.ts';
import { clean, line } from '../text.ts';
import { callsOf, reloadedOnly, rulesOf, sharedOf } from '../used.ts';
import { actions, inputs, moments, parts, words } from './behaviour.ts';
import { layout } from './layout.ts';
import { testLines } from './test-lines.ts';

export type SheetReader = 'screen' | 'test-writer' | 'reviewer';

function facts(model: AppModel, s: ScreenModel): string[] {
  const journeys = Object.keys(model.journeys).sort().filter((id) => model.journeys[id]!.steps.some((x) => x.screen === s.id));
  const nav = model.look.navigation;
  const bar = nav.kind !== 'none' && (s.main || nav.bar_on.includes(s.id));
  return [
    `SCREEN ${s.id}  ${s.name}  "${s.title}"`,
    ...line('group', s.group), ...line('kind', [s.kind, s.family, s.main ? 'main place' : '', bar ? 'bar shown' : 'no bar'].filter(Boolean).join(', ')),
    ...line('purpose', s.job), ...line('the first question a person has here', s.first_question),
    ...line('route', s.path),
    ...s.needs.map((n) => `value in: ${n.name}${n.required ? '' : '?'} (${n.type}) ${n.means}`.trimEnd()),
    ...line('who', people(model, s.who).join(', ')), ...line('sign-in', s.sign_in.replace('_', ' ')), ...line('not allowed', s.not_allowed),
    ...line('when the thing is missing', s.when_missing), ...line('back', s.back), ...line('after leaving', s.after_leaving),
    ...line('opened from', s.opened_from.join(', ')), ...line('from outside', s.from_outside.join('; ')),
    ...line('works on', s.works_on.join(', ')),
    ...line('journeys', journeys.map((id) => `${id} ${model.journeys[id]!.name}`).join('; ')),
  ];
}

function section(title: string, lines: string[]): string {
  return lines.length ? `\n${title}\n${lines.join('\n')}` : '';
}

/** `inGroup`: names already written in the group message, so the sheet only points to them. */
export function renderSheet(model: AppModel, id: string, reader: SheetReader, inGroup: ReadonlySet<string> = new Set()): string {
  const s = model.screens[id];
  if (!s) throw new HarnessError('not_found', `The app model has no screen ${id}.`);
  const list = (names: string[], text: (m: AppModel, n: string) => string[]): string[] => {
    const elsewhere = names.filter((n) => inGroup.has(n));
    return [...names.filter((n) => !inGroup.has(n)).flatMap((n) => text(model, n)), ...line('in the group message', elsewhere.join(', '))];
  };
  const out = [
    facts(model, s).join('\n'),
    section('MODES (the screen is in one of these)', Object.keys(s.modes).map((m) => `- ${m}: ${s.modes[m]!.when}`)),
    section('PARTS (top to bottom)', parts(model, s)),
    section('INPUTS', inputs(model, s)),
    section('BUTTONS AND TOUCHES', actions(model, s)),
    section('MOMENTS', moments(s)),
    // a test writer and a reviewer get the branches with the journeys of their group block
    section('WHEN A JOURNEY GOES ANOTHER WAY HERE', reader === 'screen' ? Object.keys(model.journeys).sort().flatMap((j) => branchLines(model, j, [s.id], `${j} `)) : []),
    section('FOR EVERYBODY', [...s.for_everybody.map((t) => `- ${t}`), ...line('screen reader order', s.reader_order.join(', '))]),
  ];
  if (reader !== 'reviewer') {
    out.push(
      section('MORE WORDS OF THIS SCREEN', words(model, s)),
      section('CALLS', [...list(callsOf(model, s), callText), ...line('loaded again by the runtime, nothing to do here', reloadedOnly(model, s).join(', '))]),
      section('SHARED VALUES', list(sharedOf(model, s), sharedText)),
    );
  }
  out.push(section('RULES', list(rulesOf(model, s), ruleText)));
  if (reader !== 'test-writer') out.push(section('LAYOUT', layout(model, s)));
  if (reader === 'screen') out.push(section('HANDED OVER FROM THE BOOK', s.handover.map((t) => `- ${t}`)));
  if (reader !== 'reviewer') out.push(section('THE BOOK\'S TEST LINES', testLines(model, s, reader === 'test-writer')));
  out.push(
    section('OPEN HOLES OF THE BOOK (do not fill them in silence)', s.still_open.map((t) => `- ${t}`)),
    section('NEVER HERE', [...new Set(Object.values(s.actions).flatMap((a) => a.never))].sort().map((t) => `- ${t}`)),
  );
  return clean(out.filter(Boolean).join('\n'));
}
