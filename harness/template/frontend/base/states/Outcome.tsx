/**
 * What came of the last touch, in the book's own sentence: `<Outcome of={done} />`. Its test ID is the button's ID plus
 * `.done`, `.<code>`, `.answer_lost` or `.no_internet`, with the item at the end when the button belongs to one (design 3.2).
 */
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { Appear } from '../motion/Appear';
import { bookSentence } from '../runtime-link';

export interface OutcomeOf { ok: boolean; id: string; suffix: string; code: string; value: unknown; about: string | null }

export interface OutcomeProps {
  /** the action of `useAction` */
  of: { outcome: OutcomeOf | null };
  /** the sentence, when it is not simply the word with the outcome's ID; '' shows nothing */
  words?: (outcome: OutcomeOf) => string;
  /** values for the placeholders of the book's sentence */
  values?: Record<string, unknown>;
  /** false: only what went wrong is shown */
  showDone?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export function Outcome({ of, words, values, showDone = true, className, style }: OutcomeProps) {
  const theme = useTheme();
  const { outcome } = of;
  if (!outcome || (outcome.ok && !showDone)) return null;
  const text = words ? words(outcome) : bookSentence(outcome.id, { ...(typeof outcome.value === 'object' ? outcome.value : null), ...values });
  if (!text) return null;
  const [ground, letters]: [keyof Tones, keyof Tones] = outcome.ok ? ['success', 'onSuccess'] : outcome.suffix === 'no_internet' || outcome.suffix === 'answer_lost' ? ['warning', 'onWarning'] : ['error', 'onError'];
  const own = className?.includes('bg-');
  return (
    <Appear key={`${outcome.id}:${outcome.about ?? ''}`}>
      <View role={outcome.ok ? 'status' : 'alert'} className={className} style={[{ paddingHorizontal: theme.space(0.75), paddingVertical: theme.space(0.5), borderRadius: theme.corner }, own ? null : { backgroundColor: theme.tone[ground] }, style]}>
        <Txt testID={outcome.about ? `${outcome.id}:${outcome.about}` : outcome.id} tone={own ? undefined : letters}>{text}</Txt>
      </View>
    </Appear>
  );
}
