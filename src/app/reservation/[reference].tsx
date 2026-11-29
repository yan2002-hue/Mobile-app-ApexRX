/** One reservation: its reference to show at the counter, what happens next,
 * the details, the history, and Cancel while it is still open. */
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ScrollScreen } from '@/components/screen';
import { Button, Card, Divider, EmptyState, Loading, Notice, ReservationBadge, Row, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { medicineLabel, telUrl, unitName } from '@/lib/format';
import { pushPermission, registerForPush, useOnPushReceived, type PushPermission } from '@/lib/push';
import type { ReservationDetail } from '@/lib/types';

export default function ReservationScreen() {
  const { reference, created } = useLocalSearchParams<{ reference: string; created?: string }>();
  const theme = useTheme();
  const { t, formatDateTime, formatMoney, language } = useI18n();
  const { touch } = useAuth();
  const [detail, setDetail] = useState<ReservationDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .reservation(reference)
      .then((d) => {
        setDetail(d);
        setError(null);
      })
      .catch(setError);
  }, [reference]);

  useFocusEffect(
    useCallback(() => {
      touch();
      load();
    }, [load, touch]),
  );

  // The pharmacy's answer arrives while this reservation is on screen.
  useOnPushReceived(load);

  // Right after sending a request, offer notifications (only if never asked):
  // the permission prompt makes sense once there is an answer to wait for.
  const [push, setPush] = useState<PushPermission | null>(null);
  const [enabling, setEnabling] = useState(false);
  useEffect(() => {
    if (created) pushPermission().then(setPush);
  }, [created]);
  const enablePush = async () => {
    setEnabling(true);
    setPush(await registerForPush({ ask: true, language, channelName: t('push_channel') }));
    setEnabling(false);
  };

  if (error && !detail) return <EmptyState text={errorMessage(error, t)} action={t('retry')} onAction={load} />;
  if (!detail) return <Loading />;

  const unit = unitName(detail.unit);
  const next = nextStep(detail, t, formatDateTime);

  const cancel = () =>
    Alert.alert(t('cancel_request'), t('cancel_confirm'), [
      { text: t('cancel_no'), style: 'cancel' },
      {
        text: t('cancel_yes'),
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          setActionError(null);
          try {
            setDetail(await api.cancelReservation(detail.reference));
          } catch (e) {
            setActionError(errorMessage(e, t));
            load();
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);

  return (
    <ScrollScreen>
      {created ? <Notice text={t('reserve_success')} /> : null}
      {created && push === 'undetermined' && detail.status === 'requested' ? (
        <Card>
          <Text variant="small">{t('push_offer')}</Text>
          <Button label={t('push_enable')} variant="secondary" compact loading={enabling} onPress={enablePush} />
        </Card>
      ) : null}

      <View style={[styles.reference, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <Text variant="small" tone="textDim">
          {t('res_reference')}
        </Text>
        <Text selectable style={[styles.referenceText, { color: theme.text }]} accessibilityLabel={detail.reference.split('').join(' ')}>
          {detail.reference}
        </Text>
        <Text variant="caption" tone="textDim">
          {t('res_reference_hint')}
        </Text>
        <ReservationBadge status={detail.status} />
      </View>

      <Notice tone={detail.status === 'declined' ? 'danger' : 'info'} text={next} />

      <Card>
        <Text variant="heading">{medicineLabel(detail.medicine)}</Text>
        <Text variant="small" tone="textDim">
          {detail.branch.pharmacy_name}
          {detail.branch.name !== detail.branch.pharmacy_name ? ` · ${detail.branch.name}` : ''}
        </Text>
        {detail.branch.address ? (
          <Text variant="small" tone="textDim">
            {[detail.branch.address, detail.branch.city].filter(Boolean).join(', ')}
          </Text>
        ) : null}
        <Divider />
        <Row label={t('res_quantity')} value={`${detail.quantity} ${unit}`} />
        <Row label={t('res_unit_price')} value={formatMoney(detail.unit_price, detail.currency)} />
        <Row label={t('reserve_total')} value={formatMoney(Number(detail.unit_price) * detail.quantity, detail.currency)} />
        <Row label={t('res_submitted')} value={formatDateTime(detail.submitted_at)} />
        {detail.status === 'requested' ? <Row label={t('res_respond_by')} value={formatDateTime(detail.respond_by)} /> : null}
        {detail.status === 'confirmed' && detail.collect_by ? (
          <Row label={t('res_collect_by')} value={formatDateTime(detail.collect_by)} />
        ) : null}
        <Row label={t('res_contact')} value={detail.contact_phone} />
        {detail.note ? <Row label={t('res_note')} value={detail.note} /> : null}
        {detail.decline_reason || detail.cancel_reason ? (
          <Row label={t('res_reason')} value={(detail.decline_reason || detail.cancel_reason)!} />
        ) : null}
      </Card>

      {detail.branch.phone ? (
        <Button label={t('call')} variant="secondary" onPress={() => Linking.openURL(telUrl(detail.branch.phone!))} />
      ) : null}

      <View style={{ gap: Spacing.sm }}>
        <Text variant="heading">{t('res_history')}</Text>
        {detail.history.map((h, i) => (
          <View key={`${h.changed_at}-${i}`} style={styles.historyRow}>
            <View style={[styles.historyDot, { backgroundColor: i === detail.history.length - 1 ? theme.primary : theme.line }]} />
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">
                {t(`st_${h.to_status}` as StringKey)} · {t(`h_by_${h.by}` as StringKey)}
              </Text>
              <Text variant="caption" tone="textDim">
                {formatDateTime(h.changed_at)}
                {h.reason ? ` · ${h.reason}` : ''}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {actionError ? <Notice tone="danger" text={actionError} /> : null}
      {detail.can_cancel ? <Button label={t('cancel_request')} variant="danger" loading={cancelling} onPress={cancel} /> : null}
    </ScrollScreen>
  );
}

function nextStep(d: ReservationDetail, t: (k: StringKey, v?: Record<string, string>) => string, when: (iso: string) => string) {
  switch (d.status) {
    case 'requested':
      return t('next_requested', { date: when(d.respond_by) });
    case 'confirmed':
      return t('next_confirmed', { date: d.collect_by ? when(d.collect_by) : '' });
    default:
      return t(`next_${d.status}`);
  }
}

const styles = StyleSheet.create({
  reference: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.xl, alignItems: 'center', gap: Spacing.sm },
  referenceText: { fontSize: 30, fontWeight: '800', letterSpacing: 2, fontVariant: ['tabular-nums'] },
  historyRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  historyDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
});
