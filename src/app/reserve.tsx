/** Reserve one medicine at one pharmacy branch (a modal). The server decides
 * price, deadlines and status; the app sends the quantity, a contact phone and
 * an optional note, with a request id that makes retries safe. */
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ScrollScreen } from '@/components/screen';
import { AvailabilityBadge, Button, Card, EmptyState, Field, Loading, Notice, Row, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { unitName } from '@/lib/format';
import type { ReservationOptions } from '@/lib/types';

export default function ReserveScreen() {
  const params = useLocalSearchParams<{ locationId: string; productId: string; medicine?: string; pharmacy?: string }>();
  const locationId = Number(params.locationId);
  const productId = Number(params.productId);
  const router = useRouter();
  const { t, formatMoney } = useI18n();
  const { status, user } = useAuth();

  const [options, setOptions] = useState<ReservationOptions | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [quantity, setQuantity] = useState(1);
  // null until the patient edits it: the account's number by default.
  const [phoneInput, setPhone] = useState<string | null>(null);
  const phone = phoneInput ?? user?.phone ?? '';
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{ text: string; reference?: string } | null>(null);
  // One id per request: a retry after a network failure cannot create a second reservation.
  const requestId = useRef(Crypto.randomUUID());

  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => {
    setLoadError(null);
    setOptions(null);
    setAttempt((n) => n + 1);
  }, []);

  // Options depend on who is asking (own pharmacy), so reload after sign-in.
  useEffect(() => {
    if (status === 'loading') return;
    api
      .reservationOptions(locationId, productId)
      .then((o) => {
        setOptions(o);
        setLoadError(null);
      })
      .catch(setLoadError);
  }, [locationId, productId, status, attempt]);

  const header = (
    <View style={{ gap: 2 }}>
      <Text variant="title">{params.medicine}</Text>
      <Text tone="textDim">{params.pharmacy}</Text>
    </View>
  );

  if (status === 'loading') return <Loading />;

  if (status === 'signed_out') {
    return (
      <ScrollScreen>
        {header}
        <Notice text={t('reserve_signin')} />
        <Button label={t('signin')} onPress={() => router.push('/sign-in')} />
        <Button label={t('register')} variant="secondary" onPress={() => router.push('/register')} />
      </ScrollScreen>
    );
  }

  if (user?.phone_verification_pending) {
    return (
      <ScrollScreen>
        {header}
        <Notice tone="warning" text={t('verify_first')} />
        <Button label={t('verify_now')} onPress={() => router.push('/verify-phone')} />
      </ScrollScreen>
    );
  }

  if (loadError) return <EmptyState text={errorMessage(loadError, t)} action={t('retry')} onAction={load} />;
  if (!options) return <Loading label={t('reserve_checking')} />;

  if (!options.reservable) {
    const key = `reason_${options.reason}` as StringKey;
    const known = ['unit_unknown', 'pack_size_missing'].includes(options.reason ?? '') ? 'reason_unclassified' : key;
    return (
      <ScrollScreen>
        {header}
        <Text variant="heading">{t('reserve_cannot')}</Text>
        <Notice tone="warning" text={t(known) !== known ? t(known) : (options.message ?? t('reserve_cannot'))} />
        <Button label={t('close')} variant="secondary" onPress={() => router.back()} />
      </ScrollScreen>
    );
  }

  const max = options.max_quantity ?? 1;
  const unit = unitName(options.unit);

  const submit = async () => {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      setSubmitError({ text: t('err_quantity', { max }) });
      return;
    }
    if (!phone.trim()) {
      setSubmitError({ text: t('err_phone') });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await api.createReservation({
        location_id: locationId,
        product_id: productId,
        quantity,
        unit_version: options.unit.unit_version,
        client_request_id: requestId.current,
        contact_phone: phone.trim() !== user?.phone ? phone.trim() : null,
        note: note.trim() || null,
      });
      router.dismissAll();
      router.push({ pathname: '/reservation/[reference]', params: { reference: created.reference, created: '1' } });
    } catch (error) {
      setSubmitError(submitProblem(error, t, max));
      if (error instanceof ApiError && !error.isNetwork) {
        // A refused request may be corrected and sent again as a new request;
        // a network failure keeps the same id so it cannot be sent twice.
        requestId.current = Crypto.randomUUID();
      }
      if (error instanceof ApiError && error.code === 'unit_changed') load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollScreen>
        {header}
        <Card>
          {options.unit_price && options.currency ? (
            <Row label={t('reserve_price', { unit })} value={formatMoney(options.unit_price, options.currency)} />
          ) : null}
          {options.availability_status ? <AvailabilityBadge status={options.availability_status} /> : null}
        </Card>

        <View style={{ gap: Spacing.xs }}>
          <Text variant="smallStrong">{t('reserve_quantity', { unit })}</Text>
          <Stepper value={quantity} min={1} max={max} onChange={setQuantity} />
          <Text variant="small" tone="textDim">
            {t('reserve_quantity_hint', { max })}
          </Text>
        </View>

        {options.unit_price && options.currency ? (
          <Row label={t('reserve_total')} value={formatMoney(Number(options.unit_price) * quantity, options.currency)} />
        ) : null}

        <Field
          label={t('reserve_phone')}
          hint={t('reserve_phone_hint')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <Field
          label={t('reserve_note')}
          hint={t('reserve_note_hint')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          multiline
          style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }}
        />

        <Notice text={t('reserve_explain', { h: options.response_hours, c: options.collection_hours })} />

        {submitError ? (
          <View style={{ gap: Spacing.sm }}>
            <Notice tone="danger" text={submitError.text} />
            {submitError.reference ? (
              <Button
                label={t('view_existing')}
                variant="secondary"
                onPress={() => {
                  router.dismissAll();
                  router.push({ pathname: '/reservation/[reference]', params: { reference: submitError.reference! } });
                }}
              />
            ) : null}
          </View>
        ) : null}

        <Button label={t('reserve_submit')} onPress={submit} loading={submitting} />
      </ScrollScreen>
    </KeyboardAvoidingView>
  );
}

function submitProblem(error: unknown, t: (k: StringKey, v?: Record<string, string | number>) => string, max: number) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'open_reservation_exists':
        return { text: t('err_open_exists'), reference: error.body.reference as string | undefined };
      case 'too_many_open_reservations':
        return { text: t('err_too_many_open') };
      case 'unit_changed':
        return { text: t('err_unit_changed') };
      case 'quantity_above_limit':
        return { text: t('err_quantity', { max: (error.body.max_quantity as number) ?? max }) };
      case 'insufficient_stock':
        return { text: t('err_stock') };
      case 'phone_required':
        return { text: t('err_phone') };
    }
  }
  return { text: errorMessage(error, t) };
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const theme = useTheme();
  const step = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  const button = (label: string, delta: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '−' ? 'decrease' : 'increase'}
      disabled={disabled}
      onPress={() => step(delta)}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: pressed ? theme.surfaceStrong : theme.surface, borderColor: theme.line, opacity: disabled ? 0.4 : 1 },
      ]}>
      <Text variant="heading" tone="primary">
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper} accessibilityRole="adjustable" accessibilityValue={{ min, max, now: value }}>
      {button('−', -1, value <= min)}
      <Text variant="title" style={styles.stepValue}>
        {value}
      </Text>
      {button('+', 1, value >= max)}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  stepButton: { width: 52, height: 52, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 48, textAlign: 'center' },
});
