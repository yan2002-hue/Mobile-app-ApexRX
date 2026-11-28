/**
 * The website's call-to-action band and footer (frontend/index.html,
 * js/site-layout.js): partners, social links, quick links to the website.
 */
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BrandMark } from '@/components/brand';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { SITE_URL } from '@/lib/config';

import { INK } from './kigali-hero';

const GREEN = '#1a9458';
const RW = { blue: '#00A1DE', yellow: '#FAD201', green: '#20603D' };
const MAP = require('@/assets/site/kigali-map.jpg');

export function openSite(path: string) {
  return WebBrowser.openBrowserAsync(`${SITE_URL}/${path}`, { controlsColor: GREEN, toolbarColor: INK });
}

/** "Healthy Communities. Brighter Tomorrow." band, over the map of Kigali. */
export function CtaBand({ onFindMedicine }: { onFindMedicine: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.ctaWrap}>
      <View style={styles.cta}>
        <Image source={MAP} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,26,61,0.86)' }]} />
        <View style={styles.stripe}>
          <View style={{ flex: 2, backgroundColor: RW.blue }} />
          <View style={{ flex: 1, backgroundColor: RW.yellow }} />
          <View style={{ flex: 1, backgroundColor: RW.green }} />
        </View>
        <Text style={styles.ctaTitle}>{t('cta_h2')}</Text>
        <Text style={styles.ctaText}>{t('cta_p')}</Text>
        <View style={styles.ctaActions}>
          <PillButton label={t('cta_search')} onPress={onFindMedicine} />
          <PillButton label={t('hero_pharm_cta')} ghost onPress={() => openSite('pharmacies.html')} />
        </View>
      </View>
    </View>
  );
}

export function PillButton({ label, onPress, ghost = false }: { label: string; onPress: () => void; ghost?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        ghost ? styles.pillGhost : { backgroundColor: pressed ? '#157a48' : GREEN },
        ghost && pressed && { backgroundColor: 'rgba(255,255,255,0.12)' },
      ]}>
      <Text style={styles.pillLabel}>{label}</Text>
    </Pressable>
  );
}

const PARTNERS = [
  {
    name: 'AIMS Rwanda, African Institute for Mathematical Sciences',
    url: 'https://aims.ac.rw/',
    logo: require('@/assets/site/partner-aims.png'),
    aspect: 610 / 160,
  },
  {
    name: 'Mastercard Foundation',
    url: 'https://mastercardfdn.org/en/',
    logo: require('@/assets/site/partner-mastercard.png'),
    aspect: 166 / 160,
  },
];

const SOCIAL = [
  {
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/company/136934009/',
    d: 'M5.2 7.6a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM3.4 9.2H7V21H3.4V9.2Zm5.9 0h3.5v1.6h.1a3.8 3.8 0 0 1 3.4-1.9c3.7 0 4.4 2.4 4.4 5.5V21h-3.6v-5.8c0-1.4 0-3.2-2-3.2s-2.2 1.5-2.2 3.1V21H9.3V9.2Z',
  },
  {
    name: 'X',
    url: 'https://x.com/Apexrxsmar1ogc',
    d: 'M18.9 2H22l-6.8 7.8L23.2 22H17l-4.9-7.4L5.6 22H2.4l8.2-9.5L2.9 2h6.3l4.5 6.8L18.9 2ZM17.8 20h1.7L8.1 4H6.3l11.5 16Z',
  },
  {
    name: 'YouTube',
    url: 'https://www.youtube.com/channel/UCS3w0RILCJPdfTgQaqm1AwQ',
    d: 'M22 7.1a3 3 0 0 0-2.1-2.2C18 4.4 12 4.4 12 4.4s-6 0-7.9.5A3 3 0 0 0 2 7.1a31 31 0 0 0-.5 4.9 31 31 0 0 0 .5 4.9A3 3 0 0 0 4.1 19c1.9.6 7.9.6 7.9.6s6 0 7.9-.6a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.9 31 31 0 0 0-.5-4.9ZM9.8 15.4V8.6l5.7 3.4-5.7 3.4Z',
  },
];

const LINKS: { title: StringKey; items: [StringKey, string][] }[] = [
  {
    title: 'f_product',
    items: [
      ['nav_pharmacies', 'pharmacies.html'],
      ['nav_suppliers', 'suppliers.html'],
      ['nav_how', 'how-it-works.html'],
    ],
  },
  { title: 'f_company', items: [['f_about', 'about.html']] },
  {
    title: 'f_legal',
    items: [
      ['f_privacy', 'legal.html#privacy'],
      ['f_terms', 'legal.html#terms'],
    ],
  },
];

export function SiteFooter({ bottomInset }: { bottomInset: number }) {
  const { t } = useI18n();
  return (
    <View style={[styles.footer, { paddingBottom: Spacing.xxl + bottomInset }]}>
      <View style={styles.brandRow}>
        <BrandMark size={44} variant="dark" />
        <Text style={styles.brandName}>ApexRX_Smart</Text>
      </View>
      <Text style={styles.footerTag}>{t('footer_tag')}</Text>

      <View style={styles.rule} />
      <Text style={styles.label}>{t('partners_label')}</Text>
      <View style={styles.partners}>
        {PARTNERS.map((p) => (
          <Pressable
            key={p.url}
            accessibilityRole="link"
            accessibilityLabel={p.name}
            onPress={() => WebBrowser.openBrowserAsync(p.url)}
            style={({ pressed }) => [styles.partner, pressed && { opacity: 0.8 }]}>
            <Image source={p.logo} style={{ height: 36, width: 36 * p.aspect }} contentFit="contain" accessible={false} />
          </Pressable>
        ))}
      </View>

      <View style={styles.rule} />
      <Text style={styles.label}>{t('f_social')}</Text>
      <View style={styles.socialRow}>
        {SOCIAL.map((s) => (
          <Pressable
            key={s.name}
            accessibilityRole="link"
            accessibilityLabel={s.name}
            onPress={() => Linking.openURL(s.url)}
            style={({ pressed }) => [styles.social, pressed && { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d={s.d} fill="#ffffff" />
            </Svg>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(SOCIAL[0].url)} hitSlop={6}>
        <Text style={styles.connect}>{t('footer_connect')}</Text>
      </Pressable>

      <View style={styles.rule} />
      <Text style={styles.label}>{t('f_quicklinks')}</Text>
      <View style={styles.linkCols}>
        {LINKS.map((col) => (
          <View key={col.title} style={styles.linkCol}>
            <Text style={styles.colTitle}>{t(col.title)}</Text>
            {col.items.map(([label, path]) => (
              <Pressable key={path} accessibilityRole="link" onPress={() => openSite(path)} hitSlop={4}>
                {({ pressed }) => <Text style={[styles.link, pressed && { color: '#ffffff' }]}>{t(label)}</Text>}
              </Pressable>
            ))}
          </View>
        ))}
      </View>

      <View style={styles.rule} />
      <Text style={styles.rights}>{t('f_rights')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ctaWrap: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xl, paddingBottom: Spacing.xxl },
  cta: {
    borderRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: Spacing.xl,
    paddingTop: 44,
    paddingBottom: 36,
    alignItems: 'center',
    backgroundColor: INK,
  },
  stripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 5, flexDirection: 'row' },
  ctaTitle: {
    fontFamily: Fonts.display,
    fontSize: 27,
    lineHeight: 32,
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  ctaText: { color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 10, marginBottom: 22, textAlign: 'center' },
  ctaActions: { gap: 10, alignSelf: 'stretch' },
  pill: { minHeight: 48, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  pillGhost: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' },
  pillLabel: { color: '#ffffff', fontSize: 15, fontWeight: '700' },

  footer: { backgroundColor: INK, paddingHorizontal: Spacing.xl, paddingTop: 44, gap: Spacing.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { fontFamily: Fonts.brand, fontSize: 22, color: '#ffffff' },
  footerTag: { color: 'rgba(255,255,255,0.72)', fontSize: 14, lineHeight: 21 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.14)', marginVertical: Spacing.sm },
  label: { color: '#9faec5', fontSize: 11, fontWeight: '700', letterSpacing: 1.3, textTransform: 'uppercase' },
  partners: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  partner: { backgroundColor: '#ffffff', borderRadius: 8, height: 54, paddingHorizontal: 13, justifyContent: 'center' },
  socialRow: { flexDirection: 'row', gap: 10 },
  social: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  connect: { color: '#3ad07f', fontSize: 14, fontWeight: '600' },
  linkCols: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.lg, columnGap: Spacing.xl },
  linkCol: { minWidth: 130, gap: 8 },
  colTitle: { color: '#ffffff', fontSize: 14, fontWeight: '700', marginBottom: 2 },
  link: { color: 'rgba(255,255,255,0.68)', fontSize: 14, paddingVertical: 2 },
  rights: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
});
