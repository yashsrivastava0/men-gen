/** Finds the person behind a demo user ID and their role, from the app's own tables. Nothing here knows an app. */
import type { TableSpec } from '../contract';
import type { Read, Row } from './store/contract';
import type { Generated } from './types';

const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const COMMON = ['user', 'person', 'member', 'account', 'profile', 'people'];

/** `away`: the row itself says that it is signed out, so it is nobody until it signs in again. */
export interface Person { thing: string; row: Row; role: string; away?: boolean }
export interface People { find(tx: Read, id: string): Promise<Person | null>; all(tx: Read): Promise<{ id: string; name: string; role: string; thing: string }[]> }

export function createPeople(g: Pick<Generated, 'tables' | 'calls' | 'navigation'> & { app?: Pick<Generated['app'], 'person'> }): People {
  const roles = [...new Set([...Object.values(g.calls).flatMap((c) => c.roles), ...Object.keys(g.navigation?.places ?? {})])];
  const roleOf = (text: string) => roles.find((r) => plain(r) === plain(text)) ?? '';
  const roleField = (t: TableSpec) => Object.entries(t.fields).find(([, f]) => f.type === 'choice' && !f.many && f.choices.length > 0 && f.choices.some(roleOf) && f.choices.filter(roleOf).length >= Math.min(2, roles.length))?.[0];
  const all = Object.values(g.tables);
  const withRole = all.filter((t) => roleOf(t.thing));
  const byName = all.filter((t) => COMMON.includes(plain(t.thing)));
  const byField = all.filter((t) => roleField(t) && ('name' in t.fields || 'email' in t.fields));
  const byShape = all.filter((t) => 'name' in t.fields && Object.keys(t.fields).some((f) => /e?mail|phone_number/.test(f)));
  // what the app model says comes first: in an app of flats the signed-in person can be a phone, and Flat only the name of a role
  const said = all.find((t) => t.thing === g.app?.person);
  const guessed = withRole.length ? withRole : byName.length ? byName : byField.length ? byField : byShape;
  const things = said && !guessed.includes(said) ? [said] : guessed;
  /** A yes/no value that is named after a role gives it: is_caretaker, entered_with_caretaker_code. Else the one role no such value is named after. */
  const byFlag = (t: TableSpec, row: Row): string => {
    const named = Object.entries(t.fields).filter(([, f]) => f.type === 'yes_no').flatMap(([name]) => roles.filter((r) => plain(name).includes(plain(r))).map((r) => ({ name, r })));
    const left = roles.filter((r) => !named.some((n) => n.r === r));
    return named.find((n) => row[n.name] === true)?.r ?? (named.length && left.length === 1 ? left[0]! : '');
  };
  const role = (t: TableSpec, row: Row) => roleOf(t.thing) || roleOf(String(row[roleField(t) ?? ''] ?? '')) || (roles.length === 1 ? roles[0]! : byFlag(t, row));
  const away = (t: TableSpec, row: Row) => Object.entries(t.fields).some(([name, f]) => f.type === 'choice' && /^(signed|logged)out$/.test(plain(String(row[name] ?? ''))));
  return {
    async find(tx, id) {
      for (const t of id ? things : []) { const row = await tx.get(t.thing, id); if (row) return { thing: t.thing, row, role: role(t, row), ...(away(t, row) ? { away: true } : {}) }; }
      return null;
    },
    async all(tx) {
      const lists = await Promise.all(things.map(async (t) => (await tx.list(t.thing)).rows.map((row) => ({ id: row.id, name: String(row.name ?? row.email ?? row.id), role: role(t, row), thing: t.thing }))));
      return lists.flat();
    },
  };
}
