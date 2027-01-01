/** The two other kinds of navigation: a side menu and a hub (M3). They hold up to 8 places, the bar holds 5. */
import { describe, expect, it } from 'vitest';
import { checkModel } from '../../../src/app-model/check.ts';
import { appOutputs } from '../../../src/generators/app/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { model, screen } from './model.ts';

const IDS = [1, 2, 3, 4, 5, 6].map((n) => `SCR-00${n}`);

function six(kind: AppModel['look']['navigation']['kind']): AppModel {
  const app = model(IDS.map((id, i) => screen(id, `place_${i + 1}`, `/p${i + 1}`, { main: true })));
  app.look.navigation = { kind, places: { 'ROL-001': IDS }, bar_on: [] };
  return app;
}

describe('navigation kinds', () => {
  it.each(['side-menu', 'hub'] as const)('%s reaches the app with all six places', (kind) => {
    const routes = appOutputs(six(kind)).get('shared/generated/routes.ts') as string;
    expect(routes).toContain(`kind: "${kind}"`);
    expect(routes).toContain('"place_6"');
    expect(checkModel(six(kind)).filter((p) => p.id === 'places')).toEqual([]);
  });

  it('a bottom bar still holds five', () => {
    expect(checkModel(six('bottom-bar')).filter((p) => p.id === 'places').length).toBe(1);
    expect(() => appOutputs(six('bottom-bar'))).toThrow('has 6 places; 5 is the most');
  });
});
