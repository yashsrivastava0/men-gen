/** A number set by two buttons (`<ID>.less`, `<ID>.value`, `<ID>.more`) is pressed until it stands there, as a person does. */
import type { Phone } from './phone';

export async function pressTo(phone: Pick<Phone, 'id'>, testID: string, wanted: number): Promise<void> {
  const shown = async () => Number((await phone.id(`${testID}.value`).innerText()).replace(/[^\d.-]/g, ''));
  let now = await shown();
  while (now !== wanted) {
    await phone.id(`${testID}.${now < wanted ? 'more' : 'less'}`).click();
    const next = await shown();
    // it must come nearer with every press: an end of the range, a step that jumps over it, or no number at all
    if (!(Math.abs(wanted - next) < Math.abs(wanted - now))) throw new Error(`${testID} stays at ${now} and cannot be set to ${wanted}`);
    now = next;
  }
}
