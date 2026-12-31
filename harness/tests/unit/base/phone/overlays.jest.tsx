/** Sheets and short messages on a phone (design 3.2: TrueSheet, sonner-native). */
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { toast } from 'sonner-native';
import { Sheet } from '../../../../template/frontend/base/overlay/Sheet';
import { ToastHost } from '../../../../template/frontend/base/overlay/ToastHost';

const mockSheets: any[] = [];
jest.mock('@lodev09/react-native-true-sheet', () => {
  const React = require('react');
  const { View } = require('react-native');
  class TrueSheet extends React.Component<any> {
    present = jest.fn(() => Promise.resolve());
    dismiss = jest.fn(() => Promise.resolve());
    componentDidMount() { mockSheets.push(this); }
    render() { return <View>{this.props.children}{this.props.footer}</View>; }
  }
  return { TrueSheet };
});
jest.mock('sonner-native', () => ({ toast: { custom: jest.fn(), dismiss: jest.fn() }, Toaster: () => null }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@theme', () => ({
  useTheme: () => ({ dark: false, tone: new Proxy({}, { get: () => '#000000' }), corner: 12, radius: { s: 7, m: 12, l: 20, full: 999 }, buttonCorner: 12, depth: 'soft', elevation: () => ({}), transition: 'rise', space: (n = 1) => n * 8, motion: {}, reducedMotion: true }),
}));
jest.mock('../../../../template/frontend/base/motion/motion', () => ({ useMotion: () => ({ still: true, ms: 0, to: (v: number) => v, started: () => {} }) }));
jest.mock('../../../../template/frontend/base/motion/Appear', () => ({ Appear: ({ children }: any) => children }));
jest.mock('../../../../template/frontend/base/layout/Txt', () => ({ Txt: (p: any) => { const { Text: T } = require('react-native'); return <T testID={p.testID}>{p.children}</T>; } }));
let mockMessages: any[] = [];
jest.mock('../../../../template/frontend/base/runtime-link', () => ({ useShown: () => mockMessages, useSpoken: () => ({ n: 0, text: '' }) }));

beforeEach(() => { mockSheets.length = 0; mockMessages = []; jest.clearAllMocks(); });

const sheet = (open: boolean, onClose: () => void, more: { held?: boolean } = {}) =>
  <Sheet testID="SCR-001.pick" label="Pick one" open={open} onClose={onClose} foot={<Text testID="foot">foot</Text>} {...more}><Text testID="inside">inside</Text></Sheet>;

it('a sheet is the native sheet: opened and closed with the app, and a swipe away tells the app', async () => {
  const closed = jest.fn();
  const view = await render(sheet(false, closed));
  expect(mockSheets).toHaveLength(1);
  const native = mockSheets[0];
  expect(native.present).not.toHaveBeenCalled();
  await view.rerender(sheet(true, closed));
  expect(native.present).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('SCR-001.pick')).toBeTruthy();
  expect(screen.getByTestId('inside')).toBeTruthy();
  expect(screen.getByTestId('foot')).toBeTruthy();
  expect(native.props.dismissible).toBe(true);
  await act(async () => native.props.onDidDismiss());
  expect(closed).toHaveBeenCalledTimes(1);
  await view.rerender(sheet(false, closed));
  await act(async () => native.props.onDidDismiss()); // the app closed it: nothing is told back
  expect(closed).toHaveBeenCalledTimes(1);
});

it('a sheet that is open from the start is presented, and a held one cannot be swiped away', async () => {
  await render(sheet(true, () => {}, { held: true }));
  expect(mockSheets[0].props.dismissible).toBe(false);
  expect(mockSheets[0].present.mock.calls.length + (mockSheets[0].props.initialDetentIndex === 0 ? 1 : 0)).toBe(1);
});

it('a short message is a sonner toast for as long as the runtime keeps it, with its test ID', async () => {
  const close = jest.fn();
  const view = await render(<ToastHost />);
  mockMessages = [{ key: '1', testID: 'message.MSG-001', text: 'Saved.', tone: 'success', close }];
  await view.rerender(<ToastHost />);
  expect(toast.custom).toHaveBeenCalledTimes(1);
  const [jsx, options] = (toast.custom as jest.Mock).mock.calls[0];
  expect(options).toMatchObject({ id: '1', duration: Infinity }); // the runtime's clock times it, not the library
  await view.rerender(<ToastHost />);
  expect(toast.custom).toHaveBeenCalledTimes(1);
  await act(async () => options.onDismiss('1')); // swiped away by the user
  expect(close).toHaveBeenCalledTimes(1);
  await render(jsx);
  expect(screen.getByTestId('message.MSG-001')).toHaveTextContent('Saved.');
  mockMessages = [];
  await view.rerender(<ToastHost />);
  expect(toast.dismiss).toHaveBeenCalledWith('1');
});
