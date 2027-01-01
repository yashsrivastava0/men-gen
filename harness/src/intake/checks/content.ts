/** B13 to B17, B20, B24 to B26: words, layouts, orphans, look and open holes. */
import type { IntakeItem } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { placeholdersIn } from '../convert/app-wide.ts';
import { item, twice } from './item.ts';

const AGAIN = 'Let agent 3 mend these places.';

const FILLED = /^[A-Za-z_][A-Za-z0-9_.]*$/; // what the app can put a value into (template/runtime/app/words/fill.ts)

export function checkWords(book: Book): IntakeItem[] {
  const perLanguage = book.meta.languages.map((l) => new Set(book.words.filter((w) => w.language === l).map((w) => w.key)));
  const all = new Set(book.words.map((w) => w.key));
  const wrong = twice(book.words.map((w) => `${w.language} ${w.key}`)).map((k) => `${k} stands twice`);
  book.meta.languages.forEach((l, i) => [...all].filter((k) => !perLanguage[i]!.has(k)).forEach((k) => wrong.push(`${k} is missing in ${l}`)));
  // `{flat name}` would stand on the screen as it is written: the app fills only a name without spaces
  book.words.forEach((w) => placeholdersIn(w.text).filter((x) => !FILLED.test(x))
    .forEach((x) => wrong.push(`${w.key} (${w.language}): {${x}} is no name the app can fill`)));
  const named = new Set(book.words.map((w) => w.where));
  for (const w of book.works) {
    w.parts.filter((p) => p.says && !named.has(p.id)).forEach((p) => wrong.push(`${p.id} has no word`));
    w.actions.filter((a) => a.label && !named.has(a.id)).forEach((a) => wrong.push(`${a.id} has no word`));
  }
  const ids = new Set<string>([...book.routes, ...book.messages, ...book.phone, ...book.people, ...book.everywhere, ...book.rules,
    ...book.components, ...book.things.flatMap((t) => [t, ...t.states, ...t.fields]),
    ...book.works.flatMap((w) => [...w.parts, ...w.inputs, ...w.actions, ...w.moments, ...w.actions.flatMap((a) => a.failures)])].map((x) => x.id));
  const loose = book.words.filter((w) => !w.where || !ids.has(w.where)).map((w) => `${w.key}: no owner`);
  const lines = book.works.flatMap((w) => w.parts).flatMap((p) => {
    const ends = new Set(p.sources.map((s) => s.split('.').at(-1)));
    return placeholdersIn(p.says).filter((x) => !ends.has(x)).map((x) => `${p.id}: {${x}} has no source of that name`);
  });
  return [
    item('B13', 'block', wrong, 'Some texts of the app are missing, stand twice or hold a value that cannot be filled in.', AGAIN, 'Every text is there once, in every language.'),
    item('B14', 'warn', [...loose, ...lines], 'Some texts have no owner, or a value in them has no source of that name.',
      'Nothing: the screen worker chooses the value and says so.', 'Every text has an owner and every value a source.'),
  ];
}

export function checkLayouts(book: Book): IntakeItem[] {
  const components = new Set(book.components.map((c) => c.name));
  const unknown: string[] = [];
  const left: string[] = [];
  for (const w of book.works) {
    const ids = [...w.parts, ...w.inputs, ...w.actions].map((x) => x.id);
    const layouts = book.screen_looks.find((x) => x.id === w.id)?.layouts ?? [];
    for (const l of layouts) {
      for (const p of l.zones.flatMap((z) => z.parts)) {
        if (p.part && !ids.includes(p.part)) unknown.push(`${l.id}: ${p.part}`);
        if (p.component && !components.has(p.component)) unknown.push(`${l.id}: ${p.component}`);
      }
    }
    const chosen = layouts.find((l) => l.recommended) ?? layouts[0];
    const placed = new Set(chosen?.zones.flatMap((z) => z.parts.map((p) => p.part)));
    if (chosen) left.push(...ids.filter((id) => !placed.has(id)));
  }
  return [
    item('B15', 'block', unknown, 'Some layouts name a part or component that does not exist.', AGAIN, 'Layouts name only what exists.'),
    item('B16', 'warn', left, 'The layouts leave these parts out.', 'Nothing: the screen worker places them.', 'The layouts place every part.'),
  ];
}

export function checkOrphans(book: Book): IntakeItem[] {
  const jumps = new Set([
    ...book.works.flatMap((w) => [...w.moments.map((m) => m.leads_to), ...w.actions.flatMap((a) => [a.leads_to,
      ...a.other_ways.map((o) => o.leads_to), ...a.failures.map((f) => f.leads_to)])]),
    ...book.messages.map((m) => m.opens), ...book.people.flatMap((p) => [p.first_screen, ...p.main_places]),
  ]);
  const alone = book.works.map((w) => book.routes.find((r) => r.id === w.id))
    .filter((r) => r && !jumps.has(r.id) && r.opened_from.length === 0 && r.from_outside.length === 0).map((r) => r!.id);
  const refs = new Set([...book.operations.flatMap((o) => [...o.ins, ...o.outs]).map((v) => v.ref.split('.')[0]),
    ...book.things.flatMap((t) => t.fields.map((f) => f.refers_to)), ...book.shared.flatMap((x) => x.fields.map((f) => f.refers_to))]);
  const ruled = new Set([...book.works.flatMap((w) => [...w.rules, ...w.parts.flatMap((p) => p.rules)]), ...book.briefs.flatMap((x) => x.rules)]);
  const placed = new Set(book.screen_looks.flatMap((l) => l.layouts).flatMap((l) => l.zones).flatMap((z) => z.parts.map((p) => p.component)));
  const unused = [
    ...book.operations.filter((o) => o.screens.length === 0).map((o) => `call ${o.name}`),
    ...book.things.filter((t) => t.screens.length === 0 && !refs.has(t.name)).map((t) => `thing ${t.name}`),
    ...book.rules.filter((r) => r.screens.length === 0 && r.operations.length === 0 && !ruled.has(r.id)).map((r) => `rule ${r.id}`),
    ...book.components.filter((c) => c.used_on.length === 0 && !placed.has(c.name)).map((c) => `component ${c.name}`),
    ...book.shared.filter((x) => x.read_by.length === 0).map((x) => `shared value ${x.name}: no screen reads it`),
  ];
  return [
    item('B17', 'warn', alone, 'Nothing opens these screens.', 'Let agent 3 say how one gets there.', 'Every screen has a way in.'),
    item('B17', 'info', unused, 'The app does not use these.', 'Nothing.', 'Every call, thing, rule, component and shared value is used.'),
  ];
}

const RTL = /^(ar|he|fa|ur)\b/;
export function checkLookAndHoles(book: Book): IntakeItem[] {
  const look = book.looks.find((l) => l.number === book.meta.chosen_look) ?? book.looks.find((l) => l.recommended);
  const colour = (role: string) => look?.colours.find((c) => c.role === role);
  const weak: string[] = look ? [] : ['no look is chosen'];
  const pairs: [string, string][] = [['text', 'ground'], ['text', 'card'], ['quiet_text', 'ground'],
    ...['main', 'second', 'success', 'warning', 'error'].map((r): [string, string] => [`text_on_${r}`, r])];
  for (const [letters, ground] of pairs) {
    for (const mode of ['light', 'dark'] as const) {
      const ratio = contrast(colour(letters)?.[mode], colour(ground)?.[mode]);
      if (ratio !== null && ratio < 4.5) weak.push(`${letters} on ${ground}, ${mode}: ${ratio.toFixed(1)} to 1`);
    }
  }
  book.people.filter((p) => p.main_places.length > 5).forEach((p) => weak.push(`${p.name}: more than 5 places in the bar`));
  const open = [...book.flags.map((f) => `${f.where}: ${f.text}`), ...book.works.flatMap((w) => w.still_open.map((t) => `${w.id}: ${t}`)),
    ...book.open_points.filter((p) => !p.answer).map((p) => `${p.id}: ${p.question}`)];
  return [
    item('B24', 'warn', weak, 'The chosen look has weak places.', 'Nothing: the art director mends them.', 'The colours of the look can be read.'),
    item('B25', 'warn', book.meta.languages.filter((l) => RTL.test(l)), 'This language is written from right to left. It is not tested.', 'Try the app by hand.', 'No language from right to left.'),
    item('B26', 'warn', open, 'The book leaves these points open. Its stand-ins are built.', 'Answer them in agent 3 when they matter.', 'The book leaves nothing open.'),
  ];
}

function contrast(a?: string, b?: string): number | null {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
  if (!a || !b || !/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return null;
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
