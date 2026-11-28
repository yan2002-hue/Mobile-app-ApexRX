import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing, useTheme } from '@/constants/theme';

/** A tab's top-level screen: safe-area padding, the page background. */
export function TabScreen({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.fill, { backgroundColor: theme.background }]}>
      {children}
    </SafeAreaView>
  );
}

/** A scrolling page with standard padding, for detail screens and forms. */
export function ScrollScreen({ children, ...rest }: ScrollViewProps & { children: ReactNode }) {
  const theme = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      {...rest}>
      <View style={styles.inner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  inner: { gap: Spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
