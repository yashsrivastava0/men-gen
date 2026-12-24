// SCR-002 Enter the SMS code  (route /enter_the_sms_code)
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { api, ApiError } from '@/foundation/api';
import { useCopy } from '@/foundation/i18n';
import { useSession } from '@/foundation/session';
import { useTheme } from '@/foundation/theme';
import { clearPending, errorKey, readPending, sendCode, writePending, type PendingSignIn } from './SCR-001';

// The code length is not stated, so it is not fixed here; the server is the judge.
const CODE_MIN = 4;
const CODE_MAX = 8;
// TO CONFIRM: how long an SMS is awaited before more help is offered.
const SMS_WAIT_SECONDS = 120;
// TO CONFIRM: wait after a rate_limited resend; the error states no time.
const RATE_LIMITED_WAIT_SECONDS = 60;

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in_seconds: number;
  user_id: string;
};

export default function EnterSmsCode() {
  const theme = useTheme();
  const { t } = useCopy();
  // signIn keeps the tokens in secure storage; returnTo is the place an expired session left.
  const { signIn, returnTo } = useSession();

  const [pending, setPending] = useState<PendingSignIn | null>(null);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(Date.now());
  const [working, setWorking] = useState<'verify' | 'resend' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = useRef(false);

  // Load the number the code went to. Without one there is nothing to verify.
  useEffect(() => {
    let alive = true;
    readPending().then((value) => {
      if (!alive) return;
      if (value?.awaitingCode) setPending(value);
      else router.replace('/sign_in');
    });
    return () => {
      alive = false;
    };
  }, []);

  // Times are compared with the clock, so they stay right after the app was in the background.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!pending) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;

  const secondsLeft = Math.max(0, Math.ceil((pending.resendAt - now) / 1000));
  const waitedTooLong = now - pending.sentAt >= SMS_WAIT_SECONDS * 1000;
  const canResend = secondsLeft === 0 && !working;
  const canSubmit = code.length >= CODE_MIN && !working;

  async function submit() {
    if (busy.current || !pending) return;
    if (code.length < CODE_MIN) {
      setProblem('auth.error.code_incomplete');
      return;
    }
    busy.current = true;
    setWorking('verify');
    setProblem(null);
    setNotice(null);
    try {
      const tokens = await api.post<TokenResponse>('/auth/code/verify', { phone: pending.phone, code }, { auth: false });
      // DECISION NEEDED: what happens when a professional or supervisor number signs in to the
      // customer app (GET /me role_ids). Data access stays with the server's own checks.
      await signIn(tokens);
      // A failure to forget the number must not undo a completed sign-in.
      await clearPending().catch(() => undefined);
      router.replace(returnTo ?? '/services_home');
    } catch (error) {
      const kind = error instanceof ApiError ? error.kind : 'unexpected';
      if (kind === 'unauthenticated') {
        setCode('');
        setProblem('auth.error.code_wrong_or_expired');
      } else {
        setProblem(errorKey(error)); // the typed code stays, so the same button retries
      }
    } finally {
      busy.current = false;
      setWorking(null);
    }
  }

  async function resend() {
    if (busy.current || !pending || secondsLeft > 0) return;
    busy.current = true;
    setWorking('resend');
    setProblem(null);
    setNotice(null);
    try {
      const next = await sendCode(pending.phone);
      setPending(next);
      setNow(Date.now());
      setCode('');
      setNotice('auth.code.sent_again');
      await writePending(next);
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'rate_limited') {
        const next = { ...pending, resendAt: Date.now() + RATE_LIMITED_WAIT_SECONDS * 1000 };
        setPending(next);
        await writePending(next).catch(() => undefined);
      }
      setProblem(errorKey(error));
    } finally {
      busy.current = false;
      setWorking(null);
    }
  }

  async function changeNumber() {
    if (busy.current || !pending) return;
    busy.current = true;
    try {
      await writePending({ ...pending, awaitingCode: false });
    } catch {
      await clearPending().catch(() => undefined);
    }
    router.replace('/sign_in');
  }

  // DECISION NEEDED: "Open applications to check", "Open apply to work with us" and
  // "Open saved addresses" are not shown. The first two belong to other apps; saved addresses
  // cannot be opened before sign-in.

  const text = { color: theme.colors.on_surface };
  const touch = { minHeight: 44, justifyContent: 'center' as const, alignItems: 'center' as const };

  return (
    <View style={{ flex: 1, padding: 20, gap: 12, backgroundColor: theme.colors.background }}>
      <Text accessibilityRole="header" style={text}>{t('auth.code.title')}</Text>
      <Text style={text}>{t('auth.code.sent_to', { phone: pending.phone })}</Text>

      <TextInput
        value={code}
        onChangeText={(value) => {
          setCode(value.replace(/\D/g, '').slice(0, CODE_MAX));
          setProblem(null);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        editable={working !== 'verify'}
        onSubmitEditing={submit}
        accessibilityLabel={t('auth.code.label')}
        style={[text, { minHeight: 44, borderWidth: 1, borderColor: theme.colors.outline }]}
      />

      {notice && <Text accessibilityLiveRegion="polite" style={text}>{t(notice)}</Text>}
      {problem && (
        <Text accessibilityRole="alert" style={{ color: theme.colors.error }}>{t(problem)}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy: working === 'verify' }}
        disabled={!canSubmit}
        onPress={submit}
        style={[touch, { backgroundColor: canSubmit ? theme.colors.primary : theme.colors.disabled_container }]}
      >
        {working === 'verify' ? (
          <ActivityIndicator />
        ) : (
          <Text style={{ color: canSubmit ? theme.colors.on_primary : theme.colors.disabled_content }}>
            {t('auth.code.submit')}
          </Text>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canResend, busy: working === 'resend' }}
        disabled={!canResend}
        onPress={resend}
        style={touch}
      >
        {working === 'resend' ? (
          <ActivityIndicator />
        ) : (
          <Text style={{ color: canResend ? theme.colors.primary : theme.colors.disabled_content }}>
            {secondsLeft > 0 ? t('auth.code.resend_in', { count: secondsLeft }) : t('auth.code.resend')}
          </Text>
        )}
      </Pressable>

      <Pressable accessibilityRole="button" disabled={!!working} onPress={changeNumber} style={touch}>
        <Text style={{ color: theme.colors.primary }}>{t('auth.code.change_number')}</Text>
      </Pressable>

      {waitedTooLong && (
        <View style={{ gap: 8 }}>
          <Text style={text}>{t('auth.code.not_arrived_help')}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/contact_info')} style={touch}>
            <Text style={{ color: theme.colors.primary }}>{t('auth.code.contact_support')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
