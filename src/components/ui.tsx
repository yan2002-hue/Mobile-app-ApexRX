/** The app's building blocks, styled with the ApexRx palette (light and dark). */
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { Radius, Spacing, useTheme, type Palette } from '@/constants/theme';
import { useI18n } from '@/i18n';
import type { AvailabilityStatus, ReservationStatus } from '@/lib/types';

type TextVariant = 'title' | 'heading' | 'body' | 'bodyStrong' | 'small' | 'smallStrong' | 'caption';
type Tone = 'text' | 'textDim' | 'textFaint' | 'primary' | 'danger' | 'onPrimary' | 'navy';

export function Text({
  variant = 'body',
  tone = 'text',
  style,
  ...rest
}: TextProps & { variant?: TextVariant; tone?: Tone }) {
  const theme = useTheme();
  return <RNText style={[textStyles[variant], { color: theme[tone] }, style]} {...rest} />;
}

const textStyles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20 },
  smallStrong: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16 },
});

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const theme = useTheme();
  const colors = buttonColors(theme, variant);
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: pressed ? colors.pressed : colors.bg, borderColor: colors.border },
        inactive && { opacity: 0.55 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <RNText style={[styles.buttonLabel, compact && { fontSize: 14 }, { color: colors.fg }]}>{label}</RNText>
      )}
    </Pressable>
  );
}

function buttonColors(theme: Palette, variant: 'primary' | 'secondary' | 'ghost' | 'danger') {
  switch (variant) {
    case 'primary':
      return { bg: theme.primary, pressed: theme.primaryPressed, fg: theme.onPrimary, border: theme.primary };
    case 'secondary':
      return { bg: theme.surface, pressed: theme.surfaceStrong, fg: theme.text, border: theme.line };
    case 'danger':
      return { bg: theme.dangerSoft, pressed: theme.surfaceStrong, fg: theme.danger, border: theme.dangerSoft };
    default:
      return { bg: 'transparent', pressed: theme.surface, fg: theme.primary, border: 'transparent' };
  }
}

type FieldProps = TextInputProps & { label: string; hint?: string; error?: string | null; secure?: boolean };

export type TextInputRef = ComponentRef<typeof TextInput>;

export const Field = forwardRef<TextInputRef, FieldProps>(function Field(
  { label, hint, error, secure, style, ...rest },
  ref,
) {
  const theme = useTheme();
  const { t } = useI18n();
  const [hidden, setHidden] = useState(true);
  return (
    <View style={{ gap: Spacing.xs }}>
      <Text variant="smallStrong">{label}</Text>
      <View style={[styles.inputWrap, { borderColor: error ? theme.danger : theme.line, backgroundColor: theme.surface }]}>
        <TextInput
          ref={ref}
          placeholderTextColor={theme.textFaint}
          secureTextEntry={secure && hidden}
          style={[styles.input, { color: theme.text }, style]}
          {...rest}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={8} accessibilityRole="button">
            <Text variant="smallStrong" tone="primary">
              {hidden ? t('show') : t('hide')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="small" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="textDim">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const base = [styles.card, { backgroundColor: theme.surface, borderColor: theme.line }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && { backgroundColor: theme.surfaceStrong }]}>
      {children}
    </Pressable>
  );
}

export function Pill({ label, fg, bg }: { label: string; fg: string; bg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <RNText style={[styles.pillLabel, { color: fg }]}>{label}</RNText>
    </View>
  );
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const theme = useTheme();
  const { t } = useI18n();
  const map = {
    in_stock: { fg: theme.inStock, bg: theme.inStockSoft },
    low_stock: { fg: theme.lowStock, bg: theme.lowStockSoft },
    unavailable: { fg: theme.unavailable, bg: theme.unavailableSoft },
  } as const;
  return <Pill label={t(status)} {...map[status]} />;
}

export function ReservationBadge({ status }: { status: ReservationStatus }) {
  const theme = useTheme();
  const { t } = useI18n();
  const map: Record<ReservationStatus, { fg: string; bg: string }> = {
    requested: { fg: theme.info, bg: theme.infoSoft },
    confirmed: { fg: theme.inStock, bg: theme.inStockSoft },
    collected: { fg: theme.unavailable, bg: theme.unavailableSoft },
    declined: { fg: theme.danger, bg: theme.dangerSoft },
    cancelled: { fg: theme.unavailable, bg: theme.unavailableSoft },
    expired: { fg: theme.lowStock, bg: theme.lowStockSoft },
  };
  return <Pill label={t(`st_${status}`)} {...map[status]} />;
}

export function Notice({ text, tone = 'info' }: { text: string; tone?: 'info' | 'danger' | 'warning' }) {
  const theme = useTheme();
  const colors = {
    info: { fg: theme.text, bg: theme.infoSoft },
    danger: { fg: theme.danger, bg: theme.dangerSoft },
    warning: { fg: theme.text, bg: theme.lowStockSoft },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: colors.bg }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <RNText style={[textStyles.small, { color: colors.fg }]}>{text}</RNText>
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={theme.primary} size="large" />
      {label ? (
        <Text variant="small" tone="textDim">
          {label}
        </Text>
      ) : null}
    </View>
  );
}

/** A full-area message with an optional action (empty list, error, signed out). */
export function EmptyState({
  title,
  text,
  action,
  onAction,
}: {
  title?: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.center}>
      {title ? (
        <Text variant="heading" style={{ textAlign: 'center' }}>
          {title}
        </Text>
      ) : null}
      <Text tone="textDim" style={{ textAlign: 'center' }}>
        {text}
      </Text>
      {action && onAction ? <Button label={action} onPress={onAction} style={{ alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text variant="small" tone="textDim" style={{ flexShrink: 0 }}>
        {label}
      </Text>
      {typeof value === 'string' ? (
        <Text variant="smallStrong" style={{ flex: 1, textAlign: 'right' }}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

export function Divider() {
  const theme = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.line }} />;
}

/** Choice between a few options (sort order, language). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.surface, borderColor: theme.line }]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && { backgroundColor: theme.background, borderColor: theme.line }]}>
            <RNText
              numberOfLines={1}
              style={[textStyles.smallStrong, { color: selected ? theme.text : theme.textDim }]}>
              {o.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: { minHeight: 40, paddingHorizontal: Spacing.lg },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  input: { flex: 1, minHeight: 50, fontSize: 16 },
  card: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillLabel: { fontSize: 12, fontWeight: '700' },
  notice: { borderRadius: Radius.md, padding: Spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: Spacing.lg, paddingVertical: 6 },
  segmented: { flexDirection: 'row', borderRadius: Radius.md, borderWidth: 1, padding: 3, gap: 3 },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
