/** The ApexRX mark and name, as at the top of the website. */
import { Image } from 'expo-image';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';

import { useTheme } from '@/constants/theme';

const MARK = require('@/assets/images/logo-mark.png');
// Dark backgrounds: the navy edges take the background colour (see
// scripts/generate-brand-assets.mjs).
const MARK_DARK = require('@/assets/images/logo-mark-dark.png');
const ASPECT = 588 / 616;

/** `variant` forces a background: the hero and footer are always navy. */
export function BrandMark({ size = 32, variant }: { size?: number; variant?: 'light' | 'dark' }) {
  const scheme = useColorScheme();
  const dark = variant ? variant === 'dark' : scheme === 'dark';
  return (
    <Image
      source={dark ? MARK_DARK : MARK}
      style={{ width: size, height: size * ASPECT }}
      contentFit="contain"
      accessibilityIgnoresInvertColors
      accessible={false}
    />
  );
}

export function BrandHeader() {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="ApexRX">
      <BrandMark size={30} />
      <Text style={[styles.name, { color: theme.navy }]}>
        Apex<Text style={{ color: theme.primary }}>RX</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 20, fontWeight: '800', letterSpacing: -0.2 },
});
