/** Active time and the stall watch (design 5.1): a queue or a person is not a stall, a sleeping laptop fails nobody. */
import { expect, it } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { WorkTime } from '../../../src/runner/limits.ts';

async function pass(clock: FakeClock, seconds: number): Promise<void> {
  for (let i = 0; i < seconds; i += 5) await clock.advance(5000);
}

it('fires after stall_s without any sign, and only while a request runs', async () => {
  const clock = new FakeClock();
  let stalls = 0;
  const time = new WorkTime(clock, 360_000, () => (stalls += 1));
  await pass(clock, 600); // no request: a tool has its own limit
  expect(stalls).toBe(0);
  time.request(true);
  await pass(clock, 300);
  time.move(); // words arrived
  await pass(clock, 300);
  expect(stalls).toBe(0);
  await pass(clock, 90);
  expect(stalls).toBe(1);
  time.stop();
});

it('waiting in the limiter is no stall and no active time', async () => {
  const clock = new FakeClock();
  let stalls = 0;
  const time = new WorkTime(clock, 360_000, () => (stalls += 1));
  time.request(true);
  time.wait(true);
  await pass(clock, 1200);
  time.wait(false);
  await pass(clock, 60);
  expect([stalls, time.ms()]).toEqual([0, 60_000]);
  time.stop();
});

it('a laptop that slept for an hour stalls nobody and costs no minutes', async () => {
  const clock = new FakeClock();
  let stalls = 0;
  const time = new WorkTime(clock, 360_000, () => (stalls += 1));
  time.request(true);
  await pass(clock, 30);
  await clock.advance(3_600_000);
  await pass(clock, 30);
  expect(stalls).toBe(0);
  expect(time.ms()).toBeLessThan(120_000);
  time.stop();
});
