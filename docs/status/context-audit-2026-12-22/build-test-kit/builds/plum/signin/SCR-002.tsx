// SCR-002 Enter the SMS code (route /enter_the_sms_code; params phone, resend_after_seconds, return_to?)
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { api, ApiError } from '@/foundation/api';
import { useCopy } from '@/foundation/copy';
// signIn keeps the tokens in secure storage and fills the session.
// lastUserId: the person whose session ended on this phone, or null.
import { useSession } from '@/foundation/session';
import { clearBookingDraft } from '@/foundation/booking-draft';

type VerifyResult = {
  tokens: unknown; // handed to the session as it is
  user_id: string;
  role: string;
  is_new: boolean;
};

type Notice =
  | { kind: 'wrong_code' }
  | { kind: 'code_expired' }
  | { kind: 'rate_limited'; minutes: number | null }
  | { kind: 'no_connection' }
  | { kind: 'server' }
  | { kind: 'professional' }
  | { kind: 'supervisor' }
  | { kind: 'sent' };

const PHONE = /^\+91[6-9]\d{9}$/;

function toNotice(e: unknown, call: 'verify' | 'resend'): Notice {
  const err = e instanceof ApiError ? e : null;
  switch (err?.code) {
    case 'rate_limited': {
      // For the code check the sheet gives a 15 minute wait, used if the server sends no time.
      const seconds = err.retryAfterSeconds ?? (call === 'verify' ? 15 * 60 : null);
      return { kind: 'rate_limited', minutes: seconds ? Math.max(1, Math.ceil(seconds / 60)) : null };
    }
    case 'code_expired':
      return { kind: 'code_expired' };
    // TODO(decision): the server's error code for a wrong code is not stated.
    case 'wrong_code':
      return { kind: 'wrong_code' };
    case 'validation_failed':
      return call === 'verify' ? { kind: 'wrong_code' } : { kind: 'server' };
    case 'no_connection':
      return { kind: 'no_connection' };
    default:
      return { kind: 'server' };
  }
}

// Only a path inside the app, and never back into the sign-in screens.
function safeReturnTo(value: string | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  if (value.startsWith('/sign_in') || value.startsWith('/enter_the_sms_code')) return null;
  return value;
}

export default function EnterSmsCodeScreen() {
  const params = useLocalSearchParams<{ phone?: string; resend_after_seconds?: string; return_to?: string }>();
  if (!params.phone || !PHONE.test(params.phone)) return <Redirect href="/sign_in" />;
  return (
    <CodeForm
      key={params.phone}
      phone={params.phone}
      resendAfter={Number(params.resend_after_seconds)}
      returnTo={params.return_to}
    />
  );
}

function CodeForm({ phone, resendAfter, returnTo }: { phone: string; resendAfter: number; returnTo?: string }) {
  const router = useRouter();
  const { t, language } = useCopy();
  const { signIn, lastUserId } = useSession();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // An end time, not a counter, so the seconds stay right after the app was in the background.
  const [resendAt, setResendAt] = useState(
    () => Date.now() + (Number.isFinite(resendAfter) && resendAfter >= 0 ? resendAfter : 30) * 1000,
  );
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const lock = useRef(false);
  const alive = useRef(true);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false; // the person left: a late answer must not sign them in
    };
  }, []);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= resendAt) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [resendAt]);

  async function verify(value: string) {
    if (value.length !== 6 || lock.current) return;
    lock.current = true;
    setBusy('verify');
    setNotice(null);
    try {
      const res = await api.post<VerifyResult>('/auth/code/verify', { phone, code: value });
      if (!alive.current) return;

      if (res.role !== 'customer') {
        // The tokens are dropped: no session is kept.
        setCode('');
        // TODO(decision): words for any role other than professional or supervisor are not stated.
        setNotice(
          res.role === 'professional'
            ? { kind: 'professional' }
            : res.role === 'supervisor'
              ? { kind: 'supervisor' }
              : { kind: 'server' },
        );
        return;
      }

      // TODO(decision): what happens to the draft and return place when somebody else signs in
      // after a session ended. Until decided, nothing of the earlier person is shown.
      const otherPerson = lastUserId !== null && lastUserId !== res.user_id;
      if (otherPerson) await clearBookingDraft();

      // verify gives no name; the foundation has to leave it empty until a source is decided.
      await signIn({
        tokens: res.tokens,
        user_id: res.user_id,
        name: null,
        phone,
        role: res.role,
        language,
      });

      const back = otherPerson ? null : safeReturnTo(returnTo);
      const next = res.is_new ? '/consent_and_age' : (back ?? '/services_home');
      if (router.canDismiss()) router.dismissAll();
      router.replace(next as Href);
    } catch (e) {
      if (!alive.current) return;
      const n = toNotice(e, 'verify');
      // A wrong or old code is cleared; after other failures it stays so "Continue" can retry.
      if (n.kind === 'wrong_code' || n.kind === 'code_expired') {
        setCode('');
        input.current?.focus();
      }
      setNotice(n);
    } finally {
      lock.current = false;
      if (alive.current) setBusy(null);
    }
  }

  async function sendNewCode() {
    if (secondsLeft > 0 || lock.current) return;
    lock.current = true;
    setBusy('resend');
    setNotice(null);
    try {
      // Nobody is signed in yet, so "the session language" is the one chosen on Sign in.
      const res = await api.post<{ resend_after_seconds: number }>('/auth/code', { phone, language });
      if (!alive.current) return;
      setCode('');
      setResendAt(Date.now() + res.resend_after_seconds * 1000);
      setNow(Date.now());
      setNotice({ kind: 'sent' });
    } catch (e) {
      if (alive.current) setNotice(toNotice(e, 'resend'));
    } finally {
      lock.current = false;
      if (alive.current) setBusy(null);
    }
  }

  function changeNumber() {
    alive.current = false;
    router.dismissTo({
      pathname: '/sign_in',
      params: { phone, ...(returnTo ? { return_to: returnTo } : {}) },
    });
  }

  function noticeText(n: Notice): string {
    switch (n.kind) {
      case 'wrong_code':
        return t('sms_code.wrong_code', 'That code is not right.');
      case 'code_expired':
        return t('sms_code.expired', 'This code is too old. Ask for a new one.');
      case 'rate_limited':
        return n.minutes === null
          ? t('sms_code.rate_limited_no_time', 'Too many tries. Please try again later.')
          : t('sms_code.rate_limited', 'Too many tries. Try again in {minutes} minutes.', { minutes: n.minutes });
      case 'no_connection':
        return t('error.no_connection', 'No connection. Nothing was sent.');
      case 'server':
        return t('error.server', 'Something went wrong on our side. Please try again.');
      case 'professional':
        return t('sms_code.use_pro', 'This number works in GharSeva Pro.');
      case 'supervisor':
        return t('sms_code.use_supervisor', 'This number works in GharSeva Supervisor.');
      case 'sent':
        return t('sms_code.sent', 'A new code is on its way.');
    }
  }

  const canContinue = code.length === 6 && busy === null;
  const canResend = secondsLeft === 0 && busy === null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 16 }}>
        <Text accessibilityRole="header" style={{ fontSize: 24 }}>
          {t('sms_code.title', 'Enter the SMS code')}
        </Text>
        <Text>
          {t('sms_code.sent_to', 'The code was sent to {phone}.', {
            phone: `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`,
          })}
        </Text>

        <TextInput
          ref={input}
          accessibilityLabel={t('sms_code.code_label', '6 digit code')}
          value={code}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '').slice(0, 6);
            if (digits === code) return;
            setCode(digits);
            if (digits.length > 0) setNotice(null);
            if (digits.length === 6) void verify(digits);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          autoFocus
          editable={busy === null}
          style={{ borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 24, letterSpacing: 8 }}
        />

        {notice && <Text accessibilityLiveRegion="polite">{noticeText(notice)}</Text>}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinue, busy: busy === 'verify' }}
          disabled={!canContinue}
          onPress={() => void verify(code)}
          style={{ padding: 16, borderWidth: 1, borderRadius: 12, alignItems: 'center', opacity: canContinue ? 1 : 0.5 }}
        >
          <Text>{busy === 'verify' ? t('sms_code.checking', 'Checking...') : t('sms_code.continue', 'Continue')}</Text>
        </Pressable>

        {secondsLeft > 0 && (
          <Text>{t('sms_code.wait', 'You can ask for a new code in {seconds} seconds.', { seconds: secondsLeft })}</Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canResend, busy: busy === 'resend' }}
          disabled={!canResend}
          onPress={() => void sendNewCode()}
          style={{ padding: 16, alignItems: 'center', opacity: canResend ? 1 : 0.5 }}
        >
          <Text>
            {busy === 'resend' ? t('sms_code.sending', 'Sending...') : t('sms_code.send_new', 'Send a new code')}
          </Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={changeNumber} style={{ padding: 16, alignItems: 'center' }}>
          <Text>{t('sms_code.change_number', 'Change number')}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
