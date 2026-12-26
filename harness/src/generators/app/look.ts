/** The look as code: values.ts for the theme, look.ts for the runtime, global.css for class names (Uniwind, Tailwind 4). */
import type { AppModel, LookRecord } from '../../contracts/index.ts';
import { HarnessError } from '../../core/index.ts';
import { block, file, sortedEntries, sortedKeys } from '../shared/text.ts';
import { imports } from './code.ts';
import { COLOUR } from './contrast.ts';

/** LookSpec of template/runtime/contract.ts. The first font of a role wins. */
function lookSpec(look: LookRecord) {
  const fonts: Record<string, { family: string; size: number; weight: number; lineHeight: number }> = {};
  for (const font of look.fonts) fonts[font.role] ??= { family: font.family, size: font.points, weight: font.weight, lineHeight: font.line_height };
  return {
    name: look.name,
    colours: Object.fromEntries(sortedEntries(look.colours).map(([role, pair]) => [role, { light: colour(role, pair.light), dark: colour(role, pair.dark) }])),
    fonts,
    corner: look.corner,
    spacing: look.spacing,
    motion: Object.fromEntries(look.motion.map((style) => [style.name, { ms: style.duration_ms, easing: style.easing }])),
  };
}

function colour(role: string, value: string): string {
  if (!COLOUR.test(value)) throw new HarnessError('not_valid', `The colour of "${role}" must be written as #RRGGBB.`, { role });
  return value;
}

export function lookFiles(model: AppModel): Map<string, string> {
  const spec = block(lookSpec(model.look));
  return new Map([
    ['frontend/theme/values.ts', file([imports('type { LookSpec }', '../../runtime/contract'), '', `export const values: LookSpec = ${spec};`])],
    ['shared/generated/look.ts', file([imports('type { LookSpec }', '../../runtime/contract'), '', `export const look: LookSpec = ${spec};`])],
    ['global.css', globalCss(model.look)],
  ]);
}

/** A role as part of a CSS name. Nothing but letters, digits, "_" and "-" gets through. */
const cssName = (role: string) => role.replace(/[^A-Za-z0-9_-]+/g, '-');
const cssNumber = (value: number) => (Number.isFinite(value) ? String(value) : '0');

function globalCss(look: LookRecord): string {
  const spec = lookSpec(look);
  const roles = sortedKeys(spec.colours);
  const colours = (mode: 'light' | 'dark', indent: string) => roles.map((role) => `${indent}--color-${cssName(role)}: ${spec.colours[role]![mode]};`);
  const taken = new Set(roles.map(cssName));
  const fonts = Object.entries(spec.fonts).flatMap(([role, font]) => {
    const name = cssName(role);
    const line = font.lineHeight > 4 ? `${cssNumber(font.lineHeight)}px` : cssNumber(font.lineHeight);
    return [
      `  --font-${name}: '${font.family.replace(/[^\p{L}\p{N} _-]+/gu, '')}';`,
      // `text-<name>` is a colour when a colour has this name too, so the size then has no class of its own.
      ...(taken.has(name) ? [] : [`  --text-${name}: ${cssNumber(font.size)}px;`, `  --text-${name}--line-height: ${line};`]),
    ];
  });
  return file([
    '/* GENERATED from shared/model/. Do not edit. */',
    "@import 'tailwindcss';",
    "@import 'uniwind';",
    '',
    '@theme {',
    ...colours('light', '  '),
    ...fonts,
    `  --radius-look: ${cssNumber(spec.corner)}px;`,
    `  --spacing-look: ${cssNumber(spec.spacing)}px;`,
    '}',
    '',
    '@layer theme {',
    '  :root {',
    '    @variant light {',
    ...colours('light', '      '),
    '    }',
    '    @variant dark {',
    ...colours('dark', '      '),
    '    }',
    '  }',
    '}',
  ], null);
}
