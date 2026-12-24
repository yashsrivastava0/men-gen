// SCR-007 Choose a day and slot (APP-001, ROL-001). Route: /choose_a_day_and_slot
// The signed_in / role_has_access guard belongs to the foundation's navigation.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { api, ApiError } from '@/foundation/api';
import { useBookingDraft } from '@/foundation/bookingDraft';
import { offlineCache } from '@/foundation/offlineCache';
import { useOnline } from '@/foundation/network';
import { useI18n } from '@/foundation/i18n';
import { formatMoney, Money } from '@/foundation/money';
import { track } from '@/foundation/analytics';

type Service = {
  id: string;
  name: string;
  price_kind: 'Fixed price' | 'Visit fee first' | 'Measuring visit';
  fixed_price?: Money;
  visit_fee?: Money;
  status: 'offered' | 'paused';
};
type SlotsResponse = { days: string[]; slots: string[] };
type DayEntry = SlotsResponse & { fetchedAt: number; source: 'server' | 'saved' };
type Failure = 'forbidden' | 'not_found' | 'validation_failed' | 'other';
type Selection = { day: string; startsAt: string; endsAt: string };

const IST_MS = 5.5 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const SLOT_MS = 2 * HOUR_MS;
const GRID_HOURS = [8, 10, 12, 14, 16, 18];
const TIMEOUT_MS = 15000;
const STALE_MS = 5 * 60 * 1000;

const istDay = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 10);
const istMs = (day: string, hour: number) => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00+05:30`);
const toIstIso = (ms: number) => `${new Date(ms + IST_MS).toISOString().slice(0, 19)}+05:30`;
const weekFrom = (now: number) => Array.from({ length: 7 }, (_, i) => istDay(now + i * 24 * HOUR_MS));

/** A slot string is read as a date-time, or as "HH:mm" on the requested day. */
function slotStartMs(day: string, raw: string): number {
  return /^\d{2}:\d{2}/.test(raw) ? Date.parse(`${day}T${raw.slice(0, 5)}:00+05:30`) : Date.parse(raw);
}

function freeStarts(day: string, entry: DayEntry | undefined): number[] {
  if (!entry) return [];
  return entry.slots
    .map((raw) => slotStartMs(day, raw))
    .filter((ms) => !Number.isNaN(ms) && istDay(ms) === day && ms >= istMs(day, 8) && ms + SLOT_MS <= istMs(day, 20));
}

const normaliseDays = (days: string[]) => days.map((d) => (d.length > 10 ? istDay(Date.parse(d)) : d));

async function getWithTimeout<T>(path: string, query?: Record<string, string>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await api.get<T>(path, { query, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function failureOf(error: unknown): Failure {
  if (error instanceof ApiError) {
    if (error.code === 'forbidden') return 'forbidden';
    if (error.code === 'not_found') return 'not_found';
    if (error.code === 'validation_failed') return 'validation_failed';
  }
  // network, timeout, unavailable, rate limited and anything else: offer a retry
  return 'other';
}

function Button(props: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={{ padding: 12, opacity: props.disabled ? 0.4 : 1 }}
    >
      <Text>{props.label}</Text>
    </Pressable>
  );
}

export default function ChooseDayAndSlot() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const online = useOnline();
  const { draft, setDraft } = useBookingDraft();
  const params = useLocalSearchParams<{ serviceId?: string }>();
  const serviceId: string | undefined = params.serviceId ?? draft.serviceId;

  const [now, setNow] = useState(Date.now());
  const week = weekFrom(now);

  const kept: Selection | null =
    draft.slot && draft.serviceId === serviceId && week.includes(draft.slot.day) ? draft.slot : null;
  const [day, setDay] = useState<string>(kept?.day ?? week[0]);
  const [selection, setSelection] = useState<Selection | null>(kept);

  const [service, setService] = useState<Service | null>(null);
  const [serviceFailure, setServiceFailure] = useState<Failure | null>(null);
  const [entries, setEntries] = useState<Record<string, DayEntry>>({});
  const [openDays, setOpenDays] = useState<string[] | null>(null);
  const [slotsFailure, setSlotsFailure] = useState<Failure | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const notFoundShown = useRef(false);

  const leaveNotFound = useCallback(() => {
    if (notFoundShown.current) return;
    notFoundShown.current = true;
    Alert.alert(t('lib.common.error'), undefined, [{ text: 'OK', onPress: () => router.back() }], {
      cancelable: false,
    });
  }, [router, t]);

  const loadService = useCallback(async () => {
    if (!serviceId) return;
    const key = `service:${serviceId}`;
    const saved = await offlineCache.read<Service>(key);
    if (saved) setService((current) => current ?? saved);
    if (!online) return;
    setServiceFailure(null);
    try {
      const fresh = await getWithTimeout<Service>(`/services/${encodeURIComponent(serviceId)}`);
      setService(fresh);
      await offlineCache.write(key, fresh);
    } catch (error) {
      const failure = failureOf(error);
      setServiceFailure(failure);
      if (failure === 'not_found') leaveNotFound();
    }
  }, [serviceId, online, leaveNotFound]);

  const loadSlots = useCallback(
    async (forDay: string) => {
      if (!serviceId) return;
      const seq = ++requestSeq.current;
      const key = `slots:${serviceId}:${forDay}`;
      setSlotsFailure(null);
      setLoading(true);
      const saved = await offlineCache.read<DayEntry>(key);
      if (seq !== requestSeq.current) return;
      if (saved) {
        setEntries((all) => (all[forDay] ? all : { ...all, [forDay]: { ...saved, source: 'saved' } }));
        setOpenDays((current) => current ?? saved.days);
      }
      if (!online) {
        setEntries((all) => (all[forDay] ? { ...all, [forDay]: { ...all[forDay], source: 'saved' } } : all));
        setLoading(false);
        return;
      }
      try {
        const body = await getWithTimeout<SlotsResponse>(`/services/${encodeURIComponent(serviceId)}/slots`, {
          date: forDay,
        });
        if (seq !== requestSeq.current) return;
        const entry: DayEntry = {
          days: normaliseDays(body.days),
          slots: body.slots,
          fetchedAt: Date.now(),
          source: 'server',
        };
        setNow(Date.now());
        setEntries((all) => ({ ...all, [forDay]: entry }));
        setOpenDays(entry.days);
        await offlineCache.write(key, entry);
      } catch (error) {
        if (seq !== requestSeq.current) return;
        const failure = failureOf(error);
        setSlotsFailure(failure);
        setEntries((all) => (all[forDay] ? { ...all, [forDay]: { ...all[forDay], source: 'saved' } } : all));
        if (failure === 'not_found') leaveNotFound();
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    [serviceId, online, leaveNotFound],
  );

  // Loads on open, on return to the screen (e.g. SCR-009 found the slot taken) and on reconnect.
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      loadService();
    }, [loadService]),
  );
  useFocusEffect(
    useCallback(() => {
      loadSlots(day);
    }, [loadSlots, day]),
  );

  // Keeps past slots and staleness up to date.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // The day has rolled out of the window.
  useEffect(() => {
    if (!week.includes(day)) {
      setDay(week[0]);
      setSelection(null);
      setDraft({ slot: undefined });
    }
  }, [week[0], day]);

  const entry = entries[day];
  const free = freeStarts(day, entry).filter((ms) => ms > now);

  // A chosen slot that the latest answer no longer offers is dropped.
  useEffect(() => {
    if (!selection || selection.day !== day || !entry) return;
    const startMs = Date.parse(selection.startsAt);
    const passed = startMs <= now;
    const gone = entry.source === 'server' && !freeStarts(day, entry).includes(startMs);
    if (!passed && !gone) return;
    const message = passed
      ? 'That time has already started. Please pick another slot.'
      : 'That slot has just been taken. Please pick another free slot.';
    setSelection(null);
    setDraft({ slot: undefined });
    setNotice(message);
    AccessibilityInfo.announceForAccessibility(message);
  }, [entry, now, selection, day]);

  const dayLabel = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(
      istMs(d, 12),
    );
  const timeLabel = (ms: number) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(ms);
  const rangeLabel = (ms: number) => `${timeLabel(ms)} to ${timeLabel(ms + SLOT_MS)}`;

  const chooseDay = (next: string) => {
    if (next === day) return;
    setDay(next);
    setSelection(null);
    setNotice(null);
    setSlotsFailure(null);
    setDraft({ slot: undefined });
    track('booking_day_chosen', { service_id: serviceId, day: next });
    AccessibilityInfo.announceForAccessibility(dayLabel(next));
  };

  const chooseSlot = (startMs: number) => {
    setSelection({ day, startsAt: toIstIso(startMs), endsAt: toIstIso(startMs + SLOT_MS) });
    setNotice(null);
    track('booking_slot_chosen', { service_id: serviceId, day, starts_at: toIstIso(startMs) });
    AccessibilityInfo.announceForAccessibility(`Chosen: ${dayLabel(day)}, ${rangeLabel(startMs)}`);
  };

  const canContinue =
    !!serviceId &&
    service?.status === 'offered' &&
    !!selection &&
    selection.day === day &&
    week.includes(selection.day) &&
    free.includes(Date.parse(selection.startsAt));

  const openPhotosAndNote = () => {
    if (!canContinue || !selection) return;
    setDraft({ serviceId, slot: selection });
    router.push('/photos_and_note');
  };

  const refresh = () => {
    setNotice(null);
    notFoundShown.current = false;
    loadService();
    loadSlots(day);
  };

  if (!serviceId) {
    return (
      <View style={{ padding: 16 }}>
        <Text>Choose a service first.</Text>
        <Button label="Go back" onPress={() => router.back()} />
      </View>
    );
  }

  if (serviceFailure === 'forbidden' || slotsFailure === 'forbidden') {
    return (
      <View style={{ padding: 16 }}>
        <Text>{t('lib.common.forbidden')}</Text>
        <Button label="Go back" onPress={() => router.back()} />
      </View>
    );
  }

  const gridStarts = GRID_HOURS.map((hour) => istMs(day, hour));
  const slotRows = Array.from(new Set([...gridStarts, ...freeStarts(day, entry)])).sort((a, b) => a - b);
  const nothingInRange = !!entry && entry.days.length === 0 && free.length === 0;
  const dayFull = !!entry && !nothingInRange && free.length === 0;
  const nextFreeDay =
    week.find((d) => d > day && openDays?.includes(d)) ?? week.find((d) => d !== day && openDays?.includes(d));
  const stale = !!entry && (entry.source === 'saved' || now - entry.fetchedAt > STALE_MS);
  const price =
    service?.price_kind === 'Fixed price' ? service.fixed_price : service ? service.visit_fee : undefined;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text accessibilityRole="header">{t('scr_007.title')}</Text>

      {!online && (
        <View accessibilityLiveRegion="polite">
          <Text>{t('lib.common.offline')}</Text>
          <Text>Checking the latest slots needs a network connection.</Text>
        </View>
      )}

      {service ? (
        <View>
          <Text>{service.name}</Text>
          <Text>{service.price_kind}</Text>
          {price != null && (
            <Text>
              {service.price_kind === 'Fixed price' ? 'Price' : 'Visit fee'}: {formatMoney(price)} (including GST)
            </Text>
          )}
          {service.status !== 'offered' && <Text>This service is paused and cannot be booked now.</Text>}
        </View>
      ) : serviceFailure ? (
        <View>
          <Text>{t('lib.common.error')}</Text>
          <Button label={t('scr_007.refresh_slots')} onPress={refresh} disabled={!online} />
        </View>
      ) : (
        online && <ActivityIndicator accessibilityLabel={t('lib.common.loading')} />
      )}

      <Text accessibilityRole="header">{t('scr_007.day')}</Text>
      <View accessibilityRole="radiogroup">
        {week.map((d) => {
          const full = openDays !== null && !openDays.includes(d);
          return (
            <Pressable
              key={d}
              accessibilityRole="radio"
              accessibilityState={{ selected: d === day }}
              accessibilityLabel={`${dayLabel(d)}${full ? ', full' : ''}`}
              onPress={() => chooseDay(d)}
              style={{ padding: 12 }}
            >
              <Text>
                {d === day ? '> ' : ''}
                {dayLabel(d)}
                {full ? ' (full)' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text accessibilityRole="header">{t('scr_007.slot')}</Text>
      {notice && <Text accessibilityLiveRegion="assertive">{notice}</Text>}
      {stale && <Text>{t('lib.common.stale')}</Text>}
      {slotsFailure && slotsFailure !== 'not_found' && (
        <View accessibilityLiveRegion="polite">
          <Text>{t('lib.common.error')}</Text>
          {slotsFailure === 'other' && (
            <Button label={t('scr_007.refresh_slots')} onPress={refresh} disabled={!online} />
          )}
        </View>
      )}
      {loading && <ActivityIndicator accessibilityLabel={t('lib.common.loading')} />}
      {!entry && !loading && !online && <Text>No saved slots for this day.</Text>}

      {nothingInRange && (
        <View>
          <Text>{t('lib.calendar.empty')}</Text>
          <Text>No slot is free in the next 7 days. Please check again later.</Text>
        </View>
      )}
      {dayFull && (
        <View>
          <Text>{t('lib.calendar.domain.no_availability')}</Text>
          <Text>This day is full. Please pick another of the next 7 days.</Text>
          {nextFreeDay && (
            <Button label={`Next free day: ${dayLabel(nextFreeDay)}`} onPress={() => chooseDay(nextFreeDay)} />
          )}
        </View>
      )}

      {entry && !nothingInRange && (
        <View accessibilityRole="radiogroup">
          {slotRows.map((startMs) => {
            const bookable = free.includes(startMs);
            const chosen = selection?.day === day && Date.parse(selection.startsAt) === startMs;
            const status = bookable ? 'can be booked' : 'cannot be booked';
            return (
              <Pressable
                key={startMs}
                accessibilityRole="radio"
                accessibilityState={{ selected: chosen, disabled: !bookable }}
                accessibilityLabel={`${rangeLabel(startMs)}, ${status}`}
                disabled={!bookable}
                onPress={() => chooseSlot(startMs)}
                style={{ padding: 12, opacity: bookable ? 1 : 0.4 }}
              >
                <Text>
                  {chosen ? '> ' : ''}
                  {rangeLabel(startMs)}
                  {bookable ? '' : ' (not available)'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {canContinue && selection && (
        <Text>
          Chosen: {dayLabel(selection.day)}, {rangeLabel(Date.parse(selection.startsAt))}
        </Text>
      )}

      <Button label={t('scr_007.refresh_slots')} onPress={refresh} disabled={!online || loading} />
      <Button label={t('scr_007.open_photos_and_note')} onPress={openPhotosAndNote} disabled={!canContinue} />
    </ScrollView>
  );
}
