/** A worker's package is short, says nothing twice, and a fresh conversation knows what was looked at (design 6.2 to 6.9). */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HarnessConfig, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, newId } from '../../../src/core/index.ts';
import { appBlock } from '../../../src/context/app-block.ts';
import { createContext } from '../../../src/context/index.ts';
import { kitLines } from '../../../src/context/kit-lines.ts';
import { signatures } from '../../../src/context/signatures.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';

const task = (o: Partial<TaskRecord>): TaskRecord => ({
  id: newId('tsk'), build: newId('bld'), kind: 'screen', role: 'screen', phase: '4', title: 'Build a screen', screen: null, screens: [], group: null, area: null,
  attempt: 1, lease: [], files: [], conversations: [], tries: {}, seen_revision: 0, change: null, brief: {}, outcome: null, ...o,
}) as TaskRecord;

async function setUp() {
  const model = await sampleModel('box-by-box');
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'pack-')), 'box-by-box');
  const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
  const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
  const put = async (path: string, text: string) => {
    await mkdir(join(paths.live, path, '..'), { recursive: true });
    await writeFile(join(paths.live, path), text);
  };
  return { model, paths, context, put };
}

describe('the kit as the compiler reads it', () => {
  it('keeps doc comments, types and heads of functions and arrows, and leaves out bodies and the gallery\'s examples', () => {
    const lines = signatures('Card.tsx', [
      "import { View } from 'react-native';",
      '/** how a card looks */', "export type Tone = 'calm' | 'loud';",
      'export interface CardProps { tone?: Tone }',
      '/** one for each state */', 'export const examples: Record<Tone, CardProps> = { calm: {}, loud: {} };',
      '/** A card. */', 'export function Card({ tone }: CardProps) {', '  const hidden = 1;', '  return <View />;', '}',
      'export const Row = memo(({ tone }: CardProps) => <View />);',
      'export const GAP = 8;',
      'function helper() {}',
    ].join('\n')).join('\n');
    expect(lines).toContain("/** how a card looks */\nexport type Tone = 'calm' | 'loud';");
    expect(lines).toContain('export interface CardProps { tone?: Tone }');
    expect(lines).toContain('/** A card. */\nexport function Card({ tone }: CardProps)');
    expect(lines).toContain('export const Row = memo(({ tone }: CardProps) =>');
    expect(lines).toContain('export const GAP = 8');
    for (const left of ['hidden', 'return', 'examples', 'one for each state', 'helper', 'import']) expect(lines).not.toContain(left);
  });
});

describe('the kit as a screen worker uses it', () => {
  it('is one tag for each part, with short choices written out, words on props below, and no stub', () => {
    const lines = kitLines('Card.tsx', [
      "export type Tone = 'calm' | 'loud';", 'interface Base { testID?: string }',
      'export interface CardProps extends Base {', '  /** already formatted */', '  title: string;', '  tone?: Tone;', '  onPress?: () => void;', '}',
      'export const examples: Record<Tone, CardProps> = {} as never;',
      '/** A card. */', 'export function Card({ tone }: CardProps) { return null; }',
    ].join('\n'));
    expect(lines).toEqual(["<Card  title: string  tone?: 'calm' | 'loud'  onPress?: () => void  testID?: string>   A card.", '   title: already formatted']);
    // a list of things to hand in: without their fields each screen opened the file
    expect(kitLines('Chips.tsx', ['export interface Chip { value: string; hint?: string }', 'export interface ChipsProps { options?: readonly Chip[] }',
      'export function Chips({ options }: ChipsProps) { return null; }'].join('\n'))).toEqual(['<Chips  options?: readonly Chip[]>', '   Chip: { value: string; hint?: string }']);
    expect(kitLines('Card.tsx', 'export const isStub = true;\nexport function Card() { return null; }')).toEqual([]);
  });
});

describe('nothing is said twice', () => {
  it('once the kit is written the book\'s description of its parts is gone and their signatures stand instead', async () => {
    const { model, paths, put } = await setUp();
    const part = Object.keys(model.components).sort()[0]!;
    const before = await appBlock(model, paths.live, 'HOUSE');
    await put(`frontend/kit/${part}.tsx`, `export function ${part}(props: { title: string }) { return null; }\n`);
    const after = await appBlock(model, paths.live, 'HOUSE');
    expect(before).toContain(`- ${part}: `);
    expect(after).not.toContain(`- ${part}: `);
    expect(after).toContain(`<${part}  title: string>`);
    expect(after.length).toBeLessThan(before.length);
  });

  it('a screen worker reads the other ways of a journey in its sheet, not again in the group', async () => {
    const { model, paths, context } = await setUp();
    const journey = Object.values(model.journeys).find((j) => j.branches.length)!;
    const screen = journey.steps[journey.branches[0]!.at - 1]!.screen;
    const built = await context.build(task({ screen, group: model.screens[screen]!.group }), { appDir: paths.live, model, notes: [] });
    expect(built.group).not.toContain('or at ');
    expect(built.task).toContain('WHEN A JOURNEY GOES ANOTHER WAY HERE');
    expect(built.task).toContain(journey.branches[0]!.way_out);
  });
});

describe('no turn is spent finding what is known', () => {
  it('a rules worker is shown the files it fills; a screen worker is not', async () => {
    const { model, paths, context, put } = await setUp();
    await put('shared/rules/dates.ts', 'export const late = () => false; // stub\n');
    const o = { appDir: paths.live, model, notes: [] };
    const rules = await context.build(task({ role: 'rules', kind: 'rules', phase: '2a' }), o);
    expect(rules.task).toContain('--- shared/rules/dates.ts\nexport const late = () => false; // stub');
    const screen = Object.keys(model.screens).sort()[0]!;
    expect((await context.build(task({ screen }), o)).task).not.toContain('--- shared/rules/dates.ts');
  });

  it('a fresh conversation is told what the earlier one already looked at', async () => {
    const { paths, context } = await setUp();
    const looked = [`${paths.live}/frontend/kit/Card.tsx lines 1-20 of 20`, 'grep "useCall": runtime/calls.ts'];
    const text = await context.handover(task({ brief: { looked } }), { appDir: paths.live, lastResults: [] });
    expect(text).toContain('ALREADY LOOKED AT');
    expect(text).toContain('\nfrontend/kit/Card.tsx lines 1-20 of 20\ngrep "useCall": runtime/calls.ts');
  });
});
