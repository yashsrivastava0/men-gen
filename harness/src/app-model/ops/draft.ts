/** The scratch copy one call of operations works on, and the rules all operations share (design 2.6). */
import { z } from 'zod';
import type { AppModel, ModelOpName, OpActor, OpContext } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';
import { allIds, placeholdersIn } from '../check.ts';

/** Stops the whole call: none of its operations is applied. */
export class Refusal extends Error {
  readonly code: string;
  constructor(code: string, why: string) { super(why); this.code = code; }
}
export function refuse(code: string, why: string): never { throw new Refusal(code, why); }

export const same = (a: unknown, b: unknown): boolean => canonicalJson(a ?? null) === canonicalJson(b ?? null);
const empty = (v: unknown): boolean => v === undefined || v === '' || v === null || v === 0 || v === 'unknown' || (typeof v === 'object' && Object.keys(v as object).length === 0);
const show = (v: unknown): string => { const t = JSON.stringify(v) ?? 'nothing'; return t.length > 300 ? `${t.slice(0, 300)}…` : t; };

export class Draft {
  readonly model: AppModel;
  readonly ctx: OpContext;
  readonly touched = new Set<string>();
  readonly warnings: string[] = [];
  readonly dropped = new Map<string, number>(); // what was removed -> index of the operation
  index = 0;
  why = ''; // of the operation that runs now
  changed = false;
  assigned: Record<string, unknown> = {}; // IDs code chose, kept in the applied operation so that a replay gives the same

  constructor(model: AppModel, ctx: OpContext) { this.model = structuredClone(model); this.ctx = ctx; }

  touch(...ids: string[]): void { ids.forEach((id) => this.touched.add(id)); this.changed = true; }
  already(what: string): void { this.warnings.push(`Already so: ${what}. Nothing was changed.`); }
  warn(text: string): void { this.warnings.push(text); }

  /** gone for good: the ID is kept in `removed` */
  retire(id: string, name = id): void {
    if (id && !this.model.removed.includes(id)) this.model.removed = [...this.model.removed, id].sort();
    this.dropped.set(name, this.index);
    this.touch(name);
  }
  fresh(id: string): void {
    if (this.model.removed.includes(id)) refuse('removed_id', `${id} was removed before and is never used again. Leave the ID out and one is chosen, or take another name.`);
  }
  /** SCR-H01, RUL-H01, OP-H01, SCR-006.tH1: never one that exists or existed */
  newId(prefix: string, digits = 2): string {
    const used = new Set([...allIds(this.model), ...this.model.removed]);
    for (let n = 1; ; n += 1) { const id = `${prefix}${String(n).padStart(digits, '0')}`; if (!used.has(id)) return id; }
  }
  /** a given ID must have the harness form, unless code itself brings a book's */
  givenId(id: string | undefined, prefix: string, digits = 2): string {
    const chosen = id ?? this.newId(prefix, digits);
    if (id && !id.startsWith(prefix) && this.ctx.actor !== 'code' && this.ctx.actor !== 'intake') refuse('bad_args', `A new ID starts with ${prefix}. Leave \`id\` out and one is chosen.`);
    this.fresh(chosen);
    this.assigned.id = chosen;
    return chosen;
  }
  bookFact(by: string, what: string): void {
    if (by === 'book' && !this.ctx.user_change) refuse('book_fact', `${what} is written in the book. Only a change the user asked for may alter it. Use \`request\` if you think the book is wrong.`);
  }
  clash(what: string, now: unknown): never { return refuse('clash', `${what} exists already with other values: ${show(now)}. Use it as it is, or take another name.`); }

  /**
   * Changes values of one record. `free`: settings that are no book facts. `fixed`: names and types, which stay while
   * screens are built side by side. A value the book left empty may be filled.
   */
  change<T extends object>(id: string, record: T, set: Partial<T>, o: { free?: string[]; fixed?: string[] } = {}): boolean {
    const row = record as Record<string, unknown>;
    const differs = Object.entries(set).filter(([k, v]) => v !== undefined && !same(row[k], v));
    if (!differs.length) { this.already(id); return false; }
    for (const [key, value] of differs) {
      if (this.ctx.add_only && o.fixed?.includes(key) && !empty(row[key])) refuse('add_only', `${key} of ${id} is ${show(row[key])}. While screens are built side by side it cannot become ${show(value)}: only add or correct.`);
      if (!o.free?.includes(key) && !empty(row[key])) this.bookFact(String(row.by ?? ''), `${key} of ${id}`);
    }
    const onlyFree = differs.every(([k]) => o.free?.includes(k));
    for (const [key, value] of differs) row[key] = value;
    if ('by' in row && !onlyFree) row.by = this.ctx.by;
    this.touch(id);
    return true;
  }

  /** One text in every language. A plain string is enough while the app has one language. */
  putWord(key: string, text: string | Record<string, string>, at: string): void {
    const langs = this.model.app.languages;
    const byLang = typeof text === 'string' ? Object.fromEntries(langs.slice(0, 1).map((l) => [l, text])) : text;
    const missing = langs.filter((l) => !byLang[l]?.trim());
    if (missing.length) refuse('bad_args', `The word ${key} needs a text in every language; missing: ${missing.join(', ')}. Give text as {${langs.map((l) => `"${l}": "…"`).join(', ')}}.`);
    const extra = Object.keys(byLang).filter((l) => !langs.includes(l));
    if (extra.length) refuse('bad_args', `The app has no language ${extra.join(', ')}. Its languages: ${langs.join(', ')}.`);
    const now = this.model.words[langs[0]!]?.[key];
    if (now) {
      if (langs.every((l) => this.model.words[l]?.[key]?.text === byLang[l])) return this.already(`the word ${key} has this text`);
      this.clash(`The word ${key}`, now.text);
    }
    const names = langs.map((l) => placeholdersIn(byLang[l]!).sort());
    if (names.some((n) => !same(n, names[0]))) refuse('bad_args', `The word ${key} must have the same {placeholders} in every language.`);
    langs.forEach((l, i) => { (this.model.words[l] ??= {})[key] = { text: byLang[l]!, at, placeholders: names[i]!, by: this.ctx.by }; });
    this.touch(key);
  }
  dropWord(key: string): void {
    for (const words of Object.values(this.model.words)) delete words[key];
    this.dropped.set(key, this.index);
    this.touch(key);
  }
}

export interface Operation {
  op: ModelOpName;
  about: string;
  who: OpActor[];
  removes: boolean;
  args: z.ZodObject;
  example: Record<string, unknown>;
  /** puts arguments of a clear meaning but another shape right, before they are judged */
  shape?(args: Record<string, unknown>, model: AppModel): Record<string, unknown>;
  run(draft: Draft, args: Record<string, unknown>): void;
}
export function operation<S extends z.ZodRawShape>(d: {
  op: ModelOpName; about: string; who: OpActor[]; removes?: boolean; args: S; example: Record<string, unknown>;
  shape?: Operation['shape'];
  run(draft: Draft, args: z.infer<z.ZodObject<S, z.core.$strict>>): void;
}): Operation {
  return { ...d, removes: d.removes ?? false, args: z.strictObject(d.args) as unknown as z.ZodObject, run: d.run as Operation['run'] };
}

export const text = z.string();
export const list = z.array(z.string());
export const words = z.union([z.string().min(1), z.record(z.string(), z.string())]);
export const EDITORS: OpActor[] = ['editor', 'code'];
export const FIXERS: OpActor[] = ['editor', 'shared-fixer', 'code'];
export const ASKERS: OpActor[] = ['editor', 'shared-fixer', 'request', 'code'];

/** The record or a refusal that names close ones. */
export function find<T>(records: Record<string, T>, key: string, what: string): T {
  const found = Object.hasOwn(records, key) ? records[key] : undefined;
  return found ?? refuse('not_found', `There is no ${what} ${key}.${close(records, key)}`);
}
export function close(records: Record<string, unknown>, key: string): string {
  const k = key.toLowerCase();
  const near = Object.keys(records).filter((n) => n.toLowerCase().includes(k) || k.includes(n.toLowerCase()) || n.toLowerCase().slice(0, 4) === k.slice(0, 4)).slice(0, 6);
  return near.length ? ` Close names: ${near.join(', ')}.` : '';
}
