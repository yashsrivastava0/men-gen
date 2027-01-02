/** Rules, messages, phone abilities, behaviour everywhere, words, components, demo rows, journeys (design 2.5). */
import type {
  AppModel, ComponentRecord, JourneyRecord, MessageRecord, PhoneRecord, RuleRecord, WordRecord,
} from '../../contracts/index.ts';
import { READY_ENDS, READY_WORDS } from '../ready-words.ts';
import { byKey, jump, pairs, screensOf, type Scope } from './scope.ts';

export function rules(scope: Scope): Record<string, RuleRecord> {
  return byKey(scope.book.rules, (r) => r.id, (r) => ({
    text: r.text, exceptions: r.exceptions, figures: r.figures, formula: r.example.formula, inputs: pairs(r.example.inputs),
    expected: r.example.expected, example_text: r.example.text, screens: screensOf(scope, r.screens), calls: r.operations,
    people: r.people, by: 'book',
  }));
}

export function messages(scope: Scope): Record<string, MessageRecord> {
  return byKey(scope.book.messages, (m) => m.id, (m) => {
    const opens = !m.opens || scope.built.has(m.opens) ? m.opens : scope.home;
    if (opens !== m.opens) scope.notBuilt.push(`${m.id}: opens ${opens} because ${m.opens} is not written`);
    return {
      when: m.when, to: m.to, to_whom: m.to_whom, channel: m.channel, text_key: m.text_key, text: m.text, opens,
      with_values: opens === m.opens ? pairs(m.with_values) : {}, switch: m.switch, if_refused: m.if_refused,
    };
  });
}

export function phone(scope: Scope): Record<string, PhoneRecord> {
  return byKey(scope.book.phone, (p) => p.ability, (p) => ({
    id: p.id, asked_when: p.asked_when, asks_with: p.asks_with, if_refused: p.if_refused, iphone: p.iphone, android: p.android,
    expo_part: p.expo_part, screens: screensOf(scope, p.screens),
  }));
}

export const everywhere = (scope: Scope): AppModel['everywhere'] =>
  byKey(scope.book.everywhere, (l) => l.id, (l) => ({ topic: l.topic, text: l.text }));

/** Everything in braces, as the app model's own check counts it. A name the app cannot fill is said by check B13. */
export const placeholdersIn = (text: string): string[] => [...new Set([...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]!))];

export function words(scope: Scope): AppModel['words'] {
  const found: Record<string, Record<string, WordRecord>> = {};
  for (const language of scope.book.meta.languages) found[language] = {};
  for (const w of scope.book.words) {
    const screen = /^SCR-[A-Za-z0-9]+/.exec(w.where)?.[0];
    if (screen && !scope.built.has(screen)) continue;
    (found[w.language] ??= {})[w.key] = { text: w.text, at: w.where, placeholders: placeholdersIn(w.text), by: 'book' };
  }
  for (const [key, texts] of Object.entries(READY_WORDS)) {
    const mine = Object.entries(found);
    // all languages of the app or none: a word missing in one is a fault of the app model
    if (!mine.length || mine.some(([language, has]) => has[key] || !texts[language.split('-')[0]!.toLowerCase()])) continue;
    for (const [language, has] of mine) has[key] = { text: texts[language.split('-')[0]!.toLowerCase()]!, at: 'every screen', placeholders: [], by: 'code' };
  }
  return found;
}

/** `Says: “No internet.”` -> the sentence; '' when the text tells what happens instead of what is said. */
const quoted = (text: string): string => /^says:\s*[“"]?(.+?)[”"]?$/i.exec(text.trim())?.[1] ?? '';

/**
 * A sentence the book gives only beside its button becomes a word too: why it is grey, what it says when it is done, without
 * internet, when no answer came. Nothing may be written in the code, so without a word each screen asked for one, or its
 * button said nothing. The book's own sentences are of one language; an app of more gets only the ready ones.
 */
export function addSentences(model: AppModel): void {
  const languages = Object.entries(model.words);
  const main = languages[0]?.[1];
  if (!main) return;
  const add = (key: string, at: string, texts: (language: string) => string | undefined) => {
    const all = languages.map(([language]) => texts(language)?.trim() ?? '');
    if (!main[key] && all.every((text) => text && !/[{}]/.test(text))) languages.forEach(([, words], i) => { words[key] = { text: all[i]!, at, placeholders: [], by: 'code' }; });
  };
  const own = (key: string, at: string, text: string) => { if (languages.length === 1) add(key, at, () => text); };
  for (const s of Object.values(model.screens)) {
    for (const [id, a] of Object.entries(s.actions)) {
      const name = `${s.name}.${id.replace(`${s.id}.`, '')}`; // Outcome looks a sentence up by the ID of its button (runtime/app/words/fill.ts)
      a.works_when.forEach((w, i) => { if (!Object.values(main).some((x) => x.text.trim() === w.says_otherwise.trim())) own(`${name}.not_${i + 1}`, id, w.says_otherwise); });
      const call = model.calls[a.call];
      if (!call?.writes) continue;
      own(`${name}.done`, id, a.says);
      own(`${name}.no_internet`, id, quoted(a.no_internet));
      own(`${name}.answer_lost`, id, quoted(a.answer_lost));
      const ready = (texts: Record<string, string>) => (language: string) => texts[language.split('-')[0]!.toLowerCase()];
      if (!a.answer_lost) add(`${name}.answer_lost`, id, ready(READY_ENDS.answer_lost));
      const crash = Object.keys(call.errors).find((code) => call.errors[code]!.status === 500);
      if (crash && !Object.entries(a.failures).some(([key, f]) => f.code === crash || key.endsWith(`.${crash}`))) add(`${name}.${crash}`, id, ready(READY_ENDS.failed));
    }
  }
}

export function components(scope: Scope): Record<string, ComponentRecord> {
  return byKey(scope.book.components, (c) => c.name, (c) => ({
    id: c.id, job: c.job, holds: c.holds, states: c.states, used_on: screensOf(scope, c.used_on), reader: c.reader, by: 'book',
  }));
}

export function demo(scope: Scope): AppModel['demo'] {
  return {
    rows: scope.book.pretend.map((row) => ({ thing: row.thing, set: row.set, values: row.values })),
    recipes: byKey(scope.book.recipes, (r) => r.thing, (r) => ({ more: r.more, empty: r.empty })),
  };
}

/** A journey through a screen that is not written cannot be walked, so it is left out and listed. */
export function journeys(scope: Scope): Record<string, JourneyRecord> {
  const whole = scope.book.paths.filter((p) => {
    const missing = [...new Set(p.steps.map((s) => s.screen).filter((id) => !scope.built.has(id)))];
    if (missing.length) scope.notBuilt.push(`the journey ${p.id} “${p.name}”: ${missing.join(', ')} not written`);
    return missing.length === 0;
  });
  return byKey(whole, (p) => p.id, (p) => ({
    name: p.name, who: p.who, starts: p.starts,
    steps: p.steps.map((s) => ({ screen: s.screen, action: s.action, does: s.does, hands_over: s.hands_over, worries: s.worries })),
    branches: p.branches.map((b) => ({
      id: b.id, at: b.at, case: b.case, way_out: b.way_out, leads_to: jump(scope, b.leads_to, b.id),
    })),
    left_half_way: p.left_half_way, others_see: p.others_see, done_when: p.done_when.map((d) => ({ id: d.id, text: d.text })),
  }));
}
