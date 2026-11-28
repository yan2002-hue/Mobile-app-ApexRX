/** A pharmacy branch: address, call, directions, and the medicines it lists,
 * each with a Reserve button. The medicine the patient searched comes first. */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { LocationPreview } from '@/components/location-preview';
import { ScrollScreen } from '@/components/screen';
import { AvailabilityBadge, Button, Card, Divider, EmptyState, Loading, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { medicineLabel, telUrl } from '@/lib/format';
import type { PharmacyAvailability, PharmacyLocationDetail } from '@/lib/types';
import { useDeviceLocation } from '@/lib/use-location';

export default function PharmacyScreen() {
  const { locationId, productId } = useLocalSearchParams<{ locationId: string; productId?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t, formatMoney, formatAgo } = useI18n();
  const { coords } = useDeviceLocation();
  const [detail, setDetail] = useState<PharmacyLocationDetail | null>(null);
  const [error, setError] = useState<unknown>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    api
      .pharmacy(Number(locationId), coords)
      .then((d) => {
        setDetail(d);
        setError(null);
      })
      .catch(setError);
  }, [locationId, coords, attempt]);

  if (error) return <EmptyState text={errorMessage(error, t)} action={t('retry')} onAction={() => setAttempt((n) => n + 1)} />;
  if (!detail) return <Loading />;

  const searched = Number(productId);
  const medicines = [...detail.medicines].sort(
    (a, b) => Number(b.product_id === searched) - Number(a.product_id === searched),
  );
  const distance = detail.medicines.find((m) => m.distance_km !== null)?.distance_km ?? null;
  const address = [detail.address, detail.city].filter(Boolean).join(', ');

  const reserve = (m: PharmacyAvailability) =>
    router.push({
      pathname: '/reserve',
      params: {
        locationId: String(detail.location_id),
        productId: String(m.product_id),
        medicine: medicineLabel(m),
        pharmacy: detail.pharmacy_name,
      },
    });

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: detail.pharmacy_name }} />
      <View style={{ gap: Spacing.xs }}>
        <Text variant="title">{detail.pharmacy_name}</Text>
        {detail.location_name !== detail.pharmacy_name ? <Text tone="textDim">{detail.location_name}</Text> : null}
        {address ? <Text variant="small" tone="textDim">{address}</Text> : null}
        {distance !== null ? (
          <Text variant="smallStrong" tone="primary">
            {t('km', { n: distance.toFixed(1) })}
          </Text>
        ) : null}
      </View>

      {detail.latitude !== null && detail.longitude !== null ? (
        <LocationPreview
          latitude={Number(detail.latitude)}
          longitude={Number(detail.longitude)}
          title={detail.pharmacy_name}
          directionsUrl={detail.directions_url}
        />
      ) : null}

      <View style={styles.actions}>
        {detail.phone ? (
          <Button label={t('call')} variant="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(telUrl(detail.phone!))} />
        ) : null}
        {detail.directions_url ? (
          <Button label={t('directions')} style={{ flex: 1 }} onPress={() => Linking.openURL(detail.directions_url!)} />
        ) : null}
      </View>

      <Text variant="heading">{t('pharmacy_medicines')}</Text>
      {medicines.length === 0 ? (
        <Text tone="textDim">{t('pharmacy_no_medicines')}</Text>
      ) : (
        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          {medicines.map((m, i) => (
            <View key={m.offer_id}>
              {i > 0 ? <Divider /> : null}
              <View style={[styles.medicine, m.product_id === searched && { backgroundColor: theme.inStockSoft }]}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="bodyStrong">{medicineLabel(m)}</Text>
                  {m.dosage_form ? (
                    <Text variant="small" tone="textDim">
                      {m.dosage_form}
                    </Text>
                  ) : null}
                  <View style={styles.meta}>
                    <AvailabilityBadge status={m.availability_status} />
                    <Text variant="caption" tone="textFaint">
                      {t('updated', { when: formatAgo(m.last_updated) })}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: Spacing.sm }}>
                  <Text variant="bodyStrong">{formatMoney(m.unit_price, m.currency)}</Text>
                  {m.availability_status !== 'unavailable' ? (
                    <Button label={t('reserve')} compact onPress={() => reserve(m)} />
                  ) : null}
                </View>
              </View>
            </View>
          ))}
        </Card>
      )}
      <Text variant="caption" tone="textFaint">
        {t('price_note')}
      </Text>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: Spacing.md },
  medicine: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.lg },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
});
