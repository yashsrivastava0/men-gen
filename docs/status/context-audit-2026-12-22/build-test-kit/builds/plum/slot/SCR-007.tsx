// SCR-007 Choose a day and slot. Route: /choose_a_day_and_slot
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

// Foundation (built by another developer; names assumed).
import { api, ApiError } from '../foundation/api'; // api.get<T>(path); 15 s timeout; throws ApiError
import { useBookingDraft } from '../foundation/draft'; // { draft, ready, setSlotStart }
import { useT, useLanguage } from '../foundation/i18n'; // t(key, english, params)
import { requireSignIn } from '../foundation/session';

type Service = {
  id: string;
  name: string;
  price_kind: 'fixed' | 'visit_fee' | 'measuring';
  fixed_price?: number | null; // paise
  visit_fee?: number | null; // paise
  usual_price_from?: number | null; // paise
  usual_price_to?: number | null; // paise
  status: 'offered' | 'paused';
};
type Slot = { start: string; end: string; free: boolean };
type Day = { date: string; slots: Slot[] }; // date: YYYY-MM-DD, a Pune day

type Load =
  | { kind: 'loading' }
  | { kind: 'failed'; error: unknown }
  | { kind: 'paused' }
  | { kind: 'ready'; service: Service; days: Day[] };

const PUNE_OFFSET_MS = 330 * 60 * 1000;

const sameInstant = (a: string, b: string) => Date.parse(a) === Date.parse(b);
const hasFree = (d: Day) => d.slots.some((s) => s.free);
const findSlot = (days: Day[], start: string) => {
  for (const day of days) {
    const slot = day.slots.find((s) => sameInstant(s.start, start));
    if (slot) return { day, slot };
  }
  return null;
};

// A price that lacks an amount is never shown in part and never guessed.
function priceIsComplete(s: Service): boolean {
  if (s.price_kind === 'fixed') return s.fixed_price != null;
  if (s.price_kind === 'visit_fee') {
    return s.visit_fee != null && s.usual_price_from != null && s.usual_price_to != null;
  }
  return s.price_kind === 'measuring';
}

export default function ChooseDayAndSlot() {
  const t = useT();
  const language: string = useLanguage(); // 'en' | 'hi' | 'mr'
  const { draft, ready, setSlotStart } = useBookingDraft();
  const serviceId: string | undefined = draft?.service_id;
  const addressId: string | undefined = draft?.address_id;

  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [date, setDate] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [slotGone, setSlotGone] = useState(false);

  // Refs so that a reload sees the latest choice without restarting itself.
  const chosenRef = useRef<string | null>(null);
  const dateRef = useRef<string | null>(null);
  const draftSlotRef = useRef<string | null>(null);
  draftSlotRef.current = draft?.slot_start ?? null;
  const pathRef = useRef<string>('');
  const requestRef = useRef(0);
  const leavingRef = useRef(false);

  const choose = useCallback((start: string | null) => {
    chosenRef.current = start;
    setChosen(start);
  }, []);
  const chooseDate = useCallback((value: string | null) => {
    dateRef.current = value;
    setDate(value);
  }, []);

  const reload = useCallback(async () => {
    if (!serviceId || !addressId) return;
    const request = ++requestRef.current;
    setLoad({ kind: 'loading' }); // old slots are never left on screen: one could be gone

    const [serviceResult, slotsResult] = await Promise.allSettled([
      api.get<Service>(`/services/${encodeURIComponent(serviceId)}`),
      api.get<{ days: Day[] }>(
        `/services/${encodeURIComponent(serviceId)}/slots?address_id=${encodeURIComponent(addressId)}`,
      ),
    ]);
    if (request !== requestRef.current) return; // a newer load has taken over

    const failures = [serviceResult, slotsResult].flatMap((r) =>
      r.status === 'rejected' ? [r.reason] : [],
    );
    if (failures.some((e) => e instanceof ApiError && e.kind === 'unauthenticated')) {
      setLoad({ kind: 'failed', error: failures[0] });
      requireSignIn('/choose_a_day_and_slot'); // comes back here, draft kept
      return;
    }
    if (serviceResult.status === 'fulfilled' && serviceResult.value.status === 'paused') {
      setLoad({ kind: 'paused' });
      return;
    }
    if (serviceResult.status === 'rejected' || slotsResult.status === 'rejected') {
      setLoad({ kind: 'failed', error: failures[0] });
      return;
    }

    const service = serviceResult.value;
    const days = slotsResult.value.days;

    let wanted = chosenRef.current ?? draftSlotRef.current;
    const found = wanted ? findSlot(days, wanted) : null;
    if (wanted && !found?.slot.free) {
      if (draftSlotRef.current && sameInstant(draftSlotRef.current, wanted)) {
        await setSlotStart(null); // only slot_start; the rest of the draft stays
        draftSlotRef.current = null;
        if (request !== requestRef.current) return;
      }
      wanted = null;
      setSlotGone(true);
    }
    choose(wanted && found ? found.slot.start : null);

    // Keep the day being looked at; else the day of the slot; else the first day with a free slot.
    const kept = days.find((d) => d.date === dateRef.current) ?? (wanted ? found?.day : undefined);
    chooseDate((kept ?? days.find(hasFree) ?? days[0])?.date ?? null);
    setLoad({ kind: 'ready', service, days });
  }, [serviceId, addressId, setSlotStart, choose, chooseDate]);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return; // the draft is still being read from the phone
      // Service and price needs a service_id in its route, so without one we start at Services home.
      if (!serviceId) {
        router.replace('/services_home');
        return;
      }
      if (!addressId) {
        router.replace('/saved_addresses');
        return;
      }
      const path = `${serviceId}|${addressId}`;
      if (pathRef.current !== path) {
        // A new service or home: forget what was picked for the old one.
        pathRef.current = path;
        choose(null);
        chooseDate(null);
        setSlotGone(false);
      }
      leavingRef.current = false;
      reload();

      let wasAway = false;
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'background') wasAway = true;
        if (state === 'active' && wasAway) {
          wasAway = false;
          reload();
        }
      });
      return () => {
        sub.remove();
        requestRef.current++; // drop answers that arrive after leaving
      };
    }, [ready, serviceId, addressId, reload, choose, chooseDate]),
  );

  // ---- words ----
  const locale = `${language}-IN`;
  const money = (paise: number) =>
    'Rs ' +
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(paise / 100);

  const dayText = (value: string, weekday: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale, {
      weekday,
      day: 'numeric',
      month: weekday === 'long' ? 'long' : 'short',
      timeZone: 'UTC',
    }).format(new Date(`${value}T00:00:00Z`));

  const timeParts = (iso: string) => {
    const d = new Date(Date.parse(iso) + PUNE_OFFSET_MS);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    const num = new Intl.NumberFormat(locale);
    const clock = `${num.format(h % 12 || 12)}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
    const half = h < 12 ? t('time.am', 'am') : t('time.pm', 'pm');
    return { clock, half };
  };

  const slotText = (s: Slot) => {
    const from = timeParts(s.start);
    const to = timeParts(s.end);
    const first = from.half === to.half ? from.clock : `${from.clock} ${from.half}`;
    return t('slot.range', '{from} to {to}', { from: first, to: `${to.clock} ${to.half}` });
  };

  const priceLines = (s: Service): string[] => {
    const gst = t('price.gst', 'Includes GST');
    const fee = (paise: number) =>
      t('price.visit_fee', 'Visit fee {fee}, taken off the final bill', { fee: money(paise) });
    if (s.price_kind === 'fixed') return [money(s.fixed_price as number), gst];
    if (s.price_kind === 'visit_fee') {
      return [
        fee(s.visit_fee as number),
        t('price.usual', 'Usual price {from} to {to}', {
          from: money(s.usual_price_from as number),
          to: money(s.usual_price_to as number),
        }),
        gst,
      ];
    }
    const lines = [t('price.measuring', 'Price after a measuring visit')];
    if (s.visit_fee != null) lines.push(fee(s.visit_fee), gst);
    return lines;
  };

  const errorText = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.kind === 'no_connection') return t('error.offline', 'No connection. Nothing was sent.');
      if (error.kind === 'unauthenticated') return t('error.sign_in', 'Please sign in again.');
      if (error.kind === 'rate_limited' && error.retryAfterMinutes != null) {
        return t('error.rate', 'Too many tries. Try again in {minutes} minutes.', {
          minutes: error.retryAfterMinutes,
        });
      }
    }
    return t('error.server', 'Something went wrong on our side. Please try again.');
  };

  // ---- derived ----
  const days = load.kind === 'ready' ? load.days : [];
  const day = days.find((d) => d.date === date);
  const noneFree = load.kind === 'ready' && !days.some(hasFree);
  const priced = load.kind === 'ready' && priceIsComplete(load.service);
  const nextFree =
    day && !hasFree(day)
      ? days.find((d) => d.date > day.date && hasFree(d)) ?? days.find(hasFree)
      : undefined;
  const canContinue =
    priced && !!chosen && !!findSlot(days, chosen)?.slot.free;

  const onContinue = async () => {
    if (!canContinue || !chosen || leavingRef.current) return;
    leavingRef.current = true;
    try {
      await setSlotStart(chosen); // no call: the slot is not held until the booking is made
      router.push('/photos_and_note');
    } catch (error) {
      leavingRef.current = false;
      setLoad({ kind: 'failed', error });
    }
  };

  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ padding: 14, borderWidth: 1, borderRadius: 12, opacity: disabled ? 0.4 : 1 }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
  const toHome = () =>
    button(t('slot.to_home', 'Back to Services home'), () => router.dismissTo('/services_home'));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text accessibilityRole="header">{t('slot.title', 'Choose a day and slot')}</Text>

      {slotGone && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('slot.taken', 'That slot was just taken. Please pick another.')}
        </Text>
      )}

      {load.kind === 'loading' && <ActivityIndicator accessibilityLabel={t('loading', 'Loading')} />}

      {load.kind === 'failed' && (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="alert">{errorText(load.error)}</Text>
          {button(t('retry', 'Try again'), reload)}
          {button(t('slot.change_home', 'Change the home'), () => router.back())}
        </View>
      )}

      {load.kind === 'paused' && (
        <View style={{ gap: 8 }}>
          <Text>{t('slot.paused', 'This service cannot be booked right now.')}</Text>
          {toHome()}
        </View>
      )}

      {load.kind === 'ready' && (
        <>
          <View>
            <Text>{load.service.name}</Text>
            {priced ? (
              priceLines(load.service).map((line) => <Text key={line}>{line}</Text>)
            ) : (
              // TODO(decision): the server sent no complete price. Nothing is shown or allowed.
              <Text accessibilityRole="alert">{errorText(null)}</Text>
            )}
          </View>

          {priced && noneFree && (
            <View style={{ gap: 8 }}>
              <Text>{t('slot.none', 'No slot is free in the next 7 days.')}</Text>
              {toHome()}
            </View>
          )}

          {priced && !noneFree && (
            <>
              <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                {days.map((d) => (
                  <Pressable
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={dayText(d.date, 'long')}
                    accessibilityState={{ selected: d.date === date }}
                    onPress={() => {
                      if (d.date === date) return;
                      chooseDate(d.date);
                      choose(null); // a slot on a day out of sight is not carried along
                    }}
                    style={{ padding: 12, borderWidth: d.date === date ? 2 : 1, borderRadius: 12 }}
                  >
                    <Text>{dayText(d.date, 'short')}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {day && !hasFree(day) && (
                <View style={{ gap: 8 }}>
                  <Text>{t('slot.day_full', 'This day is full.')}</Text>
                  {nextFree &&
                    button(
                      t('slot.next_free', 'See {day}', { day: dayText(nextFree.date, 'short') }),
                      () => {
                        chooseDate(nextFree.date);
                        choose(null);
                      },
                    )}
                </View>
              )}

              {day?.slots.map((s) => {
                const selected = !!chosen && sameInstant(s.start, chosen);
                const state = s.free ? t('slot.free', 'Free') : t('slot.not_free', 'Not free');
                return (
                  <Pressable
                    key={s.start}
                    accessibilityRole="button"
                    accessibilityLabel={`${slotText(s)}, ${state}`}
                    accessibilityState={{ disabled: !s.free, selected }}
                    disabled={!s.free}
                    onPress={() => {
                      choose(s.start);
                      setSlotGone(false);
                    }}
                    style={{
                      padding: 14,
                      borderWidth: selected ? 2 : 1,
                      borderRadius: 12,
                      opacity: s.free ? 1 : 0.4,
                    }}
                  >
                    <Text>
                      {slotText(s)} - {state}
                    </Text>
                  </Pressable>
                );
              })}
            </>
          )}
        </>
      )}

      {button(t('slot.continue', 'Continue with this slot'), onContinue, !canContinue)}
      {button(t('slot.check', 'Check latest slots'), reload)}
    </ScrollView>
  );
}
