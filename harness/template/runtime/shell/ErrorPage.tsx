/** What stands there when a screen breaks: one sentence, "Try again" and the way back. */
import { Component } from 'react';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { goBack } from '../app/moving/go';
import { host } from '../app/moving/host';
import { useLook } from '../app/words/look';

export function Plain({ title, text, testID, buttons }: {
  title: string; text?: string; testID: string; buttons: { label: string; testID: string; run(): void }[];
}) {
  const { colour, space } = useLook();
  const letters = colour.letters ?? '#111';
  return (
    <View testID={testID} style={{ flex: 1, justifyContent: 'center', padding: space * 3 || 24, gap: 16, backgroundColor: colour.ground ?? '#fff' }}>
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '600', color: letters }}>{title}</Text>
      {text ? <Text style={{ fontSize: 16, color: letters }}>{text}</Text> : null}
      {buttons.map((b) => (
        <Pressable key={b.testID} testID={b.testID} accessibilityRole="button" onPress={b.run}
          style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderColor: letters, borderRadius: 12 }}>
          <Text style={{ fontSize: 16, color: letters }}>{b.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

interface Props { where: string; children: ReactNode; canGoBack?: boolean }
export class ErrorFence extends Component<Props, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    host.log('screen_broken', { screen: this.props.where, error: error.message, stack: error.stack ?? '', parts: info.componentStack ?? '' });
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    const again = { label: 'Try again', testID: `${this.props.where}.try_again`, run: () => this.setState({ broken: false }) };
    const back = { label: 'Back', testID: `${this.props.where}.back`, run: () => { this.setState({ broken: false }); goBack(); } };
    return (
      <Plain testID={`${this.props.where}.broken`} title="Something went wrong here."
        text="Nothing you saved is lost." buttons={this.props.canGoBack === false ? [again] : [again, back]} />
    );
  }
}
