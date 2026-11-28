/** A small, still map of one pharmacy; tapping it opens directions. */
import { Linking, Platform, Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { Radius, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';

export function LocationPreview({
  latitude,
  longitude,
  title,
  directionsUrl,
}: {
  latitude: number;
  longitude: number;
  title: string;
  directionsUrl: string | null;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { t } = useI18n();
  const region = { latitude, longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 };

  return (
    <Pressable
      disabled={!directionsUrl}
      onPress={() => directionsUrl && Linking.openURL(directionsUrl)}
      accessibilityRole="button"
      accessibilityLabel={t('map_preview')}
      style={({ pressed }) => [styles.frame, { borderColor: theme.line, opacity: pressed ? 0.85 : 1 }]}>
      {/* The map itself takes no touches: the whole preview is one button. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          liteMode={Platform.OS === 'android'}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          showsPointsOfInterests={false}
          userInterfaceStyle={dark ? 'dark' : 'light'}>
          <Marker coordinate={{ latitude, longitude }} title={title} pinColor={theme.primary} />
        </MapView>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { height: 160, borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
});
