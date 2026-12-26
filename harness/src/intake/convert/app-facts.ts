/** App facts and roles (design 2.5). */
import type { AppFacts, RoleRecord } from '../../contracts/index.ts';
import { byKey, screensOf, type Scope } from './scope.ts';

/** The day of the latest moment in the typical demo rows (design 2.12). */
export function storyDay(scope: Scope): string {
  const moments = scope.book.pretend.filter((row) => row.set === 'typical')
    .flatMap((row) => Object.values(row.values))
    .filter((v): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)).sort();
  const day = moments.at(-1)?.slice(0, 10) ?? '2027-01-01';
  scope.guessed.push(`story_day ${day}: ${moments.length ? 'the latest moment in the typical demo rows' : 'no moment in the demo rows, a fixed day'}`);
  return day;
}

export function appFacts(scope: Scope, answers: { country: string | null; currency: string | null }): AppFacts {
  const { meta } = scope.book;
  const slug = meta.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
  return {
    name: meta.name, slug, scheme: slug.replaceAll('-', '').replace(/^(?=\d)/, 'app'),
    languages: [meta.language, ...meta.languages.filter((l) => l !== meta.language)],
    currency: answers.currency, country: answers.country, story_day: storyDay(scope), about: scope.book.app.map((l) => l.text),
  };
}

export function roles(scope: Scope): Record<string, RoleRecord> {
  return byKey(scope.book.people, (p) => p.id, (p) => {
    const places = screensOf(scope, p.main_places);
    if (p.first_screen && !scope.built.has(p.first_screen)) {
      scope.notBuilt.push(`${p.name}: the first screen ${p.first_screen} is not written; ${places[0] ?? 'none'} is used`);
    }
    return {
      name: p.name, who: p.lines.map((l) => l.text),
      first_screen: scope.built.has(p.first_screen) ? p.first_screen : (places[0] ?? null), main_places: places,
    };
  });
}
