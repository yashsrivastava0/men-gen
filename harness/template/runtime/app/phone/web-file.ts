/** The browser's file choice. Only imported by .web files. */
import { no, yes } from './types';
import type { Picked, PhoneResult } from './types';

export function chooseFile(accept: string, camera: boolean): Promise<PhoneResult<Picked>> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    if (camera) input.setAttribute('capture', 'environment');
    const done = (r: PhoneResult<Picked>) => {
      input.remove();
      resolve(r);
    };
    input.addEventListener('cancel', () => done(no('cancelled')));
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      done(f ? yes({ uri: URL.createObjectURL(f), name: f.name, type: f.type, size: f.size }) : no('cancelled'));
    });
    document.body.appendChild(input); // tests set the file on it
    input.click();
  });
}
