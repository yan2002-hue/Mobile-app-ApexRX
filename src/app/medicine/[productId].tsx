/** The pharmacies reporting one medicine, by distance (with the phone's
 * location) or by price. Patients see availability, never quantities. */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { PharmacyMap } from '@/components/pharmacy-map';
import { AvailabilityBadge, Button, Card, EmptyState, Loading, Notice, Segmented, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { PharmacyAvailability } from '@/lib/types';
import { useDeviceLocation, type Coords } from '@/lib/use-location';

type Sort = 'distance' | 'price';
type Mode = 'list' | 'map';

// The map shows every result at once (the API allows up to 100 per page).
const MAP_LIMIT = 100;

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
  const [mode, setMode] = useState<Mode>('list');
  const modeLimit = mode === 'map' ? MAP_LIMIT : undefined;

  const load = useCallback(
    async (opts: { sort: Sort; coords: Coords | null; offset?: number; limit?: number }) => {
      const offset = opts.offset ?? 0;
      const sortBy = opts.sort === 'distance' && opts.coords ? 'distance' : 'price';
      const page = await api.searchPharmacies({
        product_id: id,
        lat: opts.coords?.lat,
        lng: opts.coords?.lng,
        sort: sortBy,
        offset,
        limit: opts.limit,
        record: false, // the first display already counted this search
      });
      setItems((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
    },
    [id],
  );

  const run = useCallback(
    (next: { sort: Sort; coords: Coords | null; limit?: number }) => {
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
        run({ sort: 'price', coords: null, limit: modeLimit });
        return;
      }
      run({ sort: next, coords, limit: modeLimit });
      return;
    }
    run({ sort: next, coords: location.coords, limit: modeLimit });
  };

  const chooseMode = (next: Mode) => {
    setMode(next);
    // The list pages through results; the map needs them all.
    if (next === 'map' && state === 'ready' && items.length < total) {
      run({ sort, coords: location.coords, limit: MAP_LIMIT });
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load({ sort, coords: location.coords, limit: modeLimit });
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
      {name ? <Text variant={mode === 'map' ? 'heading' : 'title'}>{name}</Text> : null}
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
      <Stack.Screen
        options={{
          title: t('results_title'),
          headerRight: () => (
            <Pressable
              onPress={() => chooseMode(mode === 'list' ? 'map' : 'list')}
              accessibilityRole="button"
              hitSlop={8}
              style={({ pressed }) => [styles.modeButton, pressed && { opacity: 0.6 }]}>
              <SymbolView
                name={
                  mode === 'list'
                    ? { ios: 'map', android: 'map', web: 'map' }
                    : { ios: 'list.bullet', android: 'list', web: 'list' }
                }
                tintColor={theme.primary}
                size={20}
              />
              <Text variant="smallStrong" tone="primary">
                {mode === 'list' ? t('view_map') : t('view_list')}
              </Text>
            </Pressable>
          ),
        }}
      />
      {state === 'loading' || location.status === 'locating' ? (
        <View style={[styles.page, { backgroundColor: theme.background }]}>
          {header}
          <Loading />
        </View>
      ) : state === 'error' ? (
        <View style={[styles.page, { backgroundColor: theme.background }]}>
          {header}
          <EmptyState
            text={errorMessage(error, t)}
            action={t('retry')}
            onAction={() => run({ sort, coords: location.coords, limit: modeLimit })}
          />
        </View>
      ) : mode === 'map' ? (
        <View style={{ flex: 1, backgroundColor: theme.background }}>
          <View style={{ paddingHorizontal: Spacing.lg }}>{header}</View>
          {items.length === 0 ? (
            <EmptyState text={t('results_none')} />
          ) : (
            <PharmacyMap items={items} userCoords={location.coords} onOpen={open} />
          )}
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
  modeButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.xs },
});
