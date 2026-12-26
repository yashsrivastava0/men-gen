/** Lists that many files of one answer need, worked out once for each model. A model is never changed while answers are made. */
import type { AppModel } from '../../contracts/index.ts';
import { placesOf as allPlaces, type Place } from '../../generators/app/places.ts';
import { demoSets as allSets } from '../../generators/data/demo.ts';

function once<T>(make: (model: AppModel) => T): (model: AppModel) => T {
  const known = new WeakMap<AppModel, T>();
  return (model) => {
    if (!known.has(model)) known.set(model, make(model));
    return known.get(model)!;
  };
}

export const placesOf: (model: AppModel) => Place[] = once(allPlaces);
export const demoSets: (model: AppModel) => ReturnType<typeof allSets> = once(allSets);
