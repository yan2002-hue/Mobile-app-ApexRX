/** Search: type a medicine, pick it, then see the pharmacies that have it. */
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BrandHeader } from '@/components/brand';
import { TabScreen } from '@/components/screen';
import { Card, Loading, Notice, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { medicineLabel } from '@/lib/format';
import type { MedicineMatch } from '@/lib/types';

const DEBOUNCE_MS = 300;

export default function SearchScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState('');
  // Results and failures remember the query they answer, so what is shown
  // (and whether we are still loading) follows from the current query.
  const [found, setFound] = useState<{ q: string; items: MedicineMatch[] } | null>(null);
  const [failure, setFailure] = useState<{ q: string; error: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const q = query.trim();
  const results = q.length >= 2 ? (found?.items ?? null) : null;
  const error = failure?.q === q ? failure.error : null;
  const loading = q.length >= 2 && found?.q !== q && !error;

  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .searchMedicines(q, controller.signal)
        .then((page) => {
          setFound({ q, items: page.items });
          setFailure(null);
        })
        .catch((e) => {
          if (e?.name !== 'AbortError') setFailure({ q, error: e });
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, attempt]);

  const open = (m: MedicineMatch) =>
    router.push({
      pathname: '/medicine/[productId]',
      params: { productId: String(m.product_id), name: medicineLabel(m) },
    });

  return (
    <TabScreen>
      <View style={styles.header}>
        <View style={{ marginBottom: Spacing.sm }}>
          <BrandHeader />
        </View>
        <Text variant="title">{t('search_title')}</Text>
        <Text tone="textDim">{t('search_lede')}</Text>
        <View style={[styles.searchBox, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('search_ph')}
            placeholderTextColor={theme.textFaint}
            style={[styles.searchInput, { color: theme.text }]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel={t('search_ph')}
          />
        </View>
      </View>

      {q.length < 2 ? (
        <View style={styles.body}>
          {q.length === 1 ? (
            <Text variant="small" tone="textDim">
              {t('search_min')}
            </Text>
          ) : null}
          <Card>
            <Text variant="heading">{t('search_hint_title')}</Text>
            {(['search_hint_1', 'search_hint_2', 'search_hint_3'] as const).map((key, i) => (
              <View key={key} style={styles.step}>
                <View style={[styles.stepNumber, { backgroundColor: theme.inStockSoft }]}>
                  <Text variant="smallStrong" style={{ color: theme.inStock }}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={{ flex: 1 }}>{t(key)}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : error && !results ? (
        <View style={styles.body}>
          <Notice tone="danger" text={errorMessage(error, t)} />
          <Pressable onPress={() => setAttempt((n) => n + 1)} accessibilityRole="button">
            <Text tone="primary" variant="bodyStrong">
              {t('retry')}
            </Text>
          </Pressable>
        </View>
      ) : results === null && loading ? (
        <Loading />
      ) : (
        <FlatList
          data={results ?? []}
          keyExtractor={(m) => String(m.product_id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            loading ? undefined : (
              <Text tone="textDim" style={{ textAlign: 'center', marginTop: Spacing.xl }}>
                {t('search_none', { q })}
              </Text>
            )
          }
          renderItem={({ item }) => (
            <Card onPress={() => open(item)}>
              <Text variant="bodyStrong">{medicineLabel(item)}</Text>
              {medicineDetails(item) ? (
                <Text variant="small" tone="textDim">
                  {medicineDetails(item)}
                </Text>
              ) : null}
              <Text
                variant="smallStrong"
                style={{ color: item.available_pharmacy_count > 0 ? theme.inStock : theme.textFaint }}>
                {item.available_pharmacy_count === 0
                  ? t('search_pharmacies_0')
                  : item.available_pharmacy_count === 1
                    ? t('search_pharmacies_1')
                    : t('search_pharmacies_n', { n: item.available_pharmacy_count })}
              </Text>
            </Card>
          )}
        />
      )}
    </TabScreen>
  );
}

function medicineDetails(m: MedicineMatch) {
  return [m.drug_name !== m.product_name ? m.drug_name : null, m.brand, m.dosage_form, m.pack_size]
    .filter(Boolean)
    .join(' · ');
}

const styles = StyleSheet.create({
  header: { padding: Spacing.lg, paddingBottom: Spacing.md, gap: Spacing.sm },
  searchBox: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, marginTop: Spacing.sm },
  searchInput: { minHeight: 52, fontSize: 16 },
  body: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl * 3, gap: Spacing.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.xs },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
