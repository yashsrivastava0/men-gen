/** A number set by two buttons (`<ID>.less`, `<ID>.value`, `<ID>.more`) is pressed until it stands there, as a person does. */
import type { Phone } from './phone';

export async function pressTo(phone: Pick<Phone, 'id'>, testID: string, wanted: number): Promise<void> {
  const shown = async () => Number((await phone.id(`${testID}.value`).innerText()).replace(/[^\d.-]/g, ''));
  let now = await shown();
  while (now !== wanted) {
    const button = phone.id(`${testID}.${now < wanted ? 'more' : 'less'}`);
    // at an end of the range the button is grey: said at once, not after the wait for a press
    if (await button.isEnabled()) await button.click();
    const next = await shown();
    // it must come nearer with every press: an end of the range, a step that jumps over it, or no number at all
    if (!(Math.abs(wanted - next) < Math.abs(wanted - now))) throw new Error(`${testID} stays at ${now} and cannot be set to ${wanted}`);
    now = next;
  }
}

/** One of several (chips, a segmented control, a list of choices): the option that says the words is touched, as a person does. */
export async function pickIn(phone: Pick<Phone, 'id'>, testID: string, words: string): Promise<void> {
  const plain = (text: string) => text.trim().toLowerCase();
  const said: string[] = [];
  for (const option of await phone.id(`${testID}:*`).all()) {
    // the words stand on the first line (a price may stand below), and the option may be asked for by its value too
    const value = ((await option.getAttribute('data-testid')) ?? '').slice(testID.length + 1);
    const text = ((await option.innerText()).split('\n')[0] ?? '').trim();
    if ([text, value].some((one) => plain(one) === plain(words))) { await option.click(); return; }
    said.push(text || value);
  }
  throw new Error(`${testID} offers ${said.join(', ')}, and not "${words}"`);
}
