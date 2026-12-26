/** Shows what `ask(...)` of the runtime asks, once for the whole app. An app with its own question sheet passes it as `draw`. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';
import { ButtonBase } from '../press/ButtonBase';
import { useAsked, type AskRequest } from '../runtime-link';
import { Dialog } from './Sheet';

export function AskHost({ draw }: { draw?: (request: AskRequest) => ReactNode }) {
  const theme = useTheme();
  const request = useAsked();
  if (!request) return null;
  if (draw) return draw(request);
  return (
    <Dialog testID={request.testID} open label={request.title} onClose={() => request.answer(false)}>
      <Txt role="heading" heading={2}>{request.title}</Txt>
      {request.text ? <Txt>{request.text}</Txt> : null}
      <View style={{ gap: theme.space(0.5) }}>
        <ButtonBase testID={subId(request.testID, 'yes')} label={request.yes} fill={request.danger ? 'error' : 'main'} onPress={() => request.answer(true)} />
        <ButtonBase testID={subId(request.testID, 'no')} label={request.no} fill="none" onPress={() => request.answer(false)} />
      </View>
    </Dialog>
  );
}
