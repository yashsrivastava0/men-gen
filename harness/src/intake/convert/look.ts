/** The chosen look: colours, fonts, motion, navigation (design 2.5, 2.8). Colour roles keep the book's names. */
import type { LookRecord, MotionStyle } from '../../contracts/index.ts';
import type { BookLook } from '../book-schema.ts';
import { byKey, screensOf, snake, type Scope } from './scope.ts';

export function chosenLook(scope: Scope): BookLook {
  const { looks, meta } = scope.book;
  return looks.find((l) => l.number === meta.chosen_look) ?? looks.find((l) => l.recommended) ?? looks[0]!;
}

export function look(scope: Scope): LookRecord {
  const l = chosenLook(scope);
  // A look describes a general family of parts (ItemRow); the app names its own (TaskRow). The rest is kept as patterns.
  const own = new Set(scope.book.components.map((c) => c.name));
  const colours: LookRecord['colours'] = byKey(l.colours, (c) => c.role, (c) => ({ light: c.light, dark: c.dark, used_for: c.used_for }));
  for (const extra of l.own_colours) {
    colours[snake(extra.name)] = { light: extra.light, dark: extra.dark, used_for: extra.used_for };
    colours[`text_on_${snake(extra.name)}`] = { light: extra.letters_light, dark: extra.letters_dark, used_for: `Letters on ${extra.name}.` };
  }
  const { character } = scope.book;
  return {
    chosen: l.number, name: l.name, idea: l.idea, colours,
    fonts: (l.fonts[0]?.uses ?? []).map((f) => ({
      role: f.role, family: f.family, points: f.points, weight: f.weight, line_height: f.line_height, note: f.note,
    })),
    corner: l.corner_points, spacing: l.spacing_points, spacing_text: l.spacing, shapes: l.shapes, depth: l.depth, icons: l.icons,
    pictures: l.pictures, touch_feedback: l.touch_feedback, sound: l.sound, motion: motion(scope, l),
    parts: byKey(l.parts.filter((p) => own.has(p.component)), (p) => p.component, (p) => ({ looks: p.looks, states: p.states })),
    spoilers: l.spoilers.map((x) => ({ would_spoil: x.would_spoil, better: x.better })),
    patterns: {
      ...byKey(scope.book.patterns.filter((p) => l.patterns.includes(p.id)), (p) => p.id, (p) => ({ topic: p.topic, name: p.name, how: p.how })),
      ...byKey(l.parts.filter((p) => !own.has(p.component)), (p) => `LOOK.${p.component}`,
        (p) => ({ topic: 'component', name: p.component, how: `${p.looks} ${p.states}`.trim() })),
    },
    character: { in_short: character.in_short, must_hold: character.must_hold, must_not: character.must_not },
    navigation: navigation(scope), chosen_assets: [], by: 'book',
  };
}

function navigation(scope: Scope): LookRecord['navigation'] {
  const places = Object.fromEntries(scope.book.people.map((p) => [p.id, screensOf(scope, p.main_places)]));
  const main = new Set(Object.values(places).flat());
  const bar = scope.book.components.find((c) => /^(Places?|Tab|Bottom|Navigation)Bar$/.test(c.name));
  const bar_on = screensOf(scope, bar?.used_on ?? []);
  const shown = bar_on.length ? bar_on : [...main].sort();
  scope.guessed.push(`navigation: ${main.size ? 'a bar at the bottom' : 'no bar'}; it stands on ${shown.join(', ') || 'no screen'} `
    + `(${bar_on.length ? `where ${bar?.name} is used` : 'the main places'})`);
  return { kind: main.size ? 'bottom-bar' : 'none', places, bar_on: main.size ? shown : [] };
}

/** The kit needs four styles by name. The book gives three in prose, in the order of their weight. */
function motion(scope: Scope, l: BookLook): MotionStyle[] {
  const names = ['confirm', 'enter', 'special'];
  const styles = l.motion.slice(0, 3).map((m, i): MotionStyle => ({
    name: names[i]!, what: m.what, why: m.why, how_fast: m.how_fast, duration_ms: duration(m.how_fast, 220),
    easing: easing(m.how_fast), without_motion: m.without_motion,
  }));
  styles.push({
    name: 'press', what: l.touch_feedback, why: 'The finger feels that it was heard.', how_fast: l.touch_feedback,
    duration_ms: duration(l.touch_feedback, 100), easing: 'ease-out', without_motion: 'The change is there at once.',
  });
  scope.guessed.push(`motion: ${styles.map((m) => `${m.name} ${m.duration_ms} ms ${m.easing}`).join(', ')}; press comes from the touch feedback`);
  return styles;
}

/** The first time that is a movement: up to 600 ms. "Stays 900 milliseconds, then closes in 240" gives 240. */
function duration(text: string, otherwise: number): number {
  const times = [...text.matchAll(/(\d+)(?= ?(?:ms|milliseconds))|closes in (\d+)/g)].map((m) => Number(m[1] ?? m[2]));
  return times.find((t) => t >= 40 && t <= 600) ?? otherwise;
}

function easing(text: string): MotionStyle['easing'] {
  if (/spring|bounce/i.test(text) && !/no (spring|bounce)/i.test(text)) return 'spring';
  if (/even|linear/i.test(text)) return 'linear';
  return /start and end|start and the end|slow at both/i.test(text) ? 'ease-in-out' : 'ease-out';
}
