// SCR-007 Choose a day and slot. Route: /choose_a_day_and_slot (no parameters).
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, AppState, Pressable, ScrollView, Text, View } from 'react-native';

// Foundation (names chosen here).
// api.get rejects with ApiError { code }; session renewal and the request timeout are handled inside it.
import { api, ApiError } from '@/foundation/api';
// Booking draft shared by the booking screens; persisted by the foundation.
import { useBookingDraft } from '@/foundation/bookingDraft';
import { formatDay, formatMoney, formatTime, useT } from '@/foundation/i18n';

type Service = {
  id: string;
  name: string;
  price_kind: 'Fixed price' | 'Visit fee first' | 'Measuring visit';
  fixed_price?: number | null;
  visit_fee?: number | null;
  status: 'offered' | 'paused';
};

// ASSUMED shape: the pack does not state the items of this answer (see notes.json).
type SlotItem = { starts_at: string; ends_at: string; status: 'free' | 'offered' | 'booked' | 'off' };
type SlotsAnswer = { slots: SlotItem[] };

type Slot = { start: number; end: number; startsAt: string; endsAt: string; free: boolean };
type Notice = 'taken' | 'passed' | null;

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const IST_OFFSET = 5.5 * HOUR; // the service is in Pune

const istDate = (ms: number) => new Date(ms + IST_OFFSET);
const dayKey = (ms: number) => istDate(ms).toISOString().slice(0, 10);
const dayNoon = (key: string) => `${key}T12:00:00+05:30`;
const nextSevenDays = (now: number) => Array.from({ length: 7 }, (_, i) => dayKey(now + i * DAY));

function minutesOfDay(ms: number) {
  const d = istDate(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Keeps only two hour slots inside 8 am to 8 pm; one entry per time, free if any item for that time is free. */
function toSlots(items: SlotItem[]): Slot[] {
  const byStart = new Map<number, Slot>();
  for (const item of items) {
    const start = Date.parse(item.starts_at);
    const end = Date.parse(item.ends_at);
    if (Number.isNaN(start) || Number.isNaN(end) || end - start !== 2 * HOUR) continue;
    if (minutesOfDay(start) < 8 * 60 || minutesOfDay(start) + 120 > 20 * 60) continue;
    const free = item.status === 'free';
    const seen = byStart.get(start);
    if (seen) seen.free = seen.free || free;
    else byStart.set(start, { start, end, startsAt: item.starts_at, endsAt: item.ends_at, free });
  }
  return [...byStart.values()].sort((a, b) => a.start - b.start);
}

function isBookable(slot: Slot | undefined, now: number): slot is Slot {
  return !!slot && slot.free && slot.start > now && nextSevenDays(now).includes(dayKey(slot.start));
}

const errorCode = (e: unknown): string => (e instanceof ApiError ? e.code : 'unexpected');

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/services_home');
}

export default function ChooseDayAndSlot() {
  const draft = useBookingDraft();

  // The draft is read from the device; wait for it before judging it.
  if (!draft.ready) return <ActivityIndicator />;
  // Without a chosen service and home there is nothing to book here.
  if (!draft.serviceId || !draft.addressId) return <Redirect href="/services_home" />;

  return <SlotPicker key={draft.serviceId} serviceId={draft.serviceId} />;
}

function SlotPicker({ serviceId }: { serviceId: string }) {
  const t = useT();
  const draft = useBookingDraft();

  const [service, setService] = useState<Service | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const initialStart = draft.slotStart ? Date.parse(draft.slotStart) : null;
  const [selected, setSelected] = useState<number | null>(initialStart);
  const [day, setDay] = useState<string | null>(initialStart ? dayKey(initialStart) : null);

  const serviceRequest = useRef(0);
  const slotsRequest = useRef(0);

  const loadService = useCallback(async () => {
    const request = ++serviceRequest.current;
    setServiceError(null);
    try {
      const answer = await api.get<Service>(`/services/${encodeURIComponent(serviceId)}`);
      if (request === serviceRequest.current) setService(answer);
    } catch (e) {
      if (request !== serviceRequest.current) return;
      if (errorCode(e) === 'not_found') leave();
      else setServiceError(errorCode(e));
    }
  }, [serviceId]);

  const loadSlots = useCallback(async () => {
    const request = ++slotsRequest.current;
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      // The optional `date` is not sent, so one answer covers all seven days.
      const answer = await api.get<SlotsAnswer>(`/services/${encodeURIComponent(serviceId)}/slots`);
      if (request !== slotsRequest.current) return;
      setSlots(toSlots(answer.slots));
    } catch (e) {
      if (request !== slotsRequest.current) return;
      // Contract: not_found -> go back; validation_failed -> stay; unavailable -> retry.
      if (errorCode(e) === 'not_found') leave();
      else setSlotsError(errorCode(e));
    } finally {
      if (request === slotsRequest.current) setLoadingSlots(false);
    }
  }, [serviceId]);

  // Load when the screen is shown, and again when the app returns while it is shown.
  useFocusEffect(
    useCallback(() => {
      loadService();
      loadSlots();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          loadService();
          loadSlots();
        }
      });
      return () => {
        subscription.remove();
        serviceRequest.current++;
        slotsRequest.current++;
        setLoadingSlots(false);
      };
    }, [loadService, loadSlots]),
  );

  function dropSelection(reason: Exclude<Notice, null>) {
    setSelected(null);
    draft.clearSlot();
    setNotice(reason);
    AccessibilityInfo.announceForAccessibility(t(`slot.${reason}`));
  }

  // After every new answer: is the chosen slot still bookable?
  useEffect(() => {
    if (!slots) return;
    const now = Date.now();
    if (selected !== null && !isBookable(slots.find((s) => s.start === selected), now)) {
      dropSelection(selected <= now ? 'passed' : 'taken');
    }
    if (day !== null && !nextSevenDays(now).includes(day)) setDay(null);
  }, [slots]);

  const now = Date.now();
  const days = nextSevenDays(now);
  const slotsOfDay = (slots ?? []).filter((s) => dayKey(s.start) === day);
  const dayIsFull = (key: string) => !(slots ?? []).some((s) => dayKey(s.start) === key && isBookable(s, now));

  const paused = service !== null && service.status !== 'offered';
  const chosen = slots?.find((s) => s.start === selected);
  const canContinue = !!service && !paused && day !== null && isBookable(chosen, now) && dayKey(chosen.start) === day;

  function pickDay(key: string) {
    if (key === day) return;
    setDay(key);
    setSelected(null);
    draft.clearSlot();
    setNotice(null);
    AccessibilityInfo.announceForAccessibility(
      dayIsFull(key)
        ? t('slot.dayFullAnnounce', { day: formatDay(dayNoon(key)) })
        : t('slot.dayChosen', { day: formatDay(dayNoon(key)) }),
    );
  }

  function pickSlot(slot: Slot) {
    setSelected(slot.start);
    setNotice(null);
    AccessibilityInfo.announceForAccessibility(
      t('slot.chosen', {
        day: formatDay(slot.startsAt),
        start: formatTime(slot.startsAt),
        end: formatTime(slot.endsAt),
      }),
    );
  }

  function onContinue() {
    if (!service || paused || !chosen) return;
    // The clock may have moved past the start since the last render.
    if (!isBookable(chosen, Date.now())) {
      dropSelection(chosen.start <= Date.now() ? 'passed' : 'taken');
      return;
    }
    // SCR-008 and SCR-009 read the slot from the draft. No slot is held on the server.
    draft.setSlot(chosen.startsAt, chosen.endsAt);
    router.push('/photos_and_note');
  }

  const price =
    service?.price_kind === 'Fixed price' ? service.fixed_price
    : service?.price_kind === 'Visit fee first' ? service.visit_fee
    : null; // Measuring visit: no amount is shown

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      {service ? (
        <View>
          <Text accessibilityRole="header">{service.name}</Text>
          <Text>{t(`service.priceKind.${service.price_kind}`)}</Text>
          {price != null && <Text>{formatMoney(price)}</Text>}
        </View>
      ) : serviceError ? (
        <View accessibilityLiveRegion="polite">
          <Text>{t(`error.${serviceError}`)}</Text>
          <Pressable accessibilityRole="button" onPress={loadService} style={{ minHeight: 44 }}>
            <Text>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      )}

      {paused && (
        <View accessibilityLiveRegion="polite">
          <Text>{t('service.paused')}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.replace('/services_home')} style={{ minHeight: 44 }}>
            <Text>{t('service.chooseAnother')}</Text>
          </Pressable>
        </View>
      )}

      {notice && <Text accessibilityLiveRegion="assertive">{t(`slot.${notice}`)}</Text>}

      {slotsError && (
        <View accessibilityLiveRegion="polite">
          <Text>{t(`error.${slotsError}`)}</Text>
          {slots && <Text>{t('common.mayBeOutOfDate')}</Text>}
          {slotsError !== 'validation_failed' && (
            <Pressable accessibilityRole="button" onPress={loadSlots} style={{ minHeight: 44 }}>
              <Text>{t('common.retry')}</Text>
            </Pressable>
          )}
        </View>
      )}

      {loadingSlots && <ActivityIndicator accessibilityLabel={t('common.loading')} />}

      {slots && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {days.map((key) => {
              const label = formatDay(dayNoon(key)); // weekday and date
              const full = dayIsFull(key);
              return (
                // A full day can still be opened, so that the customer is told it is full.
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: key === day }}
                  accessibilityLabel={full ? t('slot.dayFullLabel', { day: label }) : label}
                  onPress={() => pickDay(key)}
                  style={{ minHeight: 44, padding: 8, borderWidth: key === day ? 2 : 1 }}
                >
                  <Text>{label}</Text>
                  {full && <Text>{t('slot.full')}</Text>}
                </Pressable>
              );
            })}
          </View>

          {day === null ? (
            <Text>{t('slot.pickDay')}</Text>
          ) : (
            <>
              {dayIsFull(day) && <Text accessibilityLiveRegion="polite">{t('slot.dayFull')}</Text>}
              {slotsOfDay.map((slot) => {
                const bookable = isBookable(slot, now);
                const range = { start: formatTime(slot.startsAt), end: formatTime(slot.endsAt) };
                return (
                  <Pressable
                    key={slot.start}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: slot.start === selected, disabled: !bookable }}
                    accessibilityLabel={t(bookable ? 'slot.canBook' : 'slot.cannotBook', range)}
                    disabled={!bookable}
                    onPress={() => pickSlot(slot)}
                    style={{ minHeight: 44, padding: 8, borderWidth: slot.start === selected ? 2 : 1, opacity: bookable ? 1 : 0.4 }}
                  >
                    <Text>{t('slot.range', range)}</Text>
                    {!bookable && <Text>{t('slot.notAvailable')}</Text>}
                  </Pressable>
                );
              })}
            </>
          )}
        </>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canContinue }}
        disabled={!canContinue}
        onPress={onContinue}
        style={{ minHeight: 44, opacity: canContinue ? 1 : 0.4 }}
      >
        <Text>{t('slot.continue')}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: loadingSlots, busy: loadingSlots }}
        disabled={loadingSlots}
        onPress={loadSlots}
        style={{ minHeight: 44 }}
      >
        <Text>{t('slot.checkLatest')}</Text>
      </Pressable>
    </ScrollView>
  );
}
