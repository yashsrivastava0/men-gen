/** Web stand-in for choosing a file. */
import { safely } from './types';
import type { Picked } from './types';
import { chooseFile } from './web-file';

export const files = {
  pick: (types: string[] = ['*/*']) => safely<Picked>(() => chooseFile(types.join(','), false)),
};
