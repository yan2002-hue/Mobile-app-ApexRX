/** The patient's reservations, newest first; refreshed each time the tab opens. */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { TabScreen } from '@/components/screen';
import { Button, Card, EmptyState, Loading, ReservationBadge, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { medicineLabel, unitName } from '@/lib/format';
import { useOnPushReceived } from '@/lib/push';
import type { Reservation } from '@/lib/types';

export default function ReservationsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t, formatDateTime } = useI18n();
  const { status, user, touch } = useAuth();
  const [items, setItems] = useState<Reservation[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const canList = status === 'signed_in' && user?.account_type === 'patient' && !user.phone_verification_pending;

  const load = useCallback(async () => {
    try {
      const page = await api.reservations();
      setItems(page.items);
      setTotal(page.total);
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!canList) return;
      touch();
      load();
    }, [canList, load, touch]),
  );

  // A pharmacy answered while the list is open.
  useOnPushReceived(
    useCallback(() => {
      if (canList) load();
    }, [canList, load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const more = async () => {
    if (!items || items.length >= total || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.reservations(items.length);
      setItems([...items, ...page.items]);
      setTotal(page.total);
    } catch {
      // Keep the list; the button stays.
    }
    setLoadingMore(false);
  };

  let body;
  if (status === 'loading') body = <Loading />;
  else if (status === 'signed_out')
    body = <EmptyState text={t('res_signin')} action={t('signin')} onAction={() => router.push('/sign-in')} />;
  else if (user?.phone_verification_pending)
    body = <EmptyState text={t('verify_first')} action={t('verify_now')} onAction={() => router.push('/verify-phone')} />;
  else if (error && !items) body = <EmptyState text={errorMessage(error, t)} action={t('retry')} onAction={load} />;
  else if (!items) body = <Loading />;
  else
    body = (
      <FlatList
        data={items}
        keyExtractor={(r) => r.reference}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} />}
        ListEmptyComponent={
          <EmptyState text={t('res_empty')} action={t('res_find')} onAction={() => router.navigate('/')} />
        }
        ListFooterComponent={
          items.length < total ? <Button label={t('load_more')} variant="secondary" loading={loadingMore} onPress={more} /> : undefined
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => router.push({ pathname: '/reservation/[reference]', params: { reference: item.reference } })}>
            <View style={styles.top}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {medicineLabel(item.medicine)}
              </Text>
              <Text variant="smallStrong" tone="textDim">
                × {item.quantity} {unitName(item.unit)}
              </Text>
            </View>
            <Text variant="small" tone="textDim">
              {item.branch.pharmacy_name}
              {item.branch.name !== item.branch.pharmacy_name ? ` · ${item.branch.name}` : ''}
            </Text>
            <View style={styles.bottom}>
              <ReservationBadge status={item.status} />
              <Text variant="caption" tone="textFaint">
                {item.status === 'requested'
                  ? `${t('res_respond_by')} ${formatDateTime(item.respond_by)}`
                  : item.status === 'confirmed' && item.collect_by
                    ? `${t('res_collect_by')} ${formatDateTime(item.collect_by)}`
                    : formatDateTime(item.submitted_at)}
              </Text>
            </View>
          </Card>
        )}
      />
    );

  return (
    <TabScreen>
      <View style={styles.header}>
        <Text variant="title">{t('res_title')}</Text>
      </View>
      {body}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  header: { padding: Spacing.lg, paddingBottom: Spacing.md },
  list: { flexGrow: 1, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl * 3, gap: Spacing.md },
  top: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, flexWrap: 'wrap', marginTop: Spacing.xs },
});
