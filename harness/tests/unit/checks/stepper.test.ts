/** A test that types a number into a stepper presses its buttons: a live screen was failed for its two buttons, and changed for it. */
import { expect, it } from 'vitest';
import { pressTo } from '../../../template/runtime/testing/stepper.ts';

type Given = Parameters<typeof pressTo>[0];
function cups(from: number, min: number, max: number, by = 1) {
  const seen = { value: from, presses: [] as string[] };
  const id = (testID: string) => ({
    innerText: async () => `${seen.value} cups`,
    isEnabled: async () => (testID.endsWith('.more') ? seen.value < max : seen.value > min),
    click: async () => { seen.presses.push(testID); seen.value = Math.min(max, Math.max(min, seen.value + (testID.endsWith('.more') ? by : -by))); },
  });
  return { seen, phone: { id } as unknown as Given };
}

it('presses more and less until the number stands there', async () => {
  const up = cups(1, 1, 6);
  await pressTo(up.phone, 'SCR-002.quantity', 3);
  expect(up.seen).toEqual({ value: 3, presses: ['SCR-002.quantity.more', 'SCR-002.quantity.more'] });
  const down = cups(2, 1, 6);
  await pressTo(down.phone, 'SCR-002.quantity', 1);
  expect(down.seen.presses).toEqual(['SCR-002.quantity.less']);
});

it('says so when the number cannot be reached, and does not press for ever', async () => {
  await expect(pressTo(cups(5, 1, 6).phone, 'SCR-002.quantity', 9)).rejects.toThrow('SCR-002.quantity stays at 6 and cannot be set to 9');
  const low = cups(10, 10, 60, 5);
  await expect(pressTo(low.phone, 'SCR-003.pickup_in', 2)).rejects.toThrow('SCR-003.pickup_in stays at 10 and cannot be set to 2');
  expect(low.seen.presses).toEqual([]); // the grey button is not pressed
  await expect(pressTo(cups(1, 1, 99, 2).phone, 'SCR-002.quantity', 2)).rejects.toThrow('cannot be set to 2');
  await expect(pressTo(cups(1, 1, 6).phone, 'SCR-002.quantity', Number('two'))).rejects.toThrow('cannot be set');
});
