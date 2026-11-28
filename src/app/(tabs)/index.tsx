/**
 * Home, modelled on the website's homepage (frontend/index.html): the Kigali
 * hero with the medicine search card, the "Own a pharmacy?" pill, the
 * "Healthy Communities" band and the footer with partners and social links.
 *
 * Searching works as on the website: matches appear in the card as you type;
 * picking one opens the pharmacies that report it.
 */
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { BrandMark } from '@/components/brand';
import { INK, KigaliHero } from '@/components/home/kigali-hero';
import { CtaBand, openSite, SiteFooter } from '@/components/home/site-sections';
import { Colors, Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { LANGUAGES } from '@/i18n/strings';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { medicineLabel } from '@/lib/format';
import type { MedicineMatch } from '@/lib/types';

const DEBOUNCE_MS = 300;
const MAX_ROWS = 8;
const TRY = ['Paracetamol', 'Amoxicillin'];
// The search card is light on the navy hero, as on the website, in both themes.
const CARD = Colors.light;
// "Kigali." in the website's Rwanda gradient (blue, yellow, green).
const ACCENT = ['#00A1DE', '#4FB4A8', '#A8C46F', '#FAD201', '#C9D53A', '#7ED36A', '#3ad07f'];

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, language, setLanguage } = useI18n();
  const router = useRouter();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState('');
  // Results and failures remember the query they answer, so what is shown
  // (and whether we are still loading) follows from the current query.
  const [found, setFound] = useState<{ q: string; items: MedicineMatch[]; total: number } | null>(null);
  const [failure, setFailure] = useState<{ q: string; error: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A tap on Search or a suggestion chip searches at once, without the typing delay.
  const [immediate, setNoDelay] = useState(false);

  const q = query.trim();
  const current = q.length >= 2 && found?.q === q ? found : null;
  const error = failure?.q === q ? failure.error : null;
  const loading = q.length >= 2 && !current && !error;

  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        api
          .searchMedicines(q, controller.signal)
          .then((page) => {
            setFound({ q, items: page.items, total: page.total });
            setFailure(null);
          })
          .catch((e) => {
            if (e?.name !== 'AbortError') setFailure({ q, error: e });
          });
      },
      immediate ? 0 : DEBOUNCE_MS,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, attempt, immediate]);

  // The hero is navy: light status bar while this tab is shown.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('auto');
    }, []),
  );

  const open = (m: MedicineMatch) => {
    Keyboard.dismiss();
    router.push({ pathname: '/medicine/[productId]', params: { productId: String(m.product_id), name: medicineLabel(m) } });
  };

  const submit = () => {
    if (q.length < 2) {
      input.current?.focus();
      return;
    }
    if (current?.items.length === 1) {
      open(current.items[0]);
      return;
    }
    Keyboard.dismiss();
    setNoDelay(true);
    setAttempt((n) => n + 1);
  };

  const type = (text: string) => {
    setNoDelay(false);
    setQuery(text);
  };

  const findMedicine = () => {
    scroll.current?.scrollTo({ y: 0, animated: true });
    setTimeout(() => input.current?.focus(), 350);
  };

  return (
    <ScrollView
      ref={scroll}
      style={{ backgroundColor: theme.background }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentInsetAdjustmentBehavior="never">
      {/* Navy above the hero when pulling down. */}
      <View style={styles.overscroll} />
      <KigaliHero waveColor={theme.background}>
        <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
          <View style={styles.brand} accessibilityRole="header" accessibilityLabel="ApexRX_Smart">
            <BrandMark size={34} variant="dark" />
            <Text style={styles.brandName}>ApexRX_Smart</Text>
          </View>
          <View style={styles.lang} accessibilityRole="tablist">
            {LANGUAGES.map((l) => {
              const selected = l.code === language;
              return (
                <Pressable
                  key={l.code}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={l.label}
                  onPress={() => setLanguage(l.code)}
                  style={[styles.langItem, selected && styles.langItemOn]}>
                  <Text style={[styles.langText, selected && { color: INK }]}>{l.code.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.heroInner}>
          <View style={styles.badge}>
            <LiveDot />
            <Text style={styles.badgeText}>{t('hero_live')}</Text>
          </View>

          <Text style={styles.title} accessibilityRole="header">
            {t('h1_pre')}{' '}
            {t('h1_accent')
              .split('')
              .map((ch, i, all) => (
                <Text key={i} style={{ color: ACCENT[Math.round((i / Math.max(1, all.length - 1)) * (ACCENT.length - 1))] }}>
                  {ch}
                </Text>
              ))}
          </Text>
          <Text style={styles.lede}>{t('hero_lede')}</Text>

          <View style={styles.card}>
            <View style={styles.searchRow}>
              <Svg width={18} height={18} viewBox="0 0 24 24" style={{ marginLeft: 6 }}>
                <Circle cx={10.5} cy={10.5} r={6.5} stroke={CARD.textFaint} strokeWidth={2.2} fill="none" />
                <Path d="M15.5 15.5 21 21" stroke={CARD.textFaint} strokeWidth={2.2} strokeLinecap="round" />
              </Svg>
              <TextInput
                ref={input}
                value={query}
                onChangeText={type}
                onSubmitEditing={submit}
                placeholder={t('search_ph')}
                placeholderTextColor={CARD.textFaint}
                style={styles.input}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel={t('search_ph')}
              />
              <Pressable
                accessibilityRole="button"
                onPress={submit}
                style={({ pressed }) => [styles.searchBtn, pressed && { backgroundColor: CARD.primaryPressed }]}>
                <Text style={styles.searchBtnText}>{t('hero_search_btn')}</Text>
              </Pressable>
            </View>

            {q.length === 1 ? <Text style={styles.cardNote}>{t('search_min')}</Text> : null}

            {q.length < 2 ? (
              <View style={styles.tryRow}>
                <Text style={styles.tryLabel}>{t('hero_try')}</Text>
                {TRY.map((name) => (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    onPress={() => {
                      setNoDelay(true);
                      setQuery(name);
                    }}
                    style={({ pressed }) => [styles.chip, pressed && { backgroundColor: CARD.surfaceStrong }]}>
                    <Text style={styles.chipText}>{name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : loading ? (
              <View style={styles.cardState}>
                <ActivityIndicator color={CARD.primary} />
              </View>
            ) : error ? (
              <View style={styles.cardState}>
                <Text style={[styles.cardNote, { color: CARD.danger }]}>{errorMessage(error, t)}</Text>
                <Pressable onPress={() => setAttempt((n) => n + 1)} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.retry}>{t('retry')}</Text>
                </Pressable>
              </View>
            ) : current && current.items.length === 0 ? (
              <Text style={[styles.cardNote, styles.cardState]}>{t('search_none', { q })}</Text>
            ) : current ? (
              <View style={styles.results}>
                {current.items.slice(0, MAX_ROWS).map((m, i) => (
                  <ResultRow key={m.product_id} item={m} first={i === 0} onPress={() => open(m)} />
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.pharmPill}>
            <Text style={styles.pharmQ}>{t('hero_pharm_q')}</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => openSite('pharmacies.html')}
              style={({ pressed }) => [styles.pharmBtn, pressed && { backgroundColor: CARD.primaryPressed }]}>
              <Text style={styles.pharmBtnText}>{t('hero_pharm_cta')}</Text>
            </Pressable>
          </View>
        </View>
      </KigaliHero>

      <CtaBand onFindMedicine={findMedicine} />
      <SiteFooter bottomInset={insets.bottom + 72} />
    </ScrollView>
  );
}

function ResultRow({ item, first, onPress }: { item: MedicineMatch; first: boolean; onPress: () => void }) {
  const { t } = useI18n();
  const n = item.available_pharmacy_count;
  const meta = [item.drug_name !== item.product_name ? item.drug_name : null, item.dosage_form, item.pack_size]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.rowBorder, pressed && { backgroundColor: 'rgba(26,148,88,0.06)' }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowName}>{medicineLabel(item)}</Text>
        {meta ? <Text style={styles.rowMeta}>{meta}</Text> : null}
      </View>
      <View style={[styles.stock, n > 0 ? styles.stockIn : styles.stockOut]}>
        <Text style={[styles.stockText, { color: n > 0 ? CARD.primary : CARD.textFaint }]}>
          {n === 0 ? '0' : n === 1 ? t('search_pharmacies_1') : t('search_pharmacies_n', { n })}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function LiveDot() {
  return (
    <View style={styles.liveWrap}>
      <View style={styles.liveHalo} />
      <View style={styles.liveDot} />
    </View>
  );
}

const styles = StyleSheet.create({
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: INK },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandName: { fontFamily: Fonts.brand, fontSize: 18, color: '#ffffff' },
  lang: {
    flexDirection: 'row',
    padding: 3,
    gap: 2,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  langItem: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: Radius.pill },
  langItemOn: { backgroundColor: '#ffffff' },
  langText: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' },

  heroInner: { paddingHorizontal: Spacing.lg, paddingTop: 40, alignItems: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    marginBottom: 22,
  },
  badgeText: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
  liveWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  liveHalo: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(58,208,127,0.3)' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3ad07f' },
  title: {
    fontFamily: Fonts.display,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -0.8,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 16,
  },
  lede: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 520,
    marginBottom: 26,
  },

  card: {
    alignSelf: 'stretch',
    maxWidth: 640,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 12,
    shadowColor: '#050a1e',
    shadowOpacity: 0.35,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 14,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CARD.surface,
    borderRadius: 14,
    padding: 5,
  },
  input: { flex: 1, minWidth: 0, fontSize: 15, color: CARD.text, paddingVertical: 10 },
  searchBtn: {
    backgroundColor: CARD.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  searchBtnText: { color: '#ffffff', fontSize: 14.5, fontWeight: '600' },
  cardNote: { color: CARD.textFaint, fontSize: 13, textAlign: 'center', marginTop: 10 },
  cardState: { alignItems: 'center', paddingVertical: 14, gap: 6 },
  retry: { color: CARD.primary, fontSize: 14, fontWeight: '700' },
  tryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tryLabel: { color: CARD.textFaint, fontSize: 12.5 },
  chip: {
    backgroundColor: CARD.surface,
    borderWidth: 1,
    borderColor: CARD.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { color: CARD.textDim, fontSize: 12.5 },
  results: { marginTop: 10, borderRadius: 12, borderWidth: 1, borderColor: CARD.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: CARD.line },
  rowName: { color: CARD.text, fontSize: 14, fontWeight: '600' },
  rowMeta: { color: CARD.textFaint, fontSize: 12 },
  stock: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3, maxWidth: 140 },
  stockIn: { backgroundColor: 'rgba(26,148,88,0.12)' },
  stockOut: { backgroundColor: CARD.surface },
  stockText: { fontSize: 11.5, fontWeight: '700' },
  chevron: { color: CARD.textFaint, fontSize: 20, lineHeight: 22 },

  pharmPill: {
    alignItems: 'center',
    gap: 10,
    marginTop: 26,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  pharmQ: { color: 'rgba(255,255,255,0.9)', fontSize: 14 },
  pharmBtn: { backgroundColor: CARD.primary, borderRadius: Radius.pill, paddingHorizontal: 16, paddingVertical: 9 },
  pharmBtnText: { color: '#ffffff', fontSize: 13.5, fontWeight: '600' },
});
