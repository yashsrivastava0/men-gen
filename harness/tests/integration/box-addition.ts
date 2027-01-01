/**
 * An addition for the Box by Box book (design 2.13): one still screen, "How boxes work", opened by a new button on "Me",
 * which is also the screen the whole-way walk takes a button from. It is made from the book's own records, so its hash
 * always fits.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { additionHash } from '../../src/intake/addition.ts';
import { readBook } from '../../src/intake/index.ts';

type Row = Record<string, unknown>;
const ME = 'SCR-018';
const NEW = 'SCR-021';
const SAYS = 'Write what is in a box before you close it. Put the same number on the box.';

export async function boxAddition(book: string, into: string): Promise<string> {
  const records = JSON.parse(await readFile(join(book, 'records.json'), 'utf8')) as Record<string, Row[]> & { schema: string; meta: Row };
  const of = (list: string, id: string): Row => structuredClone(records[list]!.find((r) => r['id'] === id)!);

  const button = { // a button that only opens a screen, as "Change my name" does
    ...structuredClone((of('works', ME)['actions'] as Row[]).find((a) => a['id'] === `${ME}.change_name`)!),
    id: `${ME}.how_boxes_work`, label: 'How boxes work', does: 'Opens how boxes work.', from_lines: [], leads_to: NEW,
    changes: 'Nothing.', back_from_there: '', no_internet: 'Works.',
  };
  const back = { ...button, id: `${NEW}.back_to_me`, label: 'Back to Me', does: 'Goes back to Me.', leads_to: ME };

  const me = of('works', ME);
  (me['actions'] as Row[]).push(button);
  (me['reader_order'] as string[]).push(String(button.id));
  const meLook = of('screen_looks', ME);
  for (const layout of meLook['layouts'] as { zones: { parts: Row[] }[] }[]) {
    const beside = layout.zones.find((z) => z.parts.some((p) => p['part'] === `${ME}.write_to_us`))!;
    beside.parts.push({ ...beside.parts.find((p) => p['part'] === `${ME}.write_to_us`)!, part: button.id });
  }

  const part = (id: string, what: string, says: string): Row => ({ id: `${NEW}.${id}`, what, says, sources: [], format: 'text', missing: '', longest: '', modes: [], in_place_of: '', rules: [] });
  const place = (id: string, component: string, where: string): Row => ({ part: `${NEW}.${id}`, component, place: where });
  const added: Record<string, Row[]> = {
    routes: [{
      id: NEW, name: 'how_boxes_work', path: '/how-boxes-work', needs: [], works_on: [], who: of('routes', ME)['who'], sign_in: 'needed',
      not_allowed: '', when_missing: '', back: '', after_leaving: '', opened_from: [button.id], from_outside: [], main_place: 0, main_for: [],
    }],
    briefs: [{ id: NEW, name: 'How boxes work', main: false, kind: 'settings', family: of('briefs', ME)['family'], rules: [] }],
    works: [me, {
      id: NEW, job: 'A parent reads how a box is written down.', first_question: 'What do I do with a full box?', kind: 'settings', main: false,
      modes: [], parts: [part('title', 'The screen title.', 'How boxes work'), part('text', 'The rule in plain words.', SAYS)], inputs: [],
      actions: [back], moments: [], rules: [], handover: [{ id: `${NEW}.handover.1`, text: 'Says how boxes work.', topic: 'screen' }],
      reader_order: [`${NEW}.title`, `${NEW}.text`, back.id], for_everybody: [],
      tests: [{ id: `${NEW}.test.1`, given: 'a signed-in parent', when: 'the screen opens', then: 'it says to write a box down before closing it', rules: [] }],
      still_open: [],
    }],
    screen_looks: [meLook, {
      id: NEW, came_for: 'A parent reads how a box is written down.', same_in_all: [],
      layouts: [{
        id: `${NEW}.layout.A`, name: 'One column', idea: 'Title, then the sentence, then the way back.', recommended: true,
        leads: 'The way back sits at the bottom.', grouping: 'Title, then the sentence, then the button.', action_place: 'bottom', bar: '', thumb: 'The button is low on the screen.',
        zones: [
          { name: 'top', from_percent: 0, to_percent: 18, stays: true, parts: [place('title', 'PageHead', 'top')] },
          { name: 'middle', from_percent: 18, to_percent: 82, stays: true, parts: [place('text', 'FactLine', 'middle')] },
          { name: 'bottom', from_percent: 82, to_percent: 100, stays: true, parts: [place('back_to_me', 'SecondButton', 'bottom')] },
        ],
        moves: [], moments: [], small_phone: 'The sentence wraps.', large_text: 'Lines grow and the button moves down.', remembered_for: '',
      }],
    }],
    words: [
      ['how_boxes_work.title', 'How boxes work', `${NEW}.title`], ['how_boxes_work.text', SAYS, `${NEW}.text`],
      ['how_boxes_work.back_to_me', 'Back to Me', String(back.id)], ['me_show.how_boxes_work', 'How boxes work', String(button.id)],
    ].map(([key, text, where]) => ({ key, language: 'en', text, where, draft: text })),
  };

  const text = JSON.stringify({ schema: records.schema, meta: records.meta, ...added });
  const head = { base_hash: (await readBook(book, 20_000_000)).bookHash, replaces: [ME], removes: [] as string[] };
  await mkdir(into, { recursive: true });
  await writeFile(join(into, 'records.json'), text);
  await writeFile(join(into, 'add.json'), JSON.stringify({ ...head, hash: additionHash(text, head) }));
  return into;
}
