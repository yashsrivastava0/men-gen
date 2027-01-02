/** The look as code: values.ts for the theme, look.ts for the runtime, global.css for class names (Uniwind, Tailwind 4). */
import type { AppModel } from '../../contracts/index.ts';
import { HarnessError } from '../../core/index.ts';
import { block, commentText, file, quote, sortedEntries, sortedKeys } from '../shared/text.ts';
import { imports } from './code.ts';
import { boldInTheFile, drawnFamily, FONT_LINE, missingFonts, PHONE_LETTERS, stoodIn } from './fonts.ts';
import { COLOUR } from './contrast.ts';

/** Where the look names no depth of its own, its words say which is meant. */
function elevationOf(look: AppModel['look']): NonNullable<AppModel['look']['elevation']> {
  if (look.elevation) return look.elevation;
  const said = look.depth.toLowerCase();
  if (/hard|offset|brutal|solid shadow/.test(said)) return 'hard';
  if (/glow|neon/.test(said)) return 'glow';
  if (/lift|float|strong shadow|deep/.test(said)) return 'lifted';
  if (/\bline|border|outline/.test(said)) return 'line';
  if (/shadow|soft|depth|layer/.test(said)) return 'soft';
  return /tone|flat/.test(said) ? 'flat' : 'soft';
}

function pageMotionOf(look: AppModel['look']): NonNullable<AppModel['look']['page_motion']> {
  if (look.page_motion) return look.page_motion;
  const said = (look.motion.find((style) => style.name === 'enter')?.what ?? '').toLowerCase();
  if (/side|slides? in|from the (left|right)/.test(said)) return 'slide';
  if (/scale|grow|zoom/.test(said)) return 'zoom';
  if (/fade|dissolve/.test(said) && !/below|up\b|rise/.test(said)) return 'fade';
  return 'rise';
}

/** Every app has four motion styles (M5). One the look does not give is a plain one; a look's own fourth keeps its name. */
const PLAIN_MOTION = { enter: { ms: 260, easing: 'ease-out' }, press: { ms: 100, easing: 'ease-out' }, confirm: { ms: 360, easing: 'ease-out' }, special: { ms: 520, easing: 'spring' } };

function motionOf(look: AppModel['look']): Record<string, { ms: number; easing: string }> {
  const given = Object.fromEntries(look.motion.map((style) => [style.name, { ms: style.duration_ms, easing: style.easing }]));
  const ownSpecial = Object.keys(given).some((name) => !['enter', 'press', 'confirm', 'swap'].includes(name));
  const missing = Object.entries(PLAIN_MOTION).filter(([name]) => !given[name] && !(name === 'special' && ownSpecial));
  return { ...given, ...Object.fromEntries(missing) };
}

/** LookSpec of template/runtime/contract.ts, which the runtime reads. The first font of a role wins. */
function lookSpec(model: AppModel) {
  const { look } = model;
  const fonts: Record<string, { family: string; size: number; weight: number; lineHeight: number }> = {};
  for (const font of look.fonts) fonts[font.role] ??= { family: drawnFamily(model, font), size: font.points, weight: font.weight, lineHeight: font.line_height };
  return {
    name: look.name,
    colours: Object.fromEntries(sortedEntries(look.colours).map(([role, pair]) => [role, { light: colour(role, pair.light), dark: colour(role, pair.dark) }])),
    fonts,
    corner: look.corner,
    spacing: look.spacing,
    motion: motionOf(look),
  };
}

/** AppLook of template/frontend/theme/kinds.ts, which the parts of the app read: the runtime's look and what goes beyond it. */
function appLook(model: AppModel) {
  const { look } = model;
  const spec = lookSpec(model);
  const first = new Map<string, AppModel['look']['fonts'][number]>();
  for (const font of look.fonts) if (!first.has(font.role)) first.set(font.role, font);
  const fonts = Object.fromEntries(Object.entries(spec.fonts).map(([role, font]) => {
    const { tracking, caps } = first.get(role)!;
    return [role, { ...font, ...(tracking === undefined ? {} : { tracking }), ...(caps ? { caps } : {}) }];
  }));
  const pill = /pill|capsule|fully rounded|stadium/i.test(look.shapes);
  const { top, bar } = look;
  return {
    ...spec, fonts, elevation: elevationOf(look), buttonCorner: look.button_corner ?? (pill ? 999 : look.corner), transition: pageMotionOf(look),
    top: { band: top?.style === 'band', pattern: top?.pattern && top.pattern !== 'none' ? top.pattern : null, strength: top?.strength ?? 0.12, round: top?.round ?? false },
    bar: { floating: bar?.form === 'floating', mark: bar?.mark ?? 'line' },
  };
}

function colour(role: string, value: string): string {
  if (!COLOUR.test(value)) throw new HarnessError('not_valid', `The colour of "${role}" must be written as #RRGGBB.`, { role });
  return value;
}

export function lookFiles(model: AppModel): Map<string, string> {
  const spec = block(lookSpec(model));
  const ours = block(appLook(model));
  const missing = missingFonts(model);
  const said = [
    ...(Object.keys(missing).length ? [`// No file for ${Object.keys(missing).map((family) => commentText(quote(family))).join(', ')}: ${FONT_LINE} ("${PHONE_LETTERS}").`] : []),
    ...Object.entries(stoodIn(model)).map(([asked, drawn]) => `// ${commentText(quote(asked))} is not shipped: ${commentText(quote(drawn))} stands in.`),
  ];
  return new Map([
    ['frontend/theme/values.ts', file([imports('type { AppLook }', './kinds'), '', ...said, `export const values: AppLook = ${ours};`])],
    ['shared/generated/look.ts', file([imports('type { LookSpec }', '../../runtime/contract'), '', ...said, `export const look: LookSpec = ${spec};`, '',
      `/** Fonts the look asks for that the app has no file of, with the roles that wanted them: ${FONT_LINE}. */`,
      `export const missingFonts: Record<string, string[]> = ${block(missing)};`])],
    ['global.css', globalCss(model)],
  ]);
}

/** A role as part of a CSS name. Nothing but letters, digits, "_" and "-" gets through. */
const cssName = (role: string) => role.replace(/[^A-Za-z0-9_-]+/g, '-');
const cssNumber = (value: number) => (Number.isFinite(value) ? String(value) : '0');

function globalCss(model: AppModel): string {
  const spec = lookSpec(model);
  const roles = sortedKeys(spec.colours);
  const colours = (mode: 'light' | 'dark', indent: string) => roles.map((role) => `${indent}--color-${cssName(role)}: ${spec.colours[role]![mode]};`);
  const taken = new Set(roles.map(cssName));
  const fonts = Object.entries(spec.fonts).flatMap(([role, font]) => {
    const name = cssName(role);
    const line = font.lineHeight > 4 ? `${cssNumber(font.lineHeight)}px` : cssNumber(font.lineHeight);
    return [
      `  --font-${name}: ${font.family === PHONE_LETTERS ? 'system-ui' : `'${font.family.replace(/[^\p{L}\p{N} _-]+/gu, '')}'`};`,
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
    `  --radius-look-s: ${cssNumber(Math.round(spec.corner * 0.6))}px;`,
    `  --radius-look-l: ${cssNumber(spec.corner === 0 ? 0 : Math.round(spec.corner * 1.5) + 2)}px;`,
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
    ...(boldInTheFile(model) ? ['', '/* A font file that is bold in itself is not thickened again by the browser. */', '@layer base {', '  * {', '    font-synthesis-weight: none;', '  }', '}'] : []),
  ], null);
}
