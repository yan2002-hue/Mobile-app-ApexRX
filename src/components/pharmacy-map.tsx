/**
 * The pharmacies for one medicine on a map. Each pharmacy is a price tag
 * coloured by availability; tapping one opens a card at the bottom with the
 * pharmacy, its price and two actions (open the pharmacy, directions).
 *
 * Apple Maps on iOS and Google Maps on Android (react-native-maps, included in
 * Expo Go). A store build for Android needs a Google Maps API key: see README.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import { SymbolView } from 'expo-symbols';
import MapView, { Marker, type LatLng, type MapStyleElement } from 'react-native-maps';

import { AvailabilityBadge, Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme, type Palette } from '@/constants/theme';
import { useI18n } from '@/i18n';
import type { PharmacyAvailability } from '@/lib/types';
import type { Coords } from '@/lib/use-location';

// Kigali, when there is nothing to fit.
const KIGALI = { latitude: -1.9441, longitude: 30.0619, latitudeDelta: 0.12, longitudeDelta: 0.12 };
const EDGE = { top: 90, right: 60, bottom: 220, left: 60 };

type Located = PharmacyAvailability & { coordinate: LatLng };

function located(items: PharmacyAvailability[]): Located[] {
  return items.flatMap((item) => {
    const latitude = Number(item.latitude);
    const longitude = Number(item.longitude);
    if (item.latitude === null || item.longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return [];
    }
    return [{ ...item, coordinate: { latitude, longitude } }];
  });
}

export function PharmacyMap({
  items,
  userCoords,
  onOpen,
}: {
  items: PharmacyAvailability[];
  userCoords: Coords | null;
  onOpen: (item: PharmacyAvailability) => void;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { t, formatMoney, formatAgo } = useI18n();
  const map = useRef<MapView>(null);
  const points = useMemo(() => located(items), [items]);
  const missing = items.length - points.length;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = points.find((p) => p.offer_id === selectedId) ?? null;

  const fitAll = useCallback(() => {
    const coordinates = points.map((p) => p.coordinate);
    if (userCoords) coordinates.push({ latitude: userCoords.lat, longitude: userCoords.lng });
    if (coordinates.length === 0) return;
    if (coordinates.length === 1) {
      map.current?.animateToRegion({ ...coordinates[0], latitudeDelta: 0.02, longitudeDelta: 0.02 }, 400);
      return;
    }
    map.current?.fitToCoordinates(coordinates, { edgePadding: EDGE, animated: true });
  }, [points, userCoords]);

  // Refit when the results change (new sort, more results).
  useEffect(() => {
    const timer = setTimeout(fitAll, 250);
    return () => clearTimeout(timer);
  }, [fitAll]);

  const select = (item: Located) => {
    setSelectedId(item.offer_id);
    map.current?.animateCamera({ center: item.coordinate }, { duration: 300 });
  };

  if (points.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.background }]}>
        <Text tone="textDim" style={{ textAlign: 'center' }}>
          {t('map_none')}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <MapView
        ref={map}
        style={styles.fill}
        initialRegion={KIGALI}
        onMapReady={fitAll}
        onPress={(event) => {
          // A tap on the map itself (not on a marker) closes the card.
          if (event.nativeEvent.action !== 'marker-press') setSelectedId(null);
        }}
        showsUserLocation={!!userCoords}
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        moveOnMarkerPress={false}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        customMapStyle={Platform.OS === 'android' && dark ? GOOGLE_DARK : undefined}
        accessibilityLabel={t('view_map')}>
        {points.map((item) => (
          <PriceMarker
            // A new key when the selection changes remounts the marker, so
            // its cached image is redrawn with the new style.
            key={`${item.offer_id}-${item.offer_id === selectedId}`}
            item={item}
            selected={item.offer_id === selectedId}
            label={formatMoney(item.unit_price, item.currency)}
            theme={theme}
            onPress={() => select(item)}
          />
        ))}
      </MapView>

      <View style={styles.topBar} pointerEvents="box-none">
        {missing > 0 ? (
          <View style={[styles.chip, { backgroundColor: theme.background, borderColor: theme.line }]}>
            <Text variant="caption" tone="textDim">
              {missing === 1 ? t('map_missing_1') : t('map_missing', { n: missing })}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <Pressable
          onPress={fitAll}
          accessibilityRole="button"
          accessibilityLabel={t('map_center')}
          style={({ pressed }) => [
            styles.roundButton,
            { backgroundColor: pressed ? theme.surfaceStrong : theme.background, borderColor: theme.line },
          ]}>
          <SymbolView
            name={{ ios: 'arrow.up.left.and.arrow.down.right', android: 'fit_screen', web: 'fit_screen' }}
            tintColor={theme.primary}
            size={20}
          />
        </Pressable>
      </View>

      {selected ? (
        <View style={[styles.sheet, { backgroundColor: theme.background, borderColor: theme.line }]}>
          <View style={styles.sheetTop}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{selected.pharmacy_name}</Text>
              {selected.location_name !== selected.pharmacy_name ? (
                <Text variant="small" tone="textDim">
                  {selected.location_name}
                </Text>
              ) : null}
            </View>
            <Text variant="heading">{formatMoney(selected.unit_price, selected.currency)}</Text>
          </View>
          {selected.address ? (
            <Text variant="small" tone="textDim" numberOfLines={1}>
              {selected.address}
            </Text>
          ) : null}
          <View style={styles.sheetMeta}>
            <AvailabilityBadge status={selected.availability_status} />
            <Text variant="caption" tone="textFaint" style={{ flexShrink: 1, textAlign: 'right' }}>
              {[
                selected.distance_km !== null ? t('km', { n: selected.distance_km.toFixed(1) }) : null,
                t('updated', { when: formatAgo(selected.last_updated) }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <View style={styles.sheetActions}>
            {selected.directions_url ? (
              <Button
                label={t('directions')}
                variant="secondary"
                compact
                style={{ flex: 1 }}
                onPress={() => Linking.openURL(selected.directions_url!)}
              />
            ) : null}
            <Button label={t('map_open')} compact style={{ flex: 1 }} onPress={() => onOpen(selected)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PriceMarker({
  item,
  selected,
  label,
  theme,
  onPress,
}: {
  item: Located;
  selected: boolean;
  label: string;
  theme: Palette;
  onPress: () => void;
}) {
  const colour = {
    in_stock: theme.inStock,
    low_stock: theme.lowStock,
    unavailable: theme.unavailable,
  }[item.availability_status];

  // Custom marker views are drawn once and then cached as an image
  // (tracksViewChanges off) for smooth panning. They stay live for a moment
  // after mounting or changing, so the first draw is never blank.
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Marker
      coordinate={item.coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracking}
      zIndex={selected ? 10 : 1}
      onPress={(e) => {
        e.stopPropagation();
        onPress();
      }}
      accessibilityLabel={`${item.pharmacy_name}, ${label}`}>
      <View style={styles.marker} collapsable={false}>
        <View
          style={[
            styles.tag,
            selected
              ? { backgroundColor: colour, borderColor: colour }
              : { backgroundColor: theme.background, borderColor: colour },
          ]}>
          <View style={[styles.tagDot, { backgroundColor: selected ? theme.background : colour }]} />
          <Text variant="caption" style={[styles.tagText, { color: selected ? theme.background : theme.text }]}>
            {label}
          </Text>
        </View>
        <View style={[styles.tagTip, { borderTopColor: colour }]} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  topBar: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  chip: {
    flexShrink: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(),
  },
  sheet: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...shadow(),
  },
  sheetTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  sheetMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  sheetActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  marker: { alignItems: 'center', paddingBottom: 1 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 2,
  },
  tagDot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontWeight: '700' },
  tagTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
});

function shadow() {
  return Platform.select({
    ios: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 6 },
    default: {},
  });
}

// Google Maps night style (Android): Apple Maps follows userInterfaceStyle.
const GOOGLE_DARK: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#142132' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9fb0c8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1424' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#2a3b55' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#22334b' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#2d4363' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a1a2e' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#16263a' }] },
];
