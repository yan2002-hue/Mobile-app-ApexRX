/** The pharmacies reporting one medicine, by distance (with the phone's
 * location) or by price. Patients see availability, never quantities. */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AvailabilityBadge, Button, Card, EmptyState, Loading, Notice, Segmented, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { PharmacyAvailability } from '@/lib/types';
import { useDeviceLocation, type Coords } from '@/lib/use-location';

type Sort = 'distance' | 'price';

export default function MedicineResultsScreen() {
  const { productId, name } = useLocalSearchParams<{ productId: string; name?: string }>();
  const id = Number(productId);
  const router = useRouter();
  const theme = useTheme();
  const { t, formatMoney, formatAgo } = useI18n();
  const location = useDeviceLocation();

  const [sort, setSort] = useState<Sort>(location.coords ? 'distance' : 'price');
  const [items, setItems] = useState<PharmacyAvailability[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'more'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (opts: { sort: Sort; coords: Coords | null; offset?: number }) => {
      const offset = opts.offset ?? 0;
      const sortBy = opts.sort === 'distance' && opts.coords ? 'distance' : 'price';
      const page = await api.searchPharmacies({
        product_id: id,
        lat: opts.coords?.lat,
        lng: opts.coords?.lng,
        sort: sortBy,
        offset,
        record: false, // the first display already counted this search
      });
      setItems((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
    },
    [id],
  );

  const run = useCallback(
    (next: { sort: Sort; coords: Coords | null }) => {
      setState('loading');
      load(next)
        .then(() => setState('ready'))
        .catch((e) => {
          setError(e);
          setState('error');
        });
    },
    [load],
  );

  useEffect(() => {
    // The state starts as 'loading'.
    const coords = location.coords;
    api
      .searchPharmacies({ product_id: id, lat: coords?.lat, lng: coords?.lng, sort: coords ? sort : 'price', record: true })
      .then((page) => {
        setItems(page.items);
        setTotal(page.total);
        setState('ready');
      })
      .catch((e) => {
        setError(e);
        setState('error');
      });
    // Only on first display; later changes go through the handlers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseSort = async (next: Sort) => {
    setSort(next);
    if (next === 'distance' && !location.coords) {
      const coords = await location.locate();
      if (!coords) {
        setSort('price');
        run({ sort: 'price', coords: null });
        return;
      }
      run({ sort: next, coords });
      return;
    }
    run({ sort: next, coords: location.coords });
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load({ sort, coords: location.coords });
      setState('ready');
    } catch (e) {
      setError(e);
    } finally {
      setRefreshing(false);
    }
  };

  const loadMore = async () => {
    if (state !== 'ready' || items.length >= total) return;
    setState('more');
    try {
      await load({ sort, coords: location.coords, offset: items.length });
    } catch {
      // Keep what is shown; the button stays available.
    }
    setState('ready');
  };

  const open = (item: PharmacyAvailability) =>
    router.push({
      pathname: '/pharmacy/[locationId]',
      params: { locationId: String(item.location_id), productId: String(item.product_id) },
    });

  const header = (
    <View style={styles.header}>
      {name ? <Text variant="title">{name}</Text> : null}
      <Segmented<Sort>
        value={sort}
        onChange={chooseSort}
        options={[
          { value: 'distance', label: t('sort_distance') },
          { value: 'price', label: t('sort_price') },
        ]}
      />
      {location.status === 'denied' ? <Notice tone="warning" text={t('location_denied')} /> : null}
      {location.status === 'failed' ? <Notice tone="warning" text={t('location_failed')} /> : null}
      {state !== 'loading' && state !== 'error' && items.length > 0 ? (
        <Text variant="small" tone="textDim">
          {t('results_count', { n: total })} · {t('price_note')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('results_title') }} />
      {state === 'loading' || location.status === 'locating' ? (
        <View style={[styles.page, { backgroundColor: theme.background }]}>
          {header}
          <Loading />
        </View>
      ) : state === 'error' ? (
        <View style={[styles.page, { backgroundColor: theme.background }]}>
          {header}
          <EmptyState text={errorMessage(error, t)} action={t('retry')} onAction={() => run({ sort, coords: location.coords })} />
        </View>
      ) : (
        <FlatList
          style={{ backgroundColor: theme.background }}
          data={items}
          keyExtractor={(item) => String(item.offer_id)}
          ListHeaderComponent={header}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} />}
          ListEmptyComponent={<EmptyState text={t('results_none')} />}
          ListFooterComponent={
            items.length < total ? (
              <Button label={t('load_more')} variant="secondary" loading={state === 'more'} onPress={loadMore} />
            ) : undefined
          }
          renderItem={({ item }) => (
            <Card onPress={() => open(item)}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{item.pharmacy_name}</Text>
                  {item.location_name && item.location_name !== item.pharmacy_name ? (
                    <Text variant="small" tone="textDim">
                      {item.location_name}
                    </Text>
                  ) : null}
                </View>
                <Text variant="heading" tone="text">
                  {formatMoney(item.unit_price, item.currency)}
                </Text>
              </View>
              {item.address ? (
                <Text variant="small" tone="textDim" numberOfLines={2}>
                  {item.address}
                </Text>
              ) : null}
              <View style={styles.cardBottom}>
                <AvailabilityBadge status={item.availability_status} />
                <Text variant="caption" tone="textFaint" style={{ flexShrink: 1, textAlign: 'right' }}>
                  {[item.distance_km !== null ? t('km', { n: item.distance_km.toFixed(1) }) : null, t('updated', { when: formatAgo(item.last_updated) })]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </Card>
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: Spacing.lg, paddingBottom: Spacing.sm, gap: Spacing.md },
  page: { flex: 1, paddingHorizontal: Spacing.lg },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl * 2, gap: Spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.xs },
});
