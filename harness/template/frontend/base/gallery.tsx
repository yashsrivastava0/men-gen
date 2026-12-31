/**
 * The ready parts on the gallery page (app/__kit.tsx, preview and test builds only), drawn with sample words so that a
 * look can be judged on everything an app has, not only on its own kit.
 */
import type { ReactNode } from 'react';
import { DonutChart } from './charts/DonutChart';
import { LineChart } from './charts/LineChart';
import { MeshSurface } from './effects/MeshSurface';
import { Txt } from './layout/Txt';
import { MapView } from './map/MapView';

const part = (name: string, draw: () => ReactNode) => ({ name, states: ['normal'], part: { [name]: draw } });

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'].map((label, place) => ({ label, value: [8, 12, 9, 15, 14, 19, 22][place]!, shown: String([8, 12, 9, 15, 14, 19, 22][place]) }));
const HOURS = [{ label: 'First', value: 12 }, { label: 'Second', value: 9 }, { label: 'Third', value: 7 }, { label: 'Other', value: 3 }].map((one) => ({ ...one, shown: String(one.value) }));
const PLACES = [
  { id: 'north', label: 'North', latitude: 45.512, longitude: -73.58 },
  { id: 'port', label: 'Old Port', latitude: 45.503, longitude: -73.553 },
  { id: 'west', label: 'West', latitude: 45.487, longitude: -73.598 },
];

export const readyParts = [
  part('LineChart', () => <LineChart testID="ready.line" label="Per month" items={MONTHS} />),
  part('DonutChart', () => <DonutChart testID="ready.donut" label="By kind" items={HOURS} total={{ label: 'in all', shown: '31' }} />),
  part('MapView', () => <MapView testID="ready.map" label="Places" selected="north" pins={PLACES} />),
  part('MeshSurface', () => (
    <MeshSurface corner="l" pad={2.5} gap={0.5}>
      <Txt role="label" tone="quiet">A quiet line above</Txt>
      <Txt role="display">What matters</Txt>
      <Txt tone="quiet">and one more line that explains it.</Txt>
    </MeshSurface>
  )),
];
