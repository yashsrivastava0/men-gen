// SCR-009 Check and book. Route: /check_and_book
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { api, ApiError, newIdempotencyKey } from '@/foundation/api';
import { useBookingDraft, useWaitingPhotos } from '@/foundation/draft';
import { readSaved, writeSaved, markStale } from '@/foundation/saved';
import { t } from '@/foundation/copy';
import { formatMoney, formatDay, formatSlot, formatTime } from '@/foundation/format';

type Service = {
  id: string;
  name: string;
  service_group: string;
  price_kind: 'fixed' | 'visit_fee' | 'measuring';
  fixed_price?: number | null; // paise
  visit_fee?: number | null;
  usual_price_from?: number | null;
  usual_price_to?: number | null;
  usual_minutes: number;
  status: 'offered' | 'paused';
};

type Address = {
  id: string;
  label: 'Home' | 'Office' | 'Family' | 'Other';
  flat_number: string;
  building?: string | null;
  area?: string | null;
};

type Loaded<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'failed'; message: string; saved?: { data: T; savedAt: string } };

const MAX_PHOTOS = 5;
const SLOT_MS = 2 * 60 * 60 * 1000;
const HERE = '/check_and_book';

const has = (n: number | null | undefined): n is number => typeof n === 'number';

// null means the price cannot be said in full: show nothing and allow nothing.
function priceLine(s: Service): { text: string; spoken: string } | null {
  if (s.price_kind === 'fixed') {
    if (!has(s.fixed_price)) return null;
    const text = t('price.fixed', '{price}, GST included', { price: formatMoney(s.fixed_price) });
    return { text, spoken: t('price.fixed_spoken', 'Fixed price {line}', { line: text }) };
  }
  if (s.price_kind === 'visit_fee') {
    if (!has(s.visit_fee) || !has(s.usual_price_from) || !has(s.usual_price_to)) return null;
    const text = t(
      'price.visit_fee',
      'Visit fee {fee}, taken off the bill. Usually {from} to {to}, GST included',
      { fee: formatMoney(s.visit_fee), from: formatMoney(s.usual_price_from), to: formatMoney(s.usual_price_to) },
    );
    return { text, spoken: text };
  }
  if (s.price_kind === 'measuring') {
    let text = t('price.measuring', 'Price after a measuring visit');
    if (has(s.visit_fee)) {
      // TODO decision: is this visit fee taken off the bill? Nothing is claimed about that here.
      text += '. ' + t('price.measuring_fee', 'Visit fee {fee}, GST included', { fee: formatMoney(s.visit_fee) });
    }
    return { text, spoken: text };
  }
  return null;
}

function loadFailureWords(e: unknown): string {
  if (e instanceof ApiError && e.code === 'no_connection') {
    return t('error.no_connection', 'No connection. Nothing was sent.');
  }
  return t('error.server', 'Something went wrong on our side. Please try again.');
}

export default function CheckAndBook() {
  const { draft, ready: draftReady, update, clear, keepSubmitKey } = useBookingDraft();
  const waiting = useWaitingPhotos().filter((p) => p.target === 'draft');

  const [service, setService] = useState<Loaded<Service>>({ state: 'loading' });
  const [address, setAddress] = useState<Loaded<Address>>({ state: 'loading' });
  const [reloadCount, setReloadCount] = useState(0);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const sendingRef = useRef(false);
  const leaving = useRef(false); // true once we have decided where to go next

  const serviceId = draft?.service_id;
  const addressId = draft?.address_id;
  const slotStart = draft?.slot_start;
  const note = draft?.note?.trim() ?? '';
  const photoIds: string[] = draft?.photo_ids ?? [];

  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      setProblem(null);
    }, []),
  );

  // Open the earliest step whose part of the draft is missing.
  useFocusEffect(
    useCallback(() => {
      if (!draftReady || leaving.current) return;
      // Without a service id the Service and price route cannot be opened.
      if (!serviceId) router.replace('/services_home');
      else if (!addressId) router.replace('/saved_addresses');
      else if (!slotStart) router.replace('/choose_a_day_and_slot');
    }, [draftReady, serviceId, addressId, slotStart]),
  );

  // Loaded on every focus, so a changed service or address is never shown stale.
  useFocusEffect(
    useCallback(() => {
      if (!draftReady || !serviceId || !addressId) return;
      let live = true;

      async function load<T>(path: string, set: (v: Loaded<T>) => void, onGone: () => void) {
        set({ state: 'loading' });
        try {
          const data = await api.get<T>(path);
          if (!live) return;
          set({ state: 'ready', data });
          writeSaved(path, data).catch(() => {});
        } catch (e) {
          if (!live) return;
          if (e instanceof ApiError && e.code === 'not_found') {
            onGone();
            return;
          }
          const saved = (await readSaved<T>(path).catch(() => null)) ?? undefined;
          if (live) set({ state: 'failed', message: loadFailureWords(e), saved });
        }
      }

      load<Service>(`/services/${serviceId}`, setService, () => {
        leaving.current = true;
        router.replace('/services_home');
      });
      load<Address>(`/addresses/${addressId}`, setAddress, () => {
        leaving.current = true;
        update({ address_id: undefined, slot_start: undefined });
        router.replace('/saved_addresses');
      });

      return () => {
        live = false;
      };
    }, [draftReady, serviceId, addressId, reloadCount]),
  );

  // What is shown: fresh data, or what was saved last (with its time).
  const shownService =
    service.state === 'ready' ? service.data : service.state === 'failed' ? service.saved?.data : undefined;
  const shownAddress =
    address.state === 'ready' ? address.data : address.state === 'failed' ? address.saved?.data : undefined;
  // Ignore data that belongs to an earlier choice.
  const s = shownService && shownService.id === serviceId ? shownService : undefined;
  const a = shownAddress && shownAddress.id === addressId ? shownAddress : undefined;
  const price = s ? priceLine(s) : null;

  const paused = service.state === 'ready' && s?.status === 'paused';
  const photosWaiting = waiting.length > 0;
  const tooManyPhotos = photoIds.length + waiting.length > MAX_PHOTOS;

  const canConfirm =
    !sending &&
    !!serviceId &&
    !!addressId &&
    !!slotStart &&
    service.state === 'ready' &&
    address.state === 'ready' &&
    !!s &&
    !!a &&
    s.status === 'offered' &&
    !!price &&
    !photosWaiting &&
    !tooManyPhotos;

  async function confirm() {
    if (!canConfirm || sendingRef.current || !serviceId || !addressId || !slotStart) return;
    sendingRef.current = true;
    setSending(true);
    setProblem(null);

    const body = {
      service_id: serviceId,
      address_id: addressId,
      slot_start: slotStart,
      note,
      photo_ids: photoIds,
    };

    try {
      // Same content: same key, also after the app was closed. Changed content: a new intention.
      const fingerprint = JSON.stringify(body);
      let key = draft?.submit?.fingerprint === fingerprint ? draft.submit.key : undefined;
      if (!key) {
        key = newIdempotencyKey();
        await keepSubmitKey({ fingerprint, key }); // stored before anything is sent
      }

      const booking = await api.post<{ id: string }>('/bookings', body, {
        headers: { 'Idempotency-Key': key },
        timeoutMs: 15000,
      });

      leaving.current = true;
      await clear();
      markStale(['bookings', `bookings/${booking.id}`, `services/${serviceId}/slots`]);
      router.dismissTo('/services_home');
      router.push({
        pathname: '/booking_details/[booking_id]',
        params: { booking_id: booking.id, notice: 'booked' }, // "Booked. We are looking for a professional."
      });
    } catch (e) {
      handleFailure(e);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function handleFailure(e: unknown) {
    const code = e instanceof ApiError ? e.code : 'server';
    switch (code) {
      case 'slot_taken':
        Alert.alert(
          t('book.slot_taken', 'That slot was just taken. Please pick another.'),
          undefined,
          [
            {
              text: t('common.ok', 'OK'),
              onPress: () => {
                leaving.current = true;
                update({ slot_start: undefined });
                router.push({ pathname: '/choose_a_day_and_slot', params: { returnTo: HERE } });
              },
            },
          ],
          { cancelable: false },
        );
        return;
      case 'service_paused':
        Alert.alert(
          t('book.service_paused', 'This service cannot be booked right now.'),
          undefined,
          [
            {
              text: t('common.ok', 'OK'),
              onPress: () => {
                leaving.current = true;
                router.dismissTo('/services_home');
              },
            },
          ],
          { cancelable: false },
        );
        return;
      case 'no_connection':
        setProblem(t('book.no_connection', 'No connection. Nothing is booked yet.'));
        return;
      case 'unauthenticated':
        // The api client opens sign-in and returns here; the draft and its key are kept.
        setProblem(t('error.unauthenticated', 'Please sign in again.'));
        return;
      case 'rate_limited': {
        const seconds = (e as ApiError).retryAfterSeconds;
        setProblem(
          seconds
            ? t('error.rate_limited', 'Too many tries. Try again in {minutes} minutes.', {
                minutes: Math.ceil(seconds / 60),
              })
            : t('error.server', 'Something went wrong on our side. Please try again.'),
        );
        return;
      }
      case 'validation_failed': {
        const words = Object.values((e as ApiError).fields ?? {}).join(' ');
        setProblem(words || t('error.server', 'Something went wrong on our side. Please try again.'));
        return;
      }
      default:
        setProblem(t('error.server', 'Something went wrong on our side. Please try again.'));
    }
  }

  // The step is told to come back here.
  function change(part: 'service' | 'home' | 'slot' | 'extras') {
    if (sendingRef.current || !serviceId) return;
    const params = { returnTo: HERE };
    if (part === 'service') {
      router.push({ pathname: '/service_and_price/[service_id]', params: { ...params, service_id: serviceId } });
    } else if (part === 'home') {
      router.push({ pathname: '/saved_addresses', params });
    } else if (part === 'slot') {
      router.push({ pathname: '/choose_a_day_and_slot', params });
    } else {
      router.push({ pathname: '/photos_and_note', params });
    }
  }

  const changeButton = (part: 'service' | 'home' | 'slot' | 'extras', label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('common.change', 'Change')} ${label}`}
      disabled={sending}
      onPress={() => change(part)}
    >
      <Text>{t('common.change', 'Change')}</Text>
    </Pressable>
  );

  const failedNotice = (value: Loaded<unknown>) =>
    value.state === 'failed' ? (
      <View accessibilityLiveRegion="polite">
        <Text>{value.message}</Text>
        {value.saved ? (
          <Text>{t('common.saved_at', 'Saved at {time}', { time: formatTime(value.saved.savedAt) })}</Text>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => setReloadCount((n) => n + 1)}>
          <Text>{t('common.retry', 'Try again')}</Text>
        </Pressable>
      </View>
    ) : null;

  if (!draftReady || !serviceId || !addressId || !slotStart) return <ActivityIndicator />;

  const slotEnd = new Date(new Date(slotStart).getTime() + SLOT_MS).toISOString();

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View>
        {s ? (
          <>
            <Text accessibilityRole="header">{s.name}</Text>
            <Text>{t(`service_group.${s.service_group}`, s.service_group)}</Text>
            <Text>{t('service.usual_minutes', 'Usually takes {minutes} minutes', { minutes: s.usual_minutes })}</Text>
            {price ? (
              <Text accessibilityLabel={price.spoken}>{price.text}</Text>
            ) : (
              // TODO decision: the price data is incomplete. Confirm stays disabled.
              <Text>{t('price.unavailable', 'The price cannot be shown right now.')}</Text>
            )}
          </>
        ) : service.state !== 'failed' ? (
          <ActivityIndicator />
        ) : null}
        {failedNotice(service)}
        {changeButton('service', t('book.part_service', 'service'))}
      </View>

      <View>
        {a ? (
          <>
            <Text>{t(`address.label.${a.label}`, a.label)}</Text>
            <Text>{[a.flat_number, a.building, a.area].filter(Boolean).join(', ')}</Text>
          </>
        ) : address.state !== 'failed' ? (
          <ActivityIndicator />
        ) : null}
        {failedNotice(address)}
        {changeButton('home', t('book.part_home', 'home'))}
      </View>

      <View>
        <Text>
          {formatDay(slotStart)}, {formatSlot(slotStart, slotEnd)}
        </Text>
        {changeButton('slot', t('book.part_slot', 'day and slot'))}
      </View>

      {/* With neither note nor photos the part, and its Change button, is left out. */}
      {note || photoIds.length || waiting.length ? (
        <View>
          {note ? <Text>{note}</Text> : null}
          {photoIds.length ? (
            // TODO decision: there is no call that shows an uploaded file by its id, so only a count.
            <Text>{t('book.photo_count', 'Photos added: {count}', { count: photoIds.length })}</Text>
          ) : null}
          {waiting.map((p) => (
            <Image key={p.uri} source={{ uri: p.uri }} style={{ width: 72, height: 72 }} />
          ))}
          {photosWaiting ? (
            <Text>{t('book.photos_waiting', 'Some photos are not sent yet. Send or remove them to book.')}</Text>
          ) : null}
          {tooManyPhotos ? <Text>{t('book.too_many_photos', 'At most 5 photos.')}</Text> : null}
          {changeButton('extras', t('book.part_extras', 'note and photos'))}
        </View>
      ) : null}

      <Text>{t('book.pay_after', 'You pay after the work, by UPI, card or cash.')}</Text>

      {paused ? <Text>{t('book.service_paused', 'This service cannot be booked right now.')}</Text> : null}
      {paused ? (
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/services_home')}>
          <Text>{t('book.see_services', 'See other services')}</Text>
        </Pressable>
      ) : null}
      {problem ? <Text accessibilityLiveRegion="assertive">{problem}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canConfirm, busy: sending }}
        disabled={!canConfirm}
        onPress={confirm}
        style={{ opacity: canConfirm ? 1 : 0.5 }}
      >
        {sending ? <ActivityIndicator /> : <Text>{t('book.confirm', 'Confirm booking')}</Text>}
      </Pressable>
    </ScrollView>
  );
}
