// SCR-001 Sign in  (route /sign_in)
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { api, ApiError } from '@/foundation/api';
import { useCopy, type Language } from '@/foundation/i18n';
import { secureStore } from '@/foundation/storage';
import { useTheme } from '@/foundation/theme';

// ---- Sign-in attempt shared with SCR-002 ------------------------------------
// The routes take no parameters, and the code screen must survive the app being closed
// while the person reads the SMS, so the attempt is kept on the phone (never the code).

export type PendingSignIn = {
  phone: string; // +91XXXXXXXXXX
  sentAt: number; // ms, when the last code was requested successfully
  resendAt: number; // ms, when another code may be asked for
  awaitingCode: boolean; // false after "Change number": keep the number only to prefill it
};

const PENDING_KEY = 'pending_sign_in';
export const FALLBACK_RESEND_SECONDS = 30;

export async function readPending(): Promise<PendingSignIn | null> {
  try {
    const raw = await secureStore.get(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingSignIn) : null;
  } catch {
    return null;
  }
}

export async function writePending(value: PendingSignIn): Promise<void> {
  await secureStore.set(PENDING_KEY, JSON.stringify(value));
}

export async function clearPending(): Promise<void> {
  await secureStore.remove(PENDING_KEY);
}

export async function sendCode(phone: string): Promise<PendingSignIn> {
  const res = await api.post<{ resend_after_seconds: number }>('/auth/code', { phone }, { auth: false });
  const sentAt = Date.now();
  const wait = res.resend_after_seconds ?? FALLBACK_RESEND_SECONDS;
  return { phone, sentAt, resendAt: sentAt + wait * 1000, awaitingCode: true };
}

export function errorKey(error: unknown): string {
  const kind = error instanceof ApiError ? error.kind : 'unexpected';
  switch (kind) {
    case 'validation_failed':
      return 'auth.error.phone_refused';
    case 'rate_limited':
      return 'auth.error.too_many_tries';
    case 'network':
      return 'auth.error.offline';
    case 'server':
      return 'error.server';
    default:
      return 'error.unexpected';
  }
}

// ---- Screen -------------------------------------------------------------------

const LANGUAGES: { code: Language; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'mr', name: 'मराठी' },
];

// Indian mobile numbers only: 10 digits starting 6 to 9.
const toDigits = (text: string) => {
  let digits = text.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
};
const isValidMobile = (digits: string) => /^[6-9]\d{9}$/.test(digits);

export default function SignIn() {
  const theme = useTheme();
  const { t, language, setLanguage } = useCopy();
  const [digits, setDigits] = useState('');
  const [restoring, setRestoring] = useState(true);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);

  // On open: return to code entry if a code is being awaited, otherwise prefill the number.
  useEffect(() => {
    let alive = true;
    readPending().then((pending) => {
      if (!alive) return;
      if (pending?.awaitingCode) {
        router.replace('/enter_the_sms_code');
        return;
      }
      if (pending) setDigits(toDigits(pending.phone));
      setRestoring(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  // DECISION NEEDED: POST /auth/code takes only the phone, and no call saves Customer.language.
  // The choice is applied and kept on this phone only; the SMS language is up to the server.

  async function submit() {
    if (busy.current) return;
    if (!isValidMobile(digits)) {
      setProblem('auth.error.phone_invalid');
      return;
    }
    busy.current = true;
    setSending(true);
    setProblem(null);
    try {
      const pending = await sendCode(`+91${digits}`);
      await writePending(pending);
      router.replace('/enter_the_sms_code');
    } catch (error) {
      setProblem(errorKey(error));
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  // DECISION NEEDED: "Choose method" is not shown. The only stated method is mobile number plus
  // SMS code (RUL-S020), so there is nothing to switch to.
  // DECISION NEEDED: whether a new customer must accept consent and age (SCR-S011) or give a name
  // before or after the first sign-in. Nothing is asked here.

  if (restoring) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;

  const text = { color: theme.colors.on_surface };

  return (
    <View style={{ flex: 1, padding: 20, gap: 12, backgroundColor: theme.colors.background }}>
      <Text accessibilityRole="header" style={text}>{t('auth.sign_in.title')}</Text>

      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
        {LANGUAGES.map((item) => (
          <Pressable
            key={item.code}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === item.code }}
            onPress={() => setLanguage(item.code)}
            style={{ minHeight: 44, justifyContent: 'center', padding: 8, borderWidth: language === item.code ? 2 : 0, borderColor: theme.colors.primary }}
          >
            <Text style={text}>{item.name}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={text}>{t('auth.sign_in.mobile_label')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={text}>+91</Text>
        <TextInput
          value={digits}
          onChangeText={(value) => {
            setDigits(toDigits(value));
            setProblem(null);
          }}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          editable={!sending}
          onSubmitEditing={submit}
          accessibilityLabel={t('auth.sign_in.mobile_label')}
          style={[text, { flex: 1, minHeight: 44, borderWidth: 1, borderColor: theme.colors.outline }]}
        />
      </View>

      {problem && (
        <Text accessibilityRole="alert" style={{ color: theme.colors.error }}>{t(problem)}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: sending, busy: sending }}
        disabled={sending}
        onPress={submit}
        style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary }}
      >
        {sending ? (
          <ActivityIndicator color={theme.colors.on_primary} />
        ) : (
          <Text style={{ color: theme.colors.on_primary }}>{t('auth.sign_in.send_code')}</Text>
        )}
      </Pressable>
    </View>
  );
}
