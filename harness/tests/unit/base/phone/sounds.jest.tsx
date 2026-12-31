/** A stored sound on a phone: what expo-audio is asked. The native side is faked; no sound is heard here. */
import { createAudioPlayer } from 'expo-audio';
import { phone } from '../../../../template/runtime/app/phone';

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(() => ({ play: jest.fn(), seekTo: jest.fn(async () => {}) })) }));
jest.mock('expo-sqlite/kv-store', () => ({}));

it('plays the file with one player, and a second time from the start', async () => {
  expect(await phone.sound.play(7)).toEqual({ ok: true, value: null });
  expect(await phone.sound.play(7)).toEqual({ ok: true, value: null });
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
  expect(createAudioPlayer).toHaveBeenCalledWith(7);
  const player = (createAudioPlayer as jest.Mock).mock.results[0]!.value;
  expect(player.play).toHaveBeenCalledTimes(2);
  expect(player.seekTo).toHaveBeenCalledWith(0);
});

it('answers and does not throw when there is no such sound or the library fails', async () => {
  expect(await phone.sound.play(undefined)).toMatchObject({ ok: false, code: 'not_available' });
  (createAudioPlayer as jest.Mock).mockImplementationOnce(() => { throw new Error('no audio'); });
  expect(await phone.sound.play(8)).toMatchObject({ ok: false, code: 'failed' });
});
