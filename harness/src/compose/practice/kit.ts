/** The kit worker: one plain file for each component of the model, built from frontend/base with theme values (design 5.2). */
import type { AppModel, ComponentRecord } from '../../contracts/index.ts';
import { sorted, file, q, safe } from './text.ts';
import { answer, type PracticeAnswer, type PracticeFile } from './types.ts';

export function kit(model: AppModel): PracticeAnswer {
  const files = sorted(model.components).map(([name, component]) => componentFile(name, component));
  return answer(files, `${files.length} components draw every state the book names.`, {
    decisions: ['Each state has its own tone of the look; a state that waits is busy, one that cannot be used is grey.'],
  });
}

const TONES: [RegExp, string][] = [
  [/grey|disabled|blocked|cannot|not possible|off\b/i, 'disabled'], [/error|wrong|failed|refused|late/i, 'error'],
  [/success|saved|done|sent\b/i, 'success'], [/warn/i, 'warning'], [/chosen|selected|active|the place one is in|\bon\b/i, 'second'],
];

function componentFile(name: string, component: ComponentRecord): PracticeFile {
  const states = [...new Set(component.states.filter((s) => s.trim()))];
  if (!states.length) states.push('normal');
  const about = [component.job, ...component.states].join(' ');
  const typed = /typed|typing|keyboard|field|letters are written/i.test(about);
  const busy = states.filter((s) => /wait|busy|loading|sending/i.test(s));
  return {
    path: `frontend/kit/${name}.tsx`,
    content: file([
      `/** ${name}: ${safe(component.job) || 'a part of this app'} */`,
      "import type { ReactNode } from 'react';",
      "import * as base from '../base';",
      '',
      `export type ${name}State = ${states.map(q).join(' | ')};`,
      '',
      `export interface ${name}Props {`,
      `  state?: ${name}State;`,
      '  testID?: string;',
      '  /** the words it shows, already through `say` */',
      '  text?: string;',
      '  /** with it, and a testID, the whole part can be touched */',
      '  onPress?: () => unknown;',
      ...(typed ? ['  value?: string;', '  onChange?: (value: string) => void;'] : []),
      '  children?: ReactNode;',
      '}',
      '',
      `const tones = { ${states.map((s) => `${q(s)}: '${TONES.find(([test]) => test.test(s))?.[1] ?? 'card'}'`).join(', ')} } as const;`,
      '',
      '/** One set of props for each state. The gallery and the tests draw exactly these. */',
      `export const examples: Record<${name}State, ${name}Props> = {`,
      ...states.map((s) => `  ${q(s)}: { state: ${q(s)}, text: ${q(s)} },`),
      '};',
      '',
      `export function ${name}({ state = ${q(states[0]!)}, testID, text, onPress, ${typed ? 'value, onChange, ' : ''}children }: ${name}Props) {`,
      `  const busy = ${busy.length ? `[${busy.map(q).join(', ')}].includes(state)` : 'false'};`,
      ...(typed ? [
        '  if (onChange && testID) {',
        "    return <base.Field testID={testID} label={text ?? ''} value={value ?? ''} onChange={onChange} />;",
        '  }',
      ] : []),
      '  const inside = (',
      '    <base.Column testID={onPress ? undefined : testID} tone={tones[state]} corner pad={0.75} gap={0.5}>',
      '      {text ? <base.Txt>{text}</base.Txt> : null}',
      ...(typed ? ['      {value ? <base.Txt>{value}</base.Txt> : null}'] : []),
      '      {children}',
      '    </base.Column>',
      '  );',
      '  if (!onPress || !testID) return inside;',
      "  return <base.Press testID={testID} label={text ?? ''} onPress={onPress} busy={busy}>{inside}</base.Press>;",
      '}',
    ]).replace(/\n {2}const busy = false;\n/, '\n').replace('busy={busy}', busy.length ? 'busy={busy}' : ''),
  };
}
