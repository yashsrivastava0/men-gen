// SCR-001 Sign in (route /sign_in)
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api, ApiError } from '@/foundation/api';
// useCopy: before anyone has chosen, `language` is the phone's language if it is en/hi/mr, else 'en'.
// setLanguage stores the choice on the device and re-renders all words.
// t(key, english, vars) reads the copy store and falls back to the English given here.
import { useCopy, type Language } from '@/foundation/copy';

// Each language is written in its own script so it can be found without reading another one.
const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

const PHONE = /^[6-9]\d{9}$/;

type Failure =
  | { kind: 'phone' }
  | { kind: 'rate_limited'; minutes: number | null }
  | { kind: 'no_connection' }
  | { kind: 'server' };

function toDigits(text: string): string {
  let d = text.replace(/\D/g, '');
  // A pasted or auto-filled number may carry the country code or a leading 0.
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

function toFailure(e: unknown): Failure {
  const err = e instanceof ApiError ? e : null;
  switch (err?.code) {
    case 'validation_failed':
      return { kind: 'phone' };
    case 'rate_limited':
      return {
        kind: 'rate_limited',
        minutes: err.retryAfterSeconds ? Math.max(1, Math.ceil(err.retryAfterSeconds / 60)) : null,
      };
    case 'no_connection':
      return { kind: 'no_connection' };
    default:
      // includes the 15 second time-out, which the client reports as a server failure
      return { kind: 'server' };
  }
}

export default function SignInScreen() {
  const router = useRouter();
  const { t, language, setLanguage } = useCopy();
  const params = useLocalSearchParams<{ phone?: string; return_to?: string }>();

  const [phone, setPhone] = useState(() => toDigits((params.phone ?? '').replace(/^\+91/, '')));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const lock = useRef(false);

  // "Change number" may come back to this already mounted screen.
  useEffect(() => {
    if (params.phone) setPhone(toDigits(params.phone.replace(/^\+91/, '')));
  }, [params.phone]);

  // Back leaves the app.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        BackHandler.exitApp();
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  const complete = PHONE.test(phone);
  const wrongStart = phone.length > 0 && !/^[6-9]/.test(phone);
  const phoneWrong = failure?.kind === 'phone' || wrongStart || (touched && phone.length > 0 && !complete);

  async function sendCode() {
    if (!complete || lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    const fullPhone = `+91${phone}`;
    try {
      const res = await api.post<{ resend_after_seconds: number }>('/auth/code', {
        phone: fullPhone,
        language,
      });
      router.push({
        pathname: '/enter_the_sms_code',
        params: {
          phone: fullPhone,
          resend_after_seconds: String(res.resend_after_seconds),
          ...(params.return_to ? { return_to: params.return_to } : {}),
        },
      });
    } catch (e) {
      setFailure(toFailure(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function failureText(f: Failure): string | null {
    switch (f.kind) {
      case 'rate_limited':
        return f.minutes === null
          ? t('sign_in.rate_limited_no_time', 'Too many codes were asked for. Please try again later.')
          : t('sign_in.rate_limited', 'Too many codes were asked for. Try again in {minutes} minutes.', {
              minutes: f.minutes,
            });
      case 'no_connection':
        return t('error.no_connection', 'No connection. Nothing was sent.');
      case 'server':
        return t('error.server', 'Something went wrong on our side. Please try again.');
      case 'phone':
        return null; // shown at the input
    }
  }

  const canSend = complete && !busy;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 16 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {LANGUAGES.map((l) => (
            <Pressable
              key={l.code}
              accessibilityRole="radio"
              accessibilityState={{ checked: language === l.code, disabled: busy }}
              disabled={busy}
              onPress={() => setLanguage(l.code)}
              style={{ padding: 12, borderWidth: language === l.code ? 2 : 1, borderRadius: 12 }}
            >
              <Text>{l.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text accessibilityRole="header" style={{ fontSize: 24 }}>
          {t('sign_in.title', 'Sign in')}
        </Text>

        <Text>{t('sign_in.phone_label', 'Mobile number')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text>+91</Text>
          <TextInput
            accessibilityLabel={t('sign_in.phone_label', 'Mobile number')}
            value={phone}
            onChangeText={(text) => {
              setPhone(toDigits(text));
              setFailure(null);
            }}
            onBlur={() => setTouched(true)}
            onSubmitEditing={sendCode}
            keyboardType="number-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            editable={!busy}
            style={{ flex: 1, borderWidth: 1, borderRadius: 12, padding: 12 }}
          />
        </View>
        {phoneWrong && (
          <Text accessibilityLiveRegion="polite">
            {t('sign_in.phone_wrong', 'Please check the number. It has 10 digits.')}
          </Text>
        )}

        <Text>{t('sign_in.sms_line', 'We will send you a code by SMS.')}</Text>

        {failure && failureText(failure) && <Text accessibilityLiveRegion="polite">{failureText(failure)}</Text>}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend, busy }}
          disabled={!canSend}
          onPress={sendCode}
          style={{ padding: 16, borderWidth: 1, borderRadius: 12, alignItems: 'center', opacity: canSend ? 1 : 0.5 }}
        >
          <Text>{busy ? t('sign_in.sending', 'Sending...') : t('sign_in.send_code', 'Send code')}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
