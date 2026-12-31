/** Web stand-in: the browser's own player. A browser plays only after a touch; before that the answer is `not_allowed`. */
import { Asset } from 'expo-asset';
import { no, safely, yes } from './types';

export const sound = {
  play: (file: unknown) => safely<null>(async () => {
    if (typeof file !== 'number' && typeof file !== 'string') return no('not_available', 'there is no such sound');
    const address = typeof file === 'string' ? file : Asset.fromModule(file).uri;
    try {
      await new Audio(address).play();
      return yes(null);
    } catch (error) {
      return no(error instanceof Error && error.name === 'NotAllowedError' ? 'not_allowed' : 'failed', String(error));
    }
  }),
};
