// SCR-002 Enter the SMS code (route /enter_the_sms_code)
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { api, ApiError } from '@/foundation/api';
import { useIsOnline } from '@/foundation/network';
import { useT } from '@/foundation/i18n';
import { useSession } from '@/foundation/session';
import { takeReturnTo } from '@/foundation/navigation';
import { pendingSignIn } from '@/foundation/pendingSignIn';

// TODO(decision): the SMS code length is not in the pack. Accepting 4 to 8 digits; the server decides.
const CODE_RULE = /^\d{4,8}$/;
const DEFAULT_RESEND_SECONDS = 30;

const secondsUntil = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000));

export default function EnterSmsCodeScreen() {
  const router = useRouter();
  const t = useT();
  const online = useIsOnline();
  const { signIn } = useSession();

  // Read once: clearing the store after success must not trigger the redirect below.
  const [pending] = useState(() => pendingSignIn.get());
  const [resendAt, setResendAt] = useState(pending?.resendAt ?? 0);
  const [wait, setWait] = useState(() => secondsUntil(pending?.resendAt ?? 0));
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(() => t('lib.auth.domain.code_sent'));
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const inFlight = useRef(false);

  // Computed from a timestamp so the wait stays right after the app was in the background.
  useEffect(() => {
    setWait(secondsUntil(resendAt));
    const timer = setInterval(() => {
      const left = secondsUntil(resendAt);
      setWait(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  // Opened without a number (deep link, or the app was restarted).
  if (!pending) return <Redirect href="/sign_in" />;

  const validate = (value: string): string | null => {
    if (!value) return 'Enter the code from the SMS.';
    if (!CODE_RULE.test(value)) return 'Enter the full code, digits only.';
    return null;
  };

  const submit = async () => {
    if (inFlight.current || !online) return;
    const invalid = validate(code);
    setFieldError(invalid);
    if (invalid) return;

    inFlight.current = true;
    setBusy('verify');
    setProblem(null);
    setNotice(null);
    try {
      const res = await api.verifySignInCode({ phone: pending.phone, code }); // OP-S056
      // TODO(decision): OP-S056 returns no role and no "new user" flag. Who may use the customer app,
      // and how a new customer's record (name, language; OP-S003) gets created, are undecided.
      await signIn({
        accessToken: res.access_token,
        refreshToken: res.refresh_token,
        expiresInSeconds: res.expires_in_seconds,
        userId: res.user_id,
      });
      pendingSignIn.clear();
      setCode('');
      // A screen the user was sent away from wins; otherwise SCR-003.
      router.replace(takeReturnTo() ?? '/services_home');
    } catch (e) {
      const errorCode = e instanceof ApiError ? e.code : undefined;
      // The code stays in the input after every failure.
      // The server reports no separate "expired" error, so the copy points to resending too.
      if (errorCode === 'unauthenticated') {
        setProblem(`${t('lib.auth.domain.wrong_credentials')} You can also ask for a new code.`);
      } else if (errorCode === 'rate_limited') setProblem(t('lib.auth.domain.locked_out'));
      else if (errorCode === 'network') setProblem(t('lib.common.offline'));
      else setProblem(t('lib.common.error'));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const resend = async () => {
    if (inFlight.current || !online || wait > 0) return;
    inFlight.current = true;
    setBusy('resend');
    setProblem(null);
    setNotice(null);
    try {
      const res = await api.sendSignInCode({ phone: pending.phone }); // OP-S055
      const next = Date.now() + (res.resend_after_seconds ?? DEFAULT_RESEND_SECONDS) * 1000;
      pendingSignIn.set({ phone: pending.phone, resendAt: next });
      setResendAt(next);
      setWait(secondsUntil(next));
      setCode('');
      setFieldError(null);
      setNotice(t('lib.auth.domain.code_sent'));
    } catch (e) {
      const errorCode = e instanceof ApiError ? e.code : undefined;
      if (errorCode === 'rate_limited') setProblem(t('lib.auth.domain.locked_out'));
      else if (errorCode === 'network') setProblem(t('lib.common.offline'));
      // validation_failed means the number was refused: "Change number" is the way out.
      else if (errorCode === 'validation_failed') setProblem(t('lib.form.domain.validation_failed'));
      else setProblem(t('lib.common.error'));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const changeNumber = () => {
    // The pending number is kept so SCR-001 can prefill it.
    if (router.canGoBack()) router.back();
    else router.replace('/sign_in');
  };

  const resendDisabled = busy !== null || !online || wait > 0;
  const submitDisabled = busy !== null || !online;

  // Not rendered on purpose:
  // - open_applications_to_check, open_apply_to_work_with_us: not customer screens.
  // - open_saved_addresses: its target needs a session, which does not exist on this screen.
  // TODO(decision): confirm these three actions and the landing screen (SCR-003 or SCR-005).
  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Text accessibilityRole="header">{t('scr_002.title')}</Text>

      {notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
      <Text>{pending.phone}</Text>

      <Text>{t('scr_002.code')}</Text>
      <TextInput
        accessibilityLabel={t('scr_002.code')}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        value={code}
        editable={busy !== 'verify'}
        onChangeText={(v) => {
          setCode(v.replace(/\D/g, '').slice(0, 8));
          setFieldError(null);
          setProblem(null);
        }}
        onBlur={() => code && setFieldError(validate(code))}
        onSubmitEditing={submit}
        style={{ borderWidth: 1, padding: 8 }}
      />
      {fieldError && <Text accessibilityLiveRegion="polite">{fieldError}</Text>}

      {problem && <Text accessibilityRole="alert">{problem}</Text>}
      {!online && (
        <Text accessibilityRole="alert">You are offline. Checking or resending a code needs a connection.</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: submitDisabled, busy: busy === 'verify' }}
        disabled={submitDisabled}
        onPress={submit}
      >
        <Text>{busy === 'verify' ? t('lib.common.loading') : t('scr_002.submit_code')}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: resendDisabled, busy: busy === 'resend' }}
        disabled={resendDisabled}
        onPress={resend}
      >
        <Text>
          {busy === 'resend'
            ? t('lib.common.loading')
            : wait > 0
              ? `${t('scr_002.resend_code')} (${wait} s)`
              : t('scr_002.resend_code')}
        </Text>
      </Pressable>

      <Pressable accessibilityRole="button" disabled={busy !== null} onPress={changeNumber}>
        <Text>{t('scr_002.change_number')}</Text>
      </Pressable>
    </View>
  );
}
