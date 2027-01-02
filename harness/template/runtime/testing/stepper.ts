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
