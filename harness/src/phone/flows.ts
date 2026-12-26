/** Phone tests: one simple Maestro flow for each journey, written by code from the app model. */
import type { AppModel, JourneyRecord } from '../contracts/index.ts';

export interface Flow { journey: string; file: string; yaml: string; gaps: string[] }
/** The model keys elements by their full ID (SCR-006.done); a short name is completed. */
const idOf = (screen: string, name: string) => (name.includes('.') ? name : `${screen}.${name}`);
const quote = (s: string) => JSON.stringify(s); // a JSON string is a valid YAML string

/** The action of a step, by its ID or by its label. */
function actionOf(model: AppModel, screen: string, said: string): string | null {
  const actions = model.screens[screen]?.actions ?? {};
  const short = said.split('.').at(-1) ?? said;
  const exact = [said, short, `${screen}.${short}`].find((n) => actions[n]);
  if (exact) return exact;
  const low = said.toLowerCase();
  return Object.entries(actions).find(([name, a]) => (a.label && low.includes(a.label.toLowerCase())) || low.includes(name.split('.').at(-1)!.toLowerCase()))?.[0] ?? null;
}

export function flowOf(model: AppModel, id: string, journey: JourneyRecord, appId: string): Flow {
  const gaps: string[] = [];
  const lines = [`appId: ${quote(appId)}`, `name: ${quote(`${id} ${journey.name}`)}`, '---', '- launchApp:', '    clearState: true'];
  for (const [i, step] of journey.steps.entries()) {
    const screen = model.screens[step.screen];
    if (!screen) {
      gaps.push(`Step ${i + 1} names a screen the app does not have.`);
      continue;
    }
    const first = screen.order.parts[0] ?? screen.order.actions[0];
    if (first) lines.push('- extendedWaitUntil:', '    visible:', `      id: ${quote(idOf(screen.id, first))}`, '    timeout: 15000');
    const action = actionOf(model, step.screen, step.action);
    if (!action) {
      gaps.push(`Step ${i + 1} on “${screen.title}” has no button to press.`);
      continue;
    }
    for (const name of screen.order.inputs) {
      const input = screen.inputs[name];
      if (!input?.required || input.starts_as || !/text|number|phone|mail/i.test(input.type)) continue;
      lines.push('- tapOn:', `    id: ${quote(idOf(screen.id, name))}`, `- inputText: ${quote(/number/i.test(input.type) ? '1' : 'Test')}`, '- hideKeyboard');
    }
    lines.push('- scrollUntilVisible:', '    element:', `      id: ${quote(idOf(screen.id, action))}`, '- tapOn:', `    id: ${quote(idOf(screen.id, action))}`);
  }
  return { journey: id, file: `${id}.yaml`, yaml: `${lines.join('\n')}\n`, gaps };
}

export const flowsOf = (model: AppModel, appId: string): Flow[] => Object.keys(model.journeys).sort().map((id) => flowOf(model, id, model.journeys[id]!, appId));
