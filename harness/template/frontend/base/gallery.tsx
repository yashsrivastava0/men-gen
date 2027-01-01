/**
 * The ready parts on the gallery page (app/__kit.tsx, preview and test builds only), drawn with sample words so that a
 * look can be judged on everything an app has, not only on its own kit.
 */
import { useState, type ReactNode } from 'react';
import { DonutChart } from './charts/DonutChart';
import { LineChart } from './charts/LineChart';
import { Avatar } from './controls/Avatar';
import { Celebrate } from './controls/Celebrate';
import { Pager } from './controls/Pager';
import { ProgressRing } from './controls/ProgressRing';
import { Rating } from './controls/Rating';
import { Segmented } from './controls/Segmented';
import { Slider } from './controls/Slider';
import { Stepper } from './controls/Stepper';
import { MeshSurface } from './effects/MeshSurface';
import { Column, Row } from './layout/pieces';
import { Txt } from './layout/Txt';
import { InPlace } from './overlay/Overlay';
import { CouldNotLoad, Empty } from './states/places';
import { MapView } from './map/MapView';
import { ButtonBase } from './press/ButtonBase';

const part = (name: string, draw: () => ReactNode) => ({ name, states: ['normal'], part: { [name]: draw } });

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'].map((label, place) => ({ label, value: [8, 12, 9, 15, 14, 19, 22][place]!, shown: String([8, 12, 9, 15, 14, 19, 22][place]) }));
const HOURS = [{ label: 'First', value: 12 }, { label: 'Second', value: 9 }, { label: 'Third', value: 7 }, { label: 'Other', value: 3 }].map((one) => ({ ...one, shown: String(one.value) }));
const PLACES = [
  { id: 'north', label: 'North', latitude: 45.512, longitude: -73.58 },
  { id: 'port', label: 'Old Port', latitude: 45.503, longitude: -73.553 },
  { id: 'west', label: 'West', latitude: 45.487, longitude: -73.598 },
];

// The interactive ones keep their own value, so that they can be tried on the page.
function Choices() {
  const [value, setValue] = useState('am');
  return <Segmented testID="ready.seg" label="Time of day" value={value} onChange={setValue} options={[{ value: 'am', label: 'Morning' }, { value: 'pm', label: 'Evening' }]} />;
}
function Counter() {
  const [value, setValue] = useState(2);
  return <Stepper testID="ready.step" label="How many" value={value} min={1} max={4} onChange={setValue} lessLabel="One fewer" moreLabel="One more" />;
}
function Amount() {
  const [value, setValue] = useState(40);
  return <Slider testID="ready.slider" label="Up to" value={value} min={0} max={100} step={5} onChange={setValue} />;
}
function Stars() {
  const [value, setValue] = useState(4);
  return (
    <Column gap={1}>
      <Rating testID="ready.stars" label="Rating" value={4.6} shown="4.6 (128)" />
      <Rating testID="ready.rate" label="Your rating" value={value} onChange={setValue} starLabel={(n) => `${n} stars`} />
    </Column>
  );
}
function Pages() {
  const [value, setValue] = useState(0);
  return (
    <Pager testID="ready.pager" label="Cards" value={value} onChange={setValue} pageLabel={(n, of) => `${n} of ${of}`} peek={36} gap={1.5}>
      {['First', 'Second', 'Third'].map((name) => (
        <Column key={name} pad={2} corner="l" raised={1} grow>
          <Txt role="heading">{`${name} card`}</Txt>
          <Txt tone="quiet">Swipe or press a dot.</Txt>
        </Column>
      ))}
    </Pager>
  );
}
function Moment() {
  const [done, setDone] = useState(false);
  return (
    <Column gap={1.5} align="stretch">
      <ButtonBase testID="ready.play" label={done ? 'Again' : 'Play the moment'} onPress={() => setDone(!done)} />
      <Celebrate testID="ready.done" when={done} label="Done" title="It is done" note="A line about what happens next." />
    </Column>
  );
}

/** Around the whole gallery: dialogs and sheets stand among the other parts. */
export const Around = ({ children }: { children: ReactNode }) => <InPlace value>{children}</InPlace>;

export const readyParts = [
  part('Segmented', () => <Choices />),
  part('Stepper', () => <Counter />),
  part('Slider', () => <Amount />),
  part('Rating', () => <Stars />),
  part('Avatar', () => (
    <Row gap={1.5} stack={false}>
      <Avatar testID="ready.avatar" name="Asha Rao" size={56} />
      <Avatar testID="ready.avatar2" name="Ben" />
    </Row>
  )),
  part('ProgressRing', () => <ProgressRing testID="ready.ring" label="This month" value={0.6} words="6 of 10" note="done" />),
  part('Pager', () => <Pages />),
  part('Celebrate', () => <Moment />),
  part('Empty', () => <Empty testID="ready.empty" title="Nothing here yet" text="What you add shows up on this page." />),
  part('CouldNotLoad', () => <CouldNotLoad testID="ready.failed" text="This page could not be loaded." again={{ testID: 'ready.again', label: 'Try again', onPress: () => {} }} />),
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
