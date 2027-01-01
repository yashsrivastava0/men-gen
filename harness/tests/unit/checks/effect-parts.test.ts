/** HR-24 sends a worker to the effect parts of "@kit": they must exist, and the libraries stay refused when used directly. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { runHouseRules } from '../../../src/checks/house/index.ts';
import { openSource } from '../../../src/checks/source.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { referenceModel } from './model.ts';

const model = referenceModel();
const ctx = { model, screen: model.screens['SCR-003']!, classes: new Set<string>(), spoken: new Set<string>() };
const file = (path: string) => readFile(join(HARNESS_ROOT, 'template', path), 'utf8');
const LIBRARIES = ['expo-blur', 'expo-glass-effect', 'expo-mesh-gradient', 'expo-linear-gradient', '@shopify/react-native-skia'];
const refusals = (path: string, lib: string) => runHouseRules(openSource(path, `import { X } from '${lib}';`), ctx).filter((p) => p.check === 'HR-24');

it('a screen and a kit part may still not use an effect library, and are told which part to use', async () => {
  const index = await file('frontend/base/index.ts');
  const [list, sheet] = [await file('frontend/base/api.txt'), await file('runtime/api-sheet.txt')];
  for (const path of ['frontend/screens/SCR-003/Screen.tsx', 'frontend/kit/Card.tsx']) {
    for (const lib of LIBRARIES) {
      const [refused, ...more] = refusals(path, lib);
      expect([refused !== undefined, more.length], `${lib} in ${path}`).toEqual([true, 0]);
      const parts = refused!.message.match(/\b[A-Z]\w+Surface\b/g) ?? [];
      expect(parts, refused!.message).toEqual(['GradientSurface', 'GlassSurface']);
      for (const part of parts) {
        expect(index).toContain(`export { ${part},`);
        expect(list).toContain(`<${part} `);
        expect(sheet).toContain(part);
      }
    }
  }
  for (const path of ['frontend/screens/SCR-003/Screen.tsx', 'frontend/kit/Card.tsx']) {
    const own = "import { BarChart, GlassSurface, GradientSurface } from '@kit';";
    expect(runHouseRules(openSource(path, own), ctx)).toEqual([]);
  }
  expect(list).toContain('<BarChart ');
  expect(index).toContain('export { BarChart,');
});

it('the roles that draw load a depth skill that names the effect parts, and a pictures skill that covers a person\'s own photo', async () => {
  const skills = createSkills(join(HARNESS_ROOT, 'skills'));
  for (const name of ['kit', 'editor'] as const) expect(roleOf(name).skills).toEqual(expect.arrayContaining(['depth', 'pictures']));
  // a screen worker reads the rule in its role text and opens the skills when it needs more
  for (const name of ['example', 'screen'] as const) expect(roleOf(name).listed).toEqual(expect.arrayContaining(['depth', 'pictures']));
  const text = await readFile(join(HARNESS_ROOT, 'src/context/prompts/screen.txt'), 'utf8');
  for (const part of ['GradientSurface', 'GlassSurface', 'MeshSurface']) expect(text).toContain(part);
  const [depth, pictures] = [(await skills.load('depth')).text, (await skills.load('pictures')).text];
  expect(depth).toContain('<GradientSurface ');
  expect(depth).toContain('<GlassSurface>');
  expect(depth).not.toContain('Drawing with LinearGradient');
  expect(pictures).toContain('phone.photos.pick()');
  expect(pictures).toContain('the id as it is');
});
