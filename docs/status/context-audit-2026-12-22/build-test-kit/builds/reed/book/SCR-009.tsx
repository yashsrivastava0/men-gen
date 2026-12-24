// SCR-009 Check and book. Route: /check_and_book (no parameters).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Button, Image, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

// Foundation (names chosen here).
import { api, ApiError, newIdempotencyKey } from '@/foundation/api';
import { useSession } from '@/foundation/session';
import { useBookingDraft, type BookingDraft } from '@/foundation/bookingDraft';
import { useCopy, formatMoney, formatDateTime, formatTime } from '@/foundation/i18n';

/*
 * Contract expected from the foundation and from SCR-004/005/007/008:
 *   draft.serviceId?: string
 *   draft.home?: { id, label, flat_number, building?, area?, landmark? }   (the whole record)
 *   draft.slotStart?, draft.slotEnd?: ISO-8601 strings with offset
 *   draft.problemNote?: string
 *   draft.photos: { uri: string; fileId?: string }[]
 *   setPhotoFileId(uri, fileId), clear()
 *   api.get<T>(path): Promise<T>
 *   api.post<T>(path, body, { idempotencyKey }): Promise<T>
 *   api.upload(uri, { idempotencyKey }): Promise<{ file_id: string }>
 *   ApiError.kind: 'network' | 'forbidden' | 'validation_failed' | 'conflict' | ...
 *   A timeout is reported as 'network'. An expired session is handled by the foundation.
 */

type Service = {
  id: string;
  name: string;
  service_group: string;
  price_kind: 'Fixed price' | 'Visit fee first' | 'Measuring visit';
  fixed_price?: number | null;
  visit_fee?: number | null;
  usual_price_from?: number | null;
  usual_price_to?: number | null;
  usual_minutes?: number | null;
  status: 'offered' | 'paused';
};

type Failure =
  | 'network'
  | 'forbidden'
  | 'validation'
  | 'slot_gone'
  | 'photo_rejected'
  | 'price_changed'
  | 'unexpected';

const MAX_PHOTOS = 5;
const SLOT_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const IST_MS = 330 * 60 * 1000;

// Kept outside the component so that leaving and returning with the same
// request reuses the same key, and a lost answer can never book twice.
let pendingCreate: { fingerprint: string; key: string } | null = null;
const uploadKeys = new Map<string, string>();

function slotIsBookable(startIso: string, endIso: string): boolean {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  const now = Date.now();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  if (start <= now || end - start !== SLOT_MS) return false;
  const local = new Date(start + IST_MS);
  const startMinute = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (startMinute < 8 * 60 || startMinute + 120 > 20 * 60) return false;
  const daysAhead = Math.floor((start + IST_MS) / DAY_MS) - Math.floor((now + IST_MS) / DAY_MS);
  return daysAhead >= 0 && daysAhead <= 7;
}

// TODO(raise_decision): the price of a "Measuring visit" service is an open question.
// Until it is answered no amount is shown and such a service cannot be confirmed here.
function priceIsKnown(s: Service): boolean {
  if (s.price_kind === 'Fixed price') return s.fixed_price != null;
  if (s.price_kind === 'Visit fee first') {
    return s.visit_fee != null && s.usual_price_from != null && s.usual_price_to != null;
  }
  return false;
}

function priceFingerprint(s: Service): string {
  return JSON.stringify([s.price_kind, s.fixed_price, s.visit_fee, s.usual_price_from, s.usual_price_to]);
}

const errorKind = (e: unknown): string => (e instanceof ApiError ? e.kind : 'unexpected');

export default function CheckAndBook() {
  const router = useRouter();
  const t = useCopy();
  const { userId } = useSession();
  const { draft, setPhotoFileId, clear } = useBookingDraft();

  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [booked, setBooked] = useState(false);
  const busy = useRef(false);
  const loadSeq = useRef(0);

  const serviceId = draft.serviceId;

  const load = useCallback(async () => {
    if (!serviceId) return;
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(null);
    try {
      const fresh = await api.get<Service>(`/services/${encodeURIComponent(serviceId)}`);
      if (seq === loadSeq.current) setService(fresh);
    } catch (e) {
      if (seq === loadSeq.current) setLoadError(errorKind(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [serviceId]);

  // Load on every visit, so a pause or a price change made meanwhile is seen.
  useFocusEffect(
    useCallback(() => {
      if (!busy.current) setFailure(null);
      load();
    }, [load]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const current = service && service.id === serviceId ? service : null;
  const { home, slotStart, slotEnd } = draft;
  const photos = draft.photos ?? [];
  const note = draft.problemNote?.trim() ?? '';

  const slotOk = !!slotStart && !!slotEnd && slotIsBookable(slotStart, slotEnd);
  const photosOk = photos.length <= MAX_PHOTOS;
  const canConfirm =
    !!userId && !!current && current.status === 'offered' && priceIsKnown(current) &&
    !!home?.id && slotOk && photosOk && !submitting;

  async function uploadPhotos(list: BookingDraft['photos']): Promise<string[]> {
    const ids: string[] = [];
    for (const photo of list) {
      if (photo.fileId) {
        ids.push(photo.fileId);
        continue;
      }
      let key = uploadKeys.get(photo.uri);
      if (!key) {
        key = newIdempotencyKey();
        uploadKeys.set(photo.uri, key);
      }
      const { file_id } = await api.upload(photo.uri, { idempotencyKey: key });
      setPhotoFileId(photo.uri, file_id); // a retry does not send it again
      ids.push(file_id);
    }
    return ids;
  }

  async function confirm() {
    if (busy.current || !canConfirm || !current || !home || !slotStart || !slotEnd) return;
    // The time has moved on since the last render.
    if (!slotIsBookable(slotStart, slotEnd)) {
      setFailure('slot_gone');
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setFailure(null);
    let step: 'check' | 'upload' | 'create' = 'check';
    try {
      // Check again right before booking: not paused, same price as shown.
      const fresh = await api.get<Service>(`/services/${encodeURIComponent(current.id)}`);
      setService(fresh);
      if (fresh.status !== 'offered' || !priceIsKnown(fresh)) return; // the screen now says why
      if (priceFingerprint(fresh) !== priceFingerprint(current)) {
        setFailure('price_changed');
        return;
      }

      step = 'upload';
      const fileIds = await uploadPhotos(photos);

      // TODO(raise_decision): the pack also lists booking_number and start_code as sent
      // fields with no source. They are taken to be written by the server and are not sent.
      // agreed_price and professional_earning are money with no stated rule: not sent.
      // professional, before/after photos and cancel_reason do not apply to a new booking.
      const body = {
        customer: userId, // TODO(raise_decision): confirm that the session user_id is the Customer id
        service: fresh.id,
        home: home.id,
        slot_start: slotStart,
        slot_end: slotEnd,
        ...(note ? { problem_note: note } : {}),
        ...(fileIds.length ? { problem_photos: fileIds } : {}),
      };
      const fingerprint = JSON.stringify(body);
      if (pendingCreate?.fingerprint !== fingerprint) {
        pendingCreate = { fingerprint, key: newIdempotencyKey() };
      }

      step = 'create';
      const booking = await api.post<{ id: string }>('/bookings', body, {
        idempotencyKey: pendingCreate.key,
      });

      pendingCreate = null;
      uploadKeys.clear();
      setBooked(true);
      const target = {
        pathname: '/booking_details/[booking_id]' as const,
        params: { booking_id: booking.id },
      };
      // Going back from the new booking must not lead into the finished form.
      if (router.canDismiss()) {
        router.dismissAll();
        router.push(target);
      } else {
        router.replace(target);
      }
      clear();
      // TODO(raise_decision): who asks for notification permission after a first booking.
    } catch (e) {
      const kind = errorKind(e);
      // A definite refusal ends this attempt. After a lost or broken answer the key is kept.
      if (kind === 'conflict' || kind === 'validation_failed' || kind === 'forbidden') {
        pendingCreate = null;
      }
      if (kind === 'network') setFailure('network');
      else if (kind === 'forbidden') setFailure('forbidden');
      else if (kind === 'validation_failed') {
        setFailure(step === 'upload' ? 'photo_rejected' : 'validation');
        load(); // the service may have been paused meanwhile
      } else if (kind === 'conflict' && step === 'create') {
        // TODO(raise_decision): the server has no stated code for "slot gone" or "service paused".
        // A conflict is read as slot gone; the reload shows a pause if that was the cause.
        setFailure('slot_gone');
        load();
      } else setFailure('unexpected');
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  // Draft is kept by the foundation, so these screens find it again.
  const changePhotos = () => router.dismissTo('/photos_and_note');
  const changeSlot = () => router.dismissTo('/choose_a_day_and_slot');
  const toServices = () => router.dismissTo('/services_home');

  if (booked) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;

  if (!serviceId || !home || !slotStart || !slotEnd) {
    return (
      <View style={{ padding: 16, gap: 12 }}>
        <Text>{t('book.incomplete')}</Text>
        <Button title={t('book.go_to_services')} onPress={toServices} />
      </View>
    );
  }

  const paused = current?.status === 'paused';
  let price: { label: string; lines: string[] } | null = null;
  if (current && priceIsKnown(current)) {
    price =
      current.price_kind === 'Fixed price'
        ? {
            label: t('book.price.fixed'),
            lines: [t('book.price.fixed_value', { amount: formatMoney(current.fixed_price!) })],
          }
        : {
            label: t('book.price.visit'),
            lines: [
              t('book.price.visit_value', { amount: formatMoney(current.visit_fee!) }),
              t('book.price.usual_value', {
                from: formatMoney(current.usual_price_from!),
                to: formatMoney(current.usual_price_to!),
              }),
            ],
          };
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text accessibilityRole="header">{t('book.title')}</Text>

      {!current && loading && <ActivityIndicator accessibilityLabel={t('common.loading')} />}
      {loadError && (
        <View>
          <Text accessibilityRole="alert">
            {t(loadError === 'network' ? 'book.load_offline' : 'book.load_failed')}
          </Text>
          {current && <Text>{t('common.may_be_out_of_date')}</Text>}
          <Button title={t('common.retry')} onPress={load} />
        </View>
      )}

      {current && (
        <View>
          <Text>{current.name}</Text>
          <Text>{t(`service_group.${current.service_group}`)}</Text>
          {price ? (
            <View accessible accessibilityLabel={[price.label, ...price.lines].join('. ')}>
              <Text>{price.label}</Text>
              {price.lines.map((line) => (
                <Text key={line}>{line}</Text>
              ))}
              <Text>{t('book.price.includes_gst')}</Text>
              {current.price_kind === 'Visit fee first' && <Text>{t('book.price.visit_taken_off')}</Text>}
              <Text>{t('book.price.pay_after_work')}</Text>
            </View>
          ) : (
            <Text accessibilityRole="alert">{t('book.price.not_available')}</Text>
          )}
          {current.usual_minutes != null && (
            <Text>{t('book.usual_minutes', { count: current.usual_minutes })}</Text>
          )}
        </View>
      )}

      {paused && (
        <View>
          <Text accessibilityRole="alert">{t('book.service_paused')}</Text>
          <Button title={t('book.choose_other_service')} onPress={toServices} />
        </View>
      )}

      <View>
        <Text>{t(`address_label.${home.label}`)}</Text>
        <Text>{[home.flat_number, home.building, home.area].filter(Boolean).join(', ')}</Text>
        {!!home.landmark && <Text>{home.landmark}</Text>}
        <Text>
          {formatDateTime(slotStart)} - {formatTime(slotEnd)}
        </Text>
      </View>

      {(!slotOk || failure === 'slot_gone') && (
        <View>
          <Text accessibilityRole="alert">{t('book.slot_gone')}</Text>
          <Button title={t('book.choose_other_slot')} onPress={changeSlot} disabled={submitting} />
        </View>
      )}

      <View>
        <Text>{note || t('book.no_note')}</Text>
        {photos.length === 0 && <Text>{t('book.no_photos')}</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p, i) => (
            <Image
              key={p.uri}
              source={{ uri: p.uri }}
              style={{ width: 64, height: 64 }}
              accessibilityLabel={t('book.photo_n', { number: i + 1 })}
            />
          ))}
        </View>
        {!photosOk && <Text accessibilityRole="alert">{t('book.photo_limit', { max: MAX_PHOTOS })}</Text>}
      </View>

      {failure && failure !== 'slot_gone' && (
        <Text accessibilityRole="alert">{t(`book.error.${failure}`)}</Text>
      )}
      {submitting && <ActivityIndicator accessibilityLabel={t('book.confirming')} />}

      {/* Pressing again is the retry; an unanswered request keeps its key. */}
      <Button title={t('book.confirm')} onPress={confirm} disabled={!canConfirm} />
      <Button title={t('book.change_photos')} onPress={changePhotos} disabled={submitting} />
    </ScrollView>
  );
}
