/** The 13 roles: tools, leases, what each may read, its skills (design 5.2 and 4.10). */
import type { RoleDefinition, RoleName } from '../contracts/index.ts';
import { ROLES } from '../contracts/index.ts';
import { artDirector } from './art-director.ts';
import { backend } from './backend.ts';
import { calls } from './calls.ts';
import { data } from './data.ts';
import { editor } from './editor.ts';
import { example } from './example.ts';
import { fixer } from './fixer.ts';
import { kit } from './kit.ts';
import { reviewer } from './reviewer.ts';
import { rules } from './rules.ts';
import { screen } from './screen.ts';
import { sharedFixer } from './shared-fixer.ts';
import { testWriter } from './test-writer.ts';

const BY_NAME: Record<RoleName, RoleDefinition> = {
  'art-director': artDirector, rules, calls, data, kit, example, screen, 'test-writer': testWriter,
  reviewer, 'shared-fixer': sharedFixer, fixer, editor, backend,
};

export function roleOf(name: RoleName): RoleDefinition {
  return BY_NAME[name];
}

export const allRoles: RoleDefinition[] = ROLES.map(roleOf);

/** Nobody reads these. In `node_modules` only type files (`.d.ts`) are open, read only. */
export const NEVER_READ = ['.env', '.git/', '.npmrc', 'node_modules/'];

/** Nobody writes these, whatever the lease says (design 5.2). Folders end with "/". */
export const NEVER_WRITE = [
  '.git/', 'app/', 'frontend/base/', 'frontend/theme/index.ts', 'frontend/theme/values.ts', 'global.css', 'node_modules/', 'runtime/',
  'shared/changes/', 'shared/generated/', 'shared/model/', 'spec/', 'tests/generated/',
  'app.config.ts', 'babel.config.js', 'eslint.config.js', 'jest.config.js', 'metro.config.js', 'package.json', 'playwright.config.ts', 'tsconfig.json',
];
