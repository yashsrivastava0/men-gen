/**
 * Playing a stored sound (an asset of the app: `phone.sound.play(asset('ast_…'))`). One player for each file is kept, so a
 * second play starts at once, from the start. No permission is needed. Whether the phone's silent switch mutes it is the
 * phone's own choice.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { no, safely, yes } from './types';

const players = new Map<number | string, AudioPlayer>();

export const sound = {
  play: (file: unknown) => safely<null>(async () => {
    if (typeof file !== 'number' && typeof file !== 'string') return no('not_available', 'there is no such sound');
    let player = players.get(file);
    if (player) await player.seekTo(0);
    else players.set(file, (player = createAudioPlayer(file)));
    player.play();
    return yes(null);
  }),
};
