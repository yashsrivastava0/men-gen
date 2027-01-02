/** What stands where content would be, or above it: could not load, nothing there, no internet, and “this may be old”. */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { Txt } from '../layout/Txt';
import { ButtonBase } from '../press/ButtonBase';
import { LinkText } from '../press/LinkText';
import { useHasInternet } from '../runtime-link';
import { EmptyArt } from './art';

export interface TryAgain { testID: string; label: string; onPress: () => unknown; busy?: boolean; blocked?: string | null }

export interface PlaceProps {
  testID?: string;
  title?: string;
  text: string;
  /** left out: a small drawing in the look's colours; null: none */
  drawing?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

function Place({ testID, title, text, drawing, children, className, style, alert }: PlaceProps & { children?: ReactNode; alert?: boolean }) {
  const theme = useTheme();
  return (
    <View testID={testID} role={alert ? 'alert' : undefined} className={className} style={[{ gap: theme.space(0.75), paddingVertical: theme.space(5) }, style]}>
      {drawing === undefined ? <EmptyArt failed={alert} /> : drawing ? <View style={{ alignItems: 'center' }}>{drawing}</View> : null}
      {title ? <Txt role="heading" heading={2} align="center">{title}</Txt> : null}
      <Txt align="center" tone={title ? 'quiet' : undefined}>{text}</Txt>
      {children ? <View style={{ marginTop: theme.space(0.75) }}>{children}</View> : null}
    </View>
  );
}

export const CouldNotLoad = ({ again, ...place }: PlaceProps & { again: TryAgain }) => <Place {...place} alert><ButtonBase {...again} /></Place>;
/** Nothing there (yet), and what one can do about it. */
export const Empty = ({ action, ...place }: PlaceProps & { action?: TryAgain }) => <Place {...place}>{action ? <ButtonBase {...action} /> : null}</Place>;

export interface LineProps { testID?: string; text: string; again?: TryAgain; className?: string; style?: StyleProp<ViewStyle> }

function Line({ testID, text, again, className, style }: LineProps) {
  const theme = useTheme();
  return (
    <View testID={testID} role="status" className={className} style={[{ paddingHorizontal: theme.space(1), paddingVertical: theme.space(0.5), gap: theme.space(0.25) }, className?.includes('bg-') ? null : { backgroundColor: theme.tone.warning }, style]}>
      <Txt role="note" tone={className?.includes('bg-') ? undefined : 'onWarning'}>{text}</Txt>
      {again ? <LinkText testID={again.testID} label={again.label} onPress={again.onPress} busy={again.busy} blocked={again.blocked} tone="onWarning" /> : null}
    </View>
  );
}

/** There only while the phone has no internet. */
export function NoInternetLine(props: LineProps) {
  return useHasInternet() ? null : <Line {...props} />;
}
/** What one reads may be old; the caller decides when. */
export const Stale = (props: LineProps) => <Line {...props} />;
