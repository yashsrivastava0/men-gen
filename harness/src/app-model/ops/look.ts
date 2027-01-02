/** look.set: colours, fonts, corner, spacing, motion, component looks, navigation, chosen assets. */
import { z } from 'zod';
import { fontCatalogue, letterPairs, signNames, signShapes } from '../../core/index.ts';
import { placesAtMost } from '../check.ts';
import { colourPair, lookRecord, motionStyle } from '../schema-records.ts';
import { list, operation, refuse, same, type Operation } from './draft.ts';
import { lookShape } from './look-shape.ts';

const HEX = /^#[0-9a-fA-F]{6}$/;
const LEAST = 4.5;
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** the closest colour to `front` that can be read on `ground` */
export function nearestReadable(front: string, ground: string): string {
  const parts = [1, 3, 5].map((i) => parseInt(front.slice(i, i + 2), 16));
  const target = contrast('#000000', ground) > contrast('#ffffff', ground) ? 0 : 255;
  for (let step = 0; step <= 50; step += 1) {
    const hex = `#${parts.map((c) => Math.round(c + ((target - c) * step) / 50).toString(16).padStart(2, '0')).join('')}`;
    if (contrast(hex, ground) >= LEAST) return hex;
  }
  return target ? '#ffffff' : '#000000';
}

const { says: SAYS, families } = fontCatalogue();
const SHIPPED = families.map((one) => one.family);
/** "Inter: neutral interface sans; body. Lora: …": the list a worker chooses from. */
export const FONT_LIST = SHIPPED.map((family) => `${family} (${SAYS[family] ?? 'no description'})`).join(', ');
const PHONE_FONT = /^system(-ui)?$/i;

/** A worker may only name letters the app can draw: a family the harness ships, the owner's own file, or the phone's. */
function checkFamilies(fonts: { family: string }[], owned: string[]): void {
  const known = new Map([...SHIPPED, ...owned].map((family) => [family.trim().toLowerCase(), family]));
  for (const font of fonts) {
    const wanted = font.family.trim();
    if (PHONE_FONT.test(wanted)) continue;
    const found = known.get(wanted.toLowerCase());
    if (!found) refuse('font_missing', `The app has no font "${wanted}". Choose one of these: ${[...owned, ...SHIPPED].join(', ')}; or system-ui for the phone's own letters.`);
    font.family = found;
  }
}

export const lookOps: Operation[] = [
  operation({
    op: 'look.set', about: `Changes the look. \`colours\`, \`motion\`, \`parts\`, \`patterns\` are merged by name; every other value is replaced. The app can draw only these font families (and system-ui): ${FONT_LIST}. \`navigation.kind\`: bottom-bar (up to 5 places), side-menu (a Menu button and a panel, up to 8), hub (the first place shows tiles of the others, up to 8) or none. The example shows the shape of every value, not a taste.`, who: ['art-director', 'editor', 'code'],
    args: lookRecord.omit({ by: true, colours: true, motion: true, navigation: true }).partial().extend({
      colours: z.record(z.string(), colourPair.partial().strict()).optional(), motion: z.array(motionStyle).optional(),
      navigation: lookRecord.shape.navigation.partial().strict().optional(), drop_colours: list.optional(),
    }).shape,
    example: {
      colours: { main: { light: '#1F5A3D', dark: '#7BD6A0' }, on_main: { light: '#FFFFFF', dark: '#0B2A1B' } },
      fonts: [
        { role: 'title', family: 'Young Serif', points: 24, weight: 400, line_height: 1.25, note: 'Titles of pages and sections', tracking: -0.02 },
        { role: 'body', family: 'Commissioner', points: 16, weight: 400, line_height: 1.45, note: 'Sentences and fields' },
      ],
      corner: 12, button_corner: 999, spacing: 8, elevation: 'line', page_motion: 'slide',
      top: { style: 'band', pattern: 'tiles', strength: 0.12, round: false }, bar: { form: 'floating', mark: 'pill' }, app_icon: 'coffee',
      motion: [{ name: 'press', what: 'The touched thing darkens', why: 'Answers the touch', how_fast: 'very quick', duration_ms: 100, easing: 'ease-out', without_motion: 'The colour changes at once' }],
      character: { in_short: 'A quiet counter with one bright sign.', must_hold: ['One strong colour, used rarely'], must_not: ['Shadows'] },
      parts: { ItemRow: { looks: 'Paper, a thin line below, the price on the right', states: 'pressed: a little darker; off: half as strong' } },
      navigation: { kind: 'bottom-bar' }, pictures: 'Daylight, close, plain ground, quiet',
    },
    shape: (args, model) => lookShape(args, model.look),
    run(d, { colours = {}, motion = [], parts, navigation, patterns, drop_colours: drop = [], ...rest }) {
      const look = d.model.look;
      const before = structuredClone(look);
      if (rest.fonts && (d.ctx.actor === 'art-director' || d.ctx.actor === 'editor')) {
        checkFamilies(rest.fonts, Object.values(d.model.assets).filter((asset) => asset.kind === 'font').map((asset) => asset.title.replace(/ w[1-9]00$/i, '')));
      }
      if (rest.app_icon && !signShapes(rest.app_icon)) {
        const words = rest.app_icon.split('-');
        const like = signNames().filter((name) => name.split('-').some((word) => words.includes(word))).slice(0, 8);
        if (signNames().length) refuse('bad_args', `The icon library has no "${rest.app_icon}". ${like.length ? `Like it: ${like.join(', ')}.` : 'Take a plain word for a thing, such as coffee, leaf, dumbbell, book-open, key-round.'}`);
      }
      for (const [role, pair] of Object.entries(colours)) {
        const now = look.colours[role];
        if (!now && (!pair.light || !pair.dark)) refuse('bad_args', `The new colour ${role} needs \`light\` and \`dark\`.`);
        for (const v of [pair.light, pair.dark]) if (v !== undefined && !HEX.test(v)) refuse('bad_args', `"${v}" is no colour. Write #RRGGBB.`);
        look.colours[role] = { light: '', dark: '', used_for: '', ...now, ...pair };
      }
      if (drop.length && d.ctx.add_only) refuse('add_only', 'No colour is removed while screens are built side by side.');
      drop.forEach((role) => { delete look.colours[role]; });
      const dim = letterPairs(Object.keys(look.colours)).filter(([front, back]) => front in colours || back in colours).flatMap(([front, back]) => (['light', 'dark'] as const).flatMap((mode) => {
        const [a, b] = [look.colours[front]![mode], look.colours[back]![mode]];
        const ratio = HEX.test(a) && HEX.test(b) ? contrast(a, b) : LEAST;
        return ratio < LEAST ? [{ front, back, mode, a, b, ratio }] : [];
      }));
      if (dim.length) {
        const words = dim.slice(0, 6).map((p) => `${p.front} ${p.a} on ${p.back} ${p.b} (${p.mode}) has a contrast of ${p.ratio.toFixed(1)}. The nearest that can be read: ${nearestReadable(p.a, p.b)}.`);
        const names = dim.some((p) => p.front in colours && ['quiet', 'muted'].includes(p.front)) ? ' `quiet` and `muted` are names of letters; a quiet surface needs another name, such as soft.' : '';
        refuse('contrast', `letters need ${LEAST}. ${words.join(' ')}${names} Give grounds and letters that go together in one call.`);
      }
      for (const style of motion) {
        const i = look.motion.findIndex((m) => m.name === style.name);
        if (i < 0) look.motion.push(style); else look.motion[i] = style;
      }
      Object.assign(look.parts, parts);
      Object.assign(look.patterns, patterns);
      Object.assign(look.navigation, navigation);
      const most = placesAtMost(look.navigation.kind);
      for (const [role, places] of Object.entries(look.navigation.places)) if (places.length > most) refuse('bad_args', `The bar of ${role} holds at most ${most} places, not ${places.length}.`);
      Object.assign(look, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
      if (same(before, look)) return d.already('the look has these values');
      look.by = d.ctx.by;
      d.touch('look');
    },
  }),
];
