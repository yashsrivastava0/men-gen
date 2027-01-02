/** Where a value on a screen comes from, as source text: a call's answer, the row in hand, what was typed, the route, a shared value. */
import type { AppModel, CallField, FieldType, ScreenModel } from '../../contracts/index.ts';
import { fullId } from '../../generators/app/ids.ts';
import { needsOf } from '../../generators/app/routes.ts';
import { placesOf } from './once.ts';
import { outputTree } from './call-outputs.ts';
import { pathNames } from './sense.ts';
import { wholeRow } from '../../generators/data/fields.ts';
import { camel, dot, last, q, sorted, tail } from './text.ts';

export interface Found { code: string; type: FieldType; many: boolean }
export interface ListRef { call: string; list: string; thing: string; key: string | null } // key: the child that names the row

/** Where we stand: on the page, inside a row of a list, or after a call was answered. */
export interface Here { row?: ListRef | undefined; answered?: string | undefined }

export class ScreenScope {
  readonly reads: string[];
  readonly lists: ListRef[] = [];
  readonly usedShared = new Set<string>();
  readonly needs: { name: string; type: FieldType; required: boolean }[];
  readonly model: AppModel;
  readonly screen: ScreenModel;

  constructor(model: AppModel, screen: ScreenModel) {
    this.model = model;
    this.screen = screen;
    this.needs = needsOf(placesOf(model).find((p) => p.screen.id === screen.id)!);
    const texts = [
      ...Object.values(screen.parts).flatMap((p) => p.sources), ...Object.values(screen.inputs).map((i) => i.starts_as),
      ...Object.values(screen.actions).flatMap((a) => [...Object.values(a.sends), ...Object.values(a.hands_over), ...a.reloads]),
    ];
    const named = new Set(texts.flatMap((text) => [...text.matchAll(/[A-Za-z_]\w*/g)].map((m) => m[0])));
    this.reads = sorted(model.calls).filter(([name, c]) => c.method === 'GET' && (named.has(name) || (c.screens.includes(screen.id) && !Object.values(screen.actions).some((a) => a.call === name))))
      .map(([name]) => name).filter((name) => this.readInputs(name) !== null);
    for (const call of this.reads) {
      for (const node of outputTree(model.calls[call]!)) {
        if (!node.field.many || !node.children.length) continue;
        const id = node.children.find((c) => c.name === 'id') ?? node.children.find((c) => c.field.type === 'id' || c.field.type === 'reference');
        // a list the book calls only "records" is of the thing its rows carry the ID of, else the first thing they show
        const thing = [node.field.ref, id?.field.ref ?? '', ...node.children.map((c) => c.field.ref)].map((ref) => ref.split('.')[0]!).find(Boolean) ?? '';
        this.lists.push({ call, list: node.name, thing, key: id?.name ?? null });
      }
    }
  }

  static readVar = (call: string): string => `${camel(call)}Read`;
  static sharedVar = (name: string): string => `${camel(name)}Kept`;

  /** The inputs of a read: from the route, the day, or left out. null when a needed one cannot be known here. */
  readInputs(name: string): string | null {
    const call = this.model.calls[name]!;
    const parts: string[] = [];
    for (const [key, f] of sorted(call.in)) {
      if (f.of) continue;
      const need = this.needs.find((n) => n.name === key) ?? (pathNames(call.path).includes(key) ? this.needs.find((n) => key.endsWith(`_${n.name}`) || n.name.endsWith(`_${key}`)) : undefined);
      if (need) parts.push(`${key}: ${dot('values', need.name)}${need.required || !f.required ? '' : " ?? ''"}`);
      else if (f.type === 'date' && /today|day|date|week|start|from/.test(key) && f.required) parts.push(`${key}: today`);
      else if (f.type === 'moment' && f.required) return null;
      else if (f.required) {
        const kept = this.sharedField(key);
        if (!kept) return null;
        parts.push(`${key}: ${kept.code} ?? ${emptyOf(f.type)}`);
      }
    }
    return parts.length ? `{ ${parts.join(', ')} }` : '';
  }

  private sharedField(name: string): Found | null {
    for (const [value, record] of sorted(this.model.shared)) {
      const f = record.fields[name];
      if (!f) continue;
      this.usedShared.add(value);
      return { code: dot(`${ScreenScope.sharedVar(value)}?`, name), type: f.type, many: f.many };
    }
    return null;
  }

  /** The list a source runs through: 'listTasks.tasks.title' -> tasks of listTasks. */
  listOf(source: string): ListRef | null {
    const [head = '', second = ''] = source.trim().split('.');
    return this.lists.find((l) => l.call === head && l.list === second && source.split('.').length > 2) ?? null;
  }

  /** `listClasses.classes`: a source that is a list itself, not a field of its rows. */
  wholeList(source: string): ListRef | null {
    const [head = '', second = '', more] = source.trim().split('.');
    return more === undefined ? this.lists.find((l) => l.call === head && l.list === second) ?? null : null;
  }

  /** The list whose rows carry what a screen needs and this page does not: its button belongs in each row. */
  listFor(screen: string): ListRef | null {
    const place = placesOf(this.model).find((p) => p.screen.id === screen);
    const missing = place ? needsOf(place).filter((n) => n.required && !this.byName(n.name, {})) : [];
    return this.lists.find((l) => l.key && missing.some((n) => this.namesRow(l, n.name))) ?? null;
  }

  /** The first few values of a row that a person can read. */
  rowTexts(list: ListRef): Found[] {
    const children = outputTree(this.model.calls[list.call]!).find((n) => n.name === list.list)?.children ?? [];
    return children.filter((c) => !c.field.many && !c.children.length && /^\w+$/.test(c.name) && ['text', 'choice', 'date', 'time', 'moment', 'money', 'whole_number', 'number'].includes(c.field.type))
      .slice(0, 4).map((c) => ({ code: dot('item', c.name), type: c.field.type, many: false }));
  }

  private inAnswer(call: string, path: string[], start: string): Found | null {
    let nodes = outputTree(this.model.calls[call]!);
    let code = start;
    for (const [i, step] of path.entries()) {
      const node = nodes.find((n) => n.name === step);
      if (!node) {
        // `addTask.task.id` when the whole task comes back: its fields are those of the thing
        const thing = this.wholeThing(call, path[i - 1]);
        const f = thing ? this.model.things[thing]?.fields[step] : undefined;
        return f && i === path.length - 1 ? { code: dot(`${code}?`, step), type: f.type, many: f.many } : null;
      }
      code = dot(`${code}?`, node.name);
      // a whole row handed on as a reference is its ID
      if (i === path.length - 1) {
        return this.wholeThing(call, node.name) && node.field.type === 'record' ? { code: dot(`${code}?`, 'id'), type: 'id', many: false } : { code, type: node.field.type, many: node.field.many };
      }
      if (node.field.many) return null;
      nodes = node.children;
    }
    return null;
  }
  private wholeThing(call: string, name: string | undefined): string | null {
    const f: CallField | undefined = name ? this.model.calls[call]!.out[name] : undefined;
    const thing = f && !f.many ? wholeRow(f, name!.slice(name!.lastIndexOf('.') + 1)) : '';
    return thing && Object.hasOwn(this.model.things, thing) ? thing : null;
  }

  /** `fixed.packing`, `fixed.0`: what a button always sends. */
  fixed(source: string): Found | null {
    const given = /^fixed\.(.+)$/.exec(source.trim())?.[1];
    if (given === undefined) return null;
    return /^(-?\d+(?:\.\d+)?|true|false)$/.test(given) ? this.value(given, {}) : { code: `String(${q(given)})`, type: 'text', many: false };
  }

  /** The value of one source of the book, or null when this place does not have it. */
  value(source: string, here: Here): Found | null {
    // the book may give the value itself: 3, true
    const plain = /^(-?\d+(?:\.\d+)?|true|false)$/.exec(source.trim())?.[1];
    if (plain) return { code: /\d/.test(plain) ? `Number(${plain})` : `Boolean(${plain})`, type: /\d/.test(plain) ? 'number' : 'yes_no', many: false };
    const [head = '', ...path] = source.trim().replace(/[^\w.]+.*$/, '').split('.');
    if (!path.length) return this.byName(head, here);
    if (here.answered === head) return this.inAnswer(head, path, 'value');
    const list = this.listOf(source);
    if (list) {
      if (here.row?.call !== list.call || here.row.list !== list.list) return null;
      return this.rowField(list, path.slice(1).join('.'));
    }
    if (this.reads.includes(head)) return here.row && here.row.call !== head ? null : this.inAnswer(head, path, here.row ? 'page' : `${ScreenScope.readVar(head)}.value`);
    if (head === 'typed') return here.row ? null : this.typed(path[0]!);
    if (head === 'route' || head === 'values') return this.route(path[0]!);
    if (head === 'phone') return /clock|today/.test(path[0]!) ? { code: 'today', type: 'date', many: false } : null;
    const kept = this.model.shared[head]?.fields[path[0]!];
    if (kept) {
      this.usedShared.add(head);
      return { code: dot(`${ScreenScope.sharedVar(head)}?`, path[0]!), type: kept.type, many: kept.many };
    }
    return null;
  }

  /** The first text of a row, so that a touch on the whole row has a name. */
  rowText(list: ListRef): string | null {
    const children = outputTree(this.model.calls[list.call]!).find((n) => n.name === list.list)?.children ?? [];
    return children.find((c) => c.field.type === 'text' && /name|title|label/.test(c.name) && /^\w+$/.test(c.name))?.name ?? null;
  }
  private rowField(list: ListRef, name: string): Found | null {
    const node = outputTree(this.model.calls[list.call]!).find((n) => n.name === list.list)?.children.find((c) => c.name === name);
    return node ? { code: dot('item', name), type: node.field.type, many: node.field.many } : null;
  }
  private typed(name: string): Found | null {
    const input = sorted(this.screen.inputs).find(([id]) => tail(fullId(this.screen.id, id)) === name);
    return input ? { code: dot('form', name), type: 'text', many: false } : null;
  }
  private route(name: string): Found | null {
    const need = this.needs.find((n) => n.name === name);
    return need ? { code: dot('values', name), type: need.type, many: false } : null;
  }

  /** By name alone: the row, what was typed, the route, an answer on this page, a shared value. */
  byName(name: string, here: Here): Found | null {
    const plain = name.replace(/^(shown|seen)_/, '');
    if (here.answered) {
      const found = this.inAnswer(here.answered, [name], 'value') ?? this.deepId(here.answered, name);
      if (found) return found;
    }
    if (here.row) {
      const found = this.rowField(here.row, plain) ?? (here.row.key && this.namesRow(here.row, plain) ? this.rowField(here.row, here.row.key) : null);
      if (found) return found;
    } else {
      const found = this.typed(name);
      if (found) return found;
    }
    const route = this.route(plain);
    if (route) return route;
    for (const call of here.row ? [here.row.call] : this.reads) {
      const at = here.row ? 'page' : `${ScreenScope.readVar(call)}.value`;
      const found = this.inAnswer(call, [plain], at) ?? outputTree(this.model.calls[call]!).filter((n) => !n.field.many && n.children.length)
        .map((n) => this.inAnswer(call, [n.name, plain], at)).find(Boolean) ?? null;
      if (found) return found;
    }
    return this.sharedField(plain);
  }
  private namesRow(list: ListRef, name: string): boolean {
    const thing = list.thing.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
    // `class_id` names a row of GymClass too: the screens call a thing by its last word
    return name === `${thing}_id` || name === thing || name === `${thing.split('_').at(-1)}_id`;
  }
  /** `task_id` after addTask answered `{ task }`. */
  private deepId(call: string, name: string): Found | null {
    const stem = name.replace(/_id$/, '');
    if (stem === name) return null;
    return this.inAnswer(call, [stem, 'id'], 'value') ?? (this.wholeThing(call, stem) ? { code: `value?.${stem}?.id`, type: 'id', many: false } : null);
  }
}

export function emptyOf(type: FieldType): string {
  if (type === 'whole_number' || type === 'number' || type === 'money') return '0';
  return type === 'yes_no' ? 'false' : "''";
}

/** A value as a person reads it. */
export function shown(found: Found): string {
  if (found.many) return `${found.code}?.length`;
  switch (found.type) {
    case 'date': return `format.day(${found.code})`;
    case 'moment': return `format.day(${found.code}?.slice(0, 10))`;
    case 'money': return `format.money(${found.code})`;
    case 'yes_no': case 'record': case 'place': case 'other': return 'null';
    default: return found.code;
  }
}

/** The words of the model: by key, by the element they stand at, by their text. */
export class Words {
  private readonly all: [string, { text: string; at: string; placeholders: string[] }][];
  constructor(model: AppModel) {
    this.all = sorted(model.words[model.app.languages[0] ?? 'en'] ?? {});
  }
  key(given: string, at: string, text = ''): string | null {
    if (given && this.all.some(([k]) => k === given)) return given;
    const here = this.all.filter(([, w]) => w.at === at);
    return here.find(([, w]) => w.text === text)?.[0] ?? here[0]?.[0] ?? (text ? this.all.find(([, w]) => w.text === text && !w.placeholders.length)?.[0] : null) ?? null;
  }
  /** The sentence of a button for one way its call ends, whatever place the book wrote it at. */
  ending(button: string, suffix: string, text = ''): string | null {
    return this.key('', `${button}.${suffix}`, text) ?? this.all.find(([k, w]) => w.at === button && k.endsWith(`.${suffix}`))?.[0] ?? null;
  }
  /** a sentence with no value to fill in */
  plain(key: string): boolean {
    return this.all.some(([k, w]) => k === key && !w.placeholders.length);
  }
  named(test: RegExp): string | null {
    return this.all.find(([k, w]) => test.test(k) && !w.placeholders.length)?.[0] ?? null;
  }
  say(key: string, value: (name: string) => string): string {
    const names = this.all.find(([k]) => k === key)?.[1].placeholders ?? [];
    return names.length ? `say(${q(key)}, { ${[...new Set(names)].map((n) => `${/^\w+$/.test(n) ? n : q(n)}: ${value(n)}`).join(', ')} })` : `say(${q(key)})`;
  }
}

export const lastOf = last;
