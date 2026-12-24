// SCR-009 Check and book. Route: /check_and_book (no params; input comes from the shared booking draft).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { api, ApiError, cache, useOnline, newId } from '@/foundation/api';
import { useSession } from '@/foundation/session';
import { useBookingDraft } from '@/foundation/bookingDraft';
import { useT } from '@/foundation/i18n';
import { useTheme } from '@/foundation/theme';
import { track } from '@/foundation/analytics';

/*
 * Booking draft contract expected from the foundation (shared with SCR-004..008):
 *   draft: { serviceId?, homeId?, slotStart?, slotEnd?  (RFC 3339 UTC),
 *            note?, photos?: { uri: string; uploadId?: string }[],
 *            submit?: { key: string; fingerprint: string } }
 *   update(patch), clear()
 */

type Money = { amount: number; currency: string }; // minor units
type Service = {
  id: string;
  name: string;
  service_group: string;
  price_kind: 'Fixed price' | 'Visit fee first' | 'Measuring visit';
  fixed_price?: Money;
  visit_fee?: Money;
  usual_price_from?: Money;
  usual_price_to?: Money;
  usual_minutes?: number;
  status: 'offered' | 'paused';
};
type Home = { id: string; label: string; flat_number: string; building: string; landmark?: string; area: string };
type Loaded = { service: Service; home: Home; stale: boolean };
type Photo = { uri: string; uploadId?: string };
type Phase = 'idle' | 'validating' | 'submitting' | 'success';
type Problem = { input: 'service' | 'slot' | 'photos' | 'note' | 'home' | 'form'; message: string };

// Strings with no copy key in the screen file. English only.
const TEXT = {
  gst: 'Includes GST.',
  visitFee: 'Visit fee',
  usualRange: 'Usual price range',
  takenOff: 'The visit fee is taken off the final bill.',
  payLater: 'You pay after the work, by UPI, card or cash.',
  minutes: (n: number) => `Usually takes about ${n} minutes.`,
  noNote: 'No note added.',
  noPhotos: 'No photos added.',
  noPrice: 'We cannot show a price for this service yet, so it cannot be booked here.',
  paused: 'This service cannot be booked at present.',
  slotPast: 'Time slot: this slot can no longer be booked. Choose another slot.',
  slotRule: 'Time slot: choose a two hour slot between 8 am and 8 pm, within the next 7 days.',
  slotGone: 'This slot may no longer be free. Your service, home, note and photos are kept. Choose another slot.',
  tooManyPhotos: 'Photos: you can add up to 5 photos.',
  changed: 'These details changed. Check them and confirm again if you are happy:',
  unknown: 'We could not confirm that the booking was made. Try again; it will not be booked twice.',
  photoFailed: 'A photo could not be sent, so the booking was not made. Try again.',
  busy: 'Too many requests. Wait a moment and try again.',
  offlineConfirm: 'Confirming needs a network connection.',
  stale: 'This may be out of date.',
  incomplete: 'Choose a service, a home and a time slot before booking.',
  gone: 'The chosen service or home is no longer available.',
  chooseSlot: 'Choose another slot',
  toServices: 'Go to services',
  retry: 'Try again',
};

const SERVICES_HOME = '/services_home';
const SLOT_PICKER = '/choose_day_and_slot';
const PHOTOS_AND_NOTE = '/photos_and_note';

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function money(m: Money): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: m.currency,
    minimumFractionDigits: m.amount % 100 === 0 ? 0 : 2,
  }).format(m.amount / 100);
}

function slotText(start: string, end: string): string {
  const zone = { timeZone: 'Asia/Kolkata' } as const;
  const day = new Intl.DateTimeFormat('en-IN', { ...zone, weekday: 'short', day: 'numeric', month: 'short' });
  const time = new Intl.DateTimeFormat('en-IN', { ...zone, hour: 'numeric', minute: '2-digit' });
  return `${day.format(new Date(start))}, ${time.format(new Date(start))} to ${time.format(new Date(end))}`;
}

function slotProblem(start: string, end: string): string | null {
  const s = Date.parse(start);
  const e = Date.parse(end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return TEXT.slotRule;
  if (s <= Date.now()) return TEXT.slotPast;
  const dayOf = (t: number) => Math.floor((t + IST_OFFSET_MS) / DAY_MS);
  const startMinute = ((s + IST_OFFSET_MS) % DAY_MS) / 60000;
  if (e - s !== 2 * 60 * 60 * 1000 || startMinute < 8 * 60 || startMinute + 120 > 20 * 60) return TEXT.slotRule;
  if (dayOf(s) - dayOf(Date.now()) > 7) return TEXT.slotRule;
  return null;
}

// Money rule: an amount that is not settled is not shown, and the service is not booked.
// TODO raise_decision: price shown for "Measuring visit". The screen file lists it as unconfirmed,
// while RUL-S6036 says any non fixed price service shows the visit fee and a usual range.
function priceReady(s: Service): boolean {
  if (s.price_kind === 'Fixed price') return !!s.fixed_price;
  if (s.price_kind === 'Visit fee first') return !!(s.visit_fee && s.usual_price_from && s.usual_price_to);
  return false;
}

function priceLines(s: Service): string[] {
  if (!priceReady(s)) return [TEXT.noPrice];
  if (s.price_kind === 'Fixed price') return [`Fixed price: ${money(s.fixed_price!)}`, TEXT.gst];
  return [
    `${TEXT.visitFee}: ${money(s.visit_fee!)}`,
    `${TEXT.usualRange}: ${money(s.usual_price_from!)} to ${money(s.usual_price_to!)}`,
    TEXT.gst,
    TEXT.takenOff,
  ];
}

const homeText = (h: Home) =>
  [h.label, h.flat_number, h.building, h.landmark, h.area].filter(Boolean).join(', ');

function differences(before: Loaded, after: { service: Service; home: Home }): string[] {
  const out: string[] = [];
  if (before.service.name !== after.service.name) out.push(`Service: ${after.service.name}`);
  const a = priceLines(before.service).join(' ');
  const b = priceLines(after.service).join(' ');
  if (a !== b) out.push(`Price was: ${a} Now: ${b}`);
  if (homeText(before.home) !== homeText(after.home)) out.push(`Home: ${homeText(after.home)}`);
  return out;
}

async function fetchDetails(serviceId: string, homeId: string) {
  const [service, home] = await Promise.all([
    api.get<Service>(`/services/${serviceId}`),
    api.get<Home>(`/addresses/${homeId}`),
  ]);
  await Promise.all([cache.write(`service:${serviceId}`, service), cache.write(`address:${homeId}`, home)]);
  return { service, home };
}

export default function CheckAndBook() {
  const t = useT();
  const theme = useTheme();
  const online = useOnline();
  const { role } = useSession();
  const { draft, update, clear } = useBookingDraft();
  const { serviceId, homeId, slotStart, slotEnd } = draft;
  const note: string = (draft.note ?? '').trim();
  const photos: Photo[] = draft.photos ?? [];

  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<'offline' | 'error' | 'forbidden' | 'gone' | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [problems, setProblems] = useState<Problem[]>([]);
  const [changes, setChanges] = useState<string[]>([]);
  const [forbidden, setForbidden] = useState(false);
  const inFlight = useRef(false);
  const loadSeq = useRef(0);
  const viewed = useRef(false);

  const load = useCallback(async () => {
    if (!serviceId || !homeId || role !== 'ROL-001') return;
    const seq = ++loadSeq.current;
    setLoadError(null);
    try {
      const fresh = await fetchDetails(serviceId, homeId);
      if (seq === loadSeq.current) setData({ ...fresh, stale: false });
    } catch (e) {
      const err = e as ApiError;
      if (seq !== loadSeq.current) return;
      if (err.status === 403) return setLoadError('forbidden');
      if (err.status === 404) {
        setData(null);
        return setLoadError('gone');
      }
      const [service, home] = await Promise.all([
        cache.read<Service>(`service:${serviceId}`),
        cache.read<Home>(`address:${homeId}`),
      ]);
      if (seq !== loadSeq.current) return;
      if (service && home) setData({ service, home, stale: true });
      else {
        setData(null);
        setLoadError(err.kind === 'network' ? 'offline' : 'error');
      }
    }
  }, [serviceId, homeId, role]);

  // Loads on every visit and again when the network returns.
  useFocusEffect(
    useCallback(() => {
      setProblems([]);
      load();
    }, [load, online]),
  );

  useEffect(() => {
    if (data && !viewed.current) {
      viewed.current = true;
      track('booking_review_viewed');
    }
  }, [data]);

  function fail(list: Problem[]) {
    setProblems(list);
    setPhase('idle');
    track('booking_confirm_failed');
    AccessibilityInfo.announceForAccessibility(list.map((p) => p.message).join(' '));
  }

  async function confirm() {
    if (inFlight.current || !data || !online) return;
    if (!serviceId || !homeId || !slotStart || !slotEnd) return;
    inFlight.current = true;
    try {
      setProblems([]);
      setChanges([]);
      setPhase('validating');

      const local: Problem[] = [];
      const slot = slotProblem(slotStart, slotEnd);
      if (slot) local.push({ input: 'slot', message: slot });
      if (photos.length > 5) local.push({ input: 'photos', message: TEXT.tooManyPhotos });
      // TODO raise_decision: maximum length of the "short note" is not stated; not checked here.
      if (local.length) return fail(local);

      // Fresh read: the service may have been paused, or the price or home changed.
      let fresh: { service: Service; home: Home };
      try {
        fresh = await fetchDetails(serviceId, homeId);
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 403) return setForbidden(true);
        if (err.status === 404) return fail([{ input: 'form', message: TEXT.gone }]);
        return fail([{ input: 'form', message: t('lib.common.error') }]);
      }
      const diff = differences(data, fresh);
      setData({ ...fresh, stale: false });
      if (fresh.service.status !== 'offered') return fail([{ input: 'service', message: TEXT.paused }]);
      if (!priceReady(fresh.service)) return fail([{ input: 'service', message: TEXT.noPrice }]);
      if (diff.length) {
        setChanges(diff);
        setPhase('idle');
        return;
      }

      setPhase('submitting');
      const sent: Photo[] = photos.map((p) => ({ ...p }));
      try {
        for (const p of sent) {
          if (!p.uploadId) p.uploadId = (await api.upload(p.uri)).id;
        }
      } catch {
        update({ photos: sent });
        return fail([{ input: 'photos', message: TEXT.photoFailed }]);
      }

      // Money, status, number, start code, professional and customer are left to the server.
      const body = {
        service: serviceId,
        home: homeId,
        slot_start: slotStart,
        slot_end: slotEnd,
        ...(note ? { problem_note: note } : {}),
        ...(sent.length ? { problem_photos: sent.map((p) => p.uploadId!) } : {}),
      };
      // Same content keeps the same key, so a repeat cannot create a second booking.
      const fingerprint = JSON.stringify(body);
      const key: string = draft.submit?.fingerprint === fingerprint ? draft.submit.key : newId();
      update({ photos: sent, submit: { key, fingerprint } });

      try {
        const booking = await api.post<{ id: string }>('/bookings', body, { idempotencyKey: key });
        setPhase('success');
        track('booking_confirmed');
        AccessibilityInfo.announceForAccessibility(t('lib.common.success'));
        clear();
        if (router.canDismiss()) router.dismissAll();
        router.push({ pathname: '/booking_details/[booking_id]', params: { booking_id: booking.id } });
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 403) {
          track('booking_confirm_failed');
          setPhase('idle');
          return setForbidden(true);
        }
        if (err.status === 409 || err.status === 422) {
          // Definite refusal: the next attempt is a new request.
          update({ photos: sent, submit: undefined });
          let now: { service: Service; home: Home } | null = null;
          try {
            now = await fetchDetails(serviceId, homeId);
          } catch {
            now = null;
          }
          if (now) {
            setData({ ...now, stale: false });
            if (now.service.status !== 'offered') return fail([{ input: 'service', message: TEXT.paused }]);
            setChanges(differences({ ...fresh, stale: false }, now));
          }
          if (err.status === 409) return fail([{ input: 'slot', message: TEXT.slotGone }]);
          const names: Record<string, Problem['input']> = {
            service: 'service',
            home: 'home',
            slot_start: 'slot',
            slot_end: 'slot',
            problem_note: 'note',
            problem_photos: 'photos',
          };
          return fail([
            {
              input: names[err.field ?? ''] ?? 'form',
              message: err.message || t('lib.form.domain.validation_failed'),
            },
          ]);
        }
        if (err.status === 429) return fail([{ input: 'form', message: TEXT.busy }]);
        // No answer or a server failure: the key is kept for the retry.
        return fail([{ input: 'form', message: TEXT.unknown }]);
      }
    } finally {
      inFlight.current = false;
    }
  }

  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ padding: 12, opacity: disabled ? 0.5 : 1 }}
    >
      <Text style={{ color: theme.colors.primary }}>{label}</Text>
    </Pressable>
  );

  const say = (text: string) => <Text style={{ color: theme.colors.text }}>{text}</Text>;

  const problemsFor = (input: Problem['input']) =>
    problems
      .filter((p) => p.input === input)
      .map((p) => (
        <Text key={p.message} accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
          {p.message}
        </Text>
      ));

  const page = (children: React.ReactNode) => (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
      <Text accessibilityRole="header" style={{ color: theme.colors.text }}>
        {t('scr_009.title')}
      </Text>
      {children}
    </ScrollView>
  );

  if (phase === 'success') return page(say(t('lib.common.success')));

  if (role !== 'ROL-001' || forbidden || loadError === 'forbidden') {
    return page(
      <>
        {say(t('lib.common.forbidden'))}
        {button(TEXT.toServices, () => router.replace(SERVICES_HOME))}
      </>,
    );
  }

  if (!serviceId || !homeId || !slotStart || !slotEnd) {
    return page(
      <>
        {say(TEXT.incomplete)}
        {button(TEXT.toServices, () => router.replace(SERVICES_HOME))}
      </>,
    );
  }

  if (loadError === 'gone') {
    return page(
      <>
        {say(TEXT.gone)}
        {button(TEXT.toServices, () => router.replace(SERVICES_HOME))}
      </>,
    );
  }

  // Data of an earlier choice is never shown for a new one.
  if (!data || data.service.id !== serviceId || data.home.id !== homeId) {
    if (loadError) {
      return page(
        <>
          {say(loadError === 'offline' ? t('lib.common.offline') : t('lib.common.error'))}
          {loadError === 'offline' && say(TEXT.offlineConfirm)}
          {button(TEXT.retry, load)}
        </>,
      );
    }
    return page(
      <>
        <ActivityIndicator accessibilityLabel={t('lib.common.loading')} />
        {say(t('lib.common.loading'))}
      </>,
    );
  }

  const { service, home, stale } = data;
  const busy = phase !== 'idle';
  const bookable = service.status === 'offered' && priceReady(service);
  const slotNow = slotProblem(slotStart, slotEnd);
  const offerSlots = !!slotNow || problems.some((p) => p.input === 'slot');

  return page(
    <>
      {!online && say(t('lib.common.offline'))}
      {stale && say(TEXT.stale)}
      {stale && online && button(TEXT.retry, load)}

      {changes.length > 0 && (
        <View accessibilityLiveRegion="polite">
          {say(t('lib.form.domain.conflict'))}
          {say(TEXT.changed)}
          {changes.map((c) => (
            <Text key={c}>{c}</Text>
          ))}
        </View>
      )}

      <Text accessibilityRole="header">{t('scr_009.service_and_price_label')}</Text>
      {say(service.name)}
      {say(service.service_group)}
      <View accessible accessibilityLabel={priceLines(service).join(' ')}>
        {priceLines(service).map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </View>
      {service.usual_minutes != null && say(TEXT.minutes(service.usual_minutes))}
      {/* TODO raise_decision: whether a pending Rs 100 late discount is shown or applied here. */}
      {service.status !== 'offered' && !problems.some((p) => p.input === 'service') && say(TEXT.paused)}
      {problemsFor('service')}

      <Text accessibilityRole="header">{t('scr_009.home_and_slot_label')}</Text>
      {say(homeText(home))}
      {problemsFor('home')}
      {say(slotText(slotStart, slotEnd))}
      {slotNow && !problems.some((p) => p.input === 'slot') && say(slotNow)}
      {problemsFor('slot')}
      {offerSlots && button(TEXT.chooseSlot, () => router.navigate(SLOT_PICKER), busy)}

      <Text accessibilityRole="header">{t('scr_009.problem_details_label')}</Text>
      {say(note || TEXT.noNote)}
      {problemsFor('note')}
      {photos.length === 0 && say(TEXT.noPhotos)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {photos.map((p, i) => (
          <Image
            key={p.uri}
            source={{ uri: p.uri }}
            accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
            style={{ width: 72, height: 72 }}
          />
        ))}
      </View>
      {problemsFor('photos')}
      {button(t('scr_009.edit_photos_and_note'), () => router.navigate(PHOTOS_AND_NOTE), busy)}

      {say(TEXT.payLater)}
      {problemsFor('form')}
      {phase === 'validating' && say(t('lib.form.domain.validating'))}
      {phase === 'submitting' && say(t('lib.form.domain.submitting'))}
      {busy && <ActivityIndicator />}
      {!online && say(TEXT.offlineConfirm)}
      {button(t('scr_009.confirm_booking'), confirm, busy || !online || !bookable || !!slotNow)}
    </>,
  );
}
