// SCR-001 Sign in (route /sign_in)
import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api, ApiError } from '@/foundation/api';
import { useIsOnline } from '@/foundation/network';
import { useT, useLanguage, type Language } from '@/foundation/i18n';
// In-memory only (never persisted, never in the URL): { phone, resendAt }.
import { pendingSignIn } from '@/foundation/pendingSignIn';

// TODO(decision): phone rule is not in the pack. Assumed: Indian mobile, 10 digits starting 6-9, sent as +91XXXXXXXXXX.
const COUNTRY_CODE = '+91';
const PHONE_RULE = /^[6-9]\d{9}$/;
// Used only if the server does not return resend_after_seconds.
const DEFAULT_RESEND_SECONDS = 30;

const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'हिन्दी' },
  { value: 'Marathi', label: 'मराठी' },
];

export default function SignInScreen() {
  const router = useRouter();
  const t = useT();
  const online = useIsOnline();
  // Device-level app language; takes effect at once and is kept by the foundation.
  const { language, setLanguage } = useLanguage();

  // Prefilled when the user comes back through "Change number".
  const [digits, setDigits] = useState(() => pendingSignIn.get()?.phone.slice(COUNTRY_CODE.length) ?? '');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);

  const validate = (value: string): string | null => {
    if (!value) return 'Enter your mobile number.';
    if (!PHONE_RULE.test(value)) return 'Enter a 10 digit mobile number.';
    return null;
  };

  const submit = async () => {
    if (inFlight.current || !online) return;
    const invalid = validate(digits);
    setFieldError(invalid);
    if (invalid) return;

    inFlight.current = true;
    setSending(true);
    setProblem(null);
    const phone = COUNTRY_CODE + digits;
    try {
      const res = await api.sendSignInCode({ phone }); // OP-S055
      const wait = res.resend_after_seconds ?? DEFAULT_RESEND_SECONDS;
      pendingSignIn.set({ phone, resendAt: Date.now() + wait * 1000 });
      router.push('/enter_the_sms_code');
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'validation_failed') setFieldError(t('lib.form.domain.validation_failed'));
      else if (code === 'rate_limited') setProblem(t('lib.auth.domain.locked_out'));
      else if (code === 'network') setProblem(t('lib.common.offline'));
      else setProblem(t('lib.common.error'));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Text accessibilityRole="header">{t('scr_001.title')}</Text>

      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 16 }}>
        {LANGUAGES.map((l) => (
          <Pressable
            key={l.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === l.value }}
            onPress={() => setLanguage(l.value)}
          >
            <Text style={{ fontWeight: language === l.value ? 'bold' : 'normal' }}>{l.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* TODO(decision): the pack's scr_001.identifier / submit_credentials strings are placeholders. */}
      <Text>Mobile number</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Text>{COUNTRY_CODE}</Text>
        <TextInput
          accessibilityLabel="Mobile number"
          keyboardType="number-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          value={digits}
          editable={!sending}
          onChangeText={(v) => {
            let next = v.replace(/\D/g, '');
            // Autofill may include the country code.
            if (next.length === 12 && next.startsWith('91')) next = next.slice(2);
            setDigits(next.slice(0, 10));
            setFieldError(null);
            setProblem(null);
          }}
          onBlur={() => digits && setFieldError(validate(digits))}
          onSubmitEditing={submit}
          style={{ flex: 1, borderWidth: 1, padding: 8 }}
        />
      </View>
      {fieldError && <Text accessibilityLiveRegion="polite">{fieldError}</Text>}

      {problem && <Text accessibilityRole="alert">{problem}</Text>}
      {!online && <Text accessibilityRole="alert">You are offline. A code can be sent once you are connected.</Text>}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: sending || !online, busy: sending }}
        disabled={sending || !online}
        onPress={submit}
      >
        {/* After a failure the same button is the retry. */}
        <Text>{sending ? t('lib.common.loading') : 'Send code'}</Text>
      </Pressable>
    </View>
  );
}
