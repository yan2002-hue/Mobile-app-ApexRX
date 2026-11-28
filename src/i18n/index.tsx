import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { Keys, read, write } from '@/lib/storage';

import { STRINGS, type Language, type StringKey } from './strings';

type Vars = Record<string, string | number>;
type I18n = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: StringKey, vars?: Vars) => string;
  /** A date and time, e.g. "28 Nov, 14:30". */
  formatDateTime: (iso: string) => string;
  /** "5 min ago", "2 h ago"... */
  formatAgo: (iso: string) => string;
  formatMoney: (amount: string | number, currency: string) => string;
};

function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'fr' || code === 'rw' ? code : 'en';
}

const intlLocale: Record<Language, string> = { en: 'en-GB', fr: 'fr-FR', rw: 'rw-RW' };

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(deviceLanguage);

  useEffect(() => {
    read(Keys.language).then((saved) => {
      if (saved && saved in STRINGS) setLanguageState(saved as Language);
    });
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    write(Keys.language, next);
  }, []);

  const value = useMemo<I18n>(() => {
    const table = STRINGS[language];
    const t = (key: StringKey, vars?: Vars) => {
      let text: string = table[key] ?? STRINGS.en[key] ?? key;
      for (const [name, v] of Object.entries(vars ?? {})) text = text.split(`{${name}}`).join(String(v));
      return text;
    };
    const locale = intlLocale[language];
    const safe = (fn: () => string, fallback: string) => {
      try {
        return fn();
      } catch {
        return fallback;
      }
    };
    return {
      language,
      setLanguage,
      t,
      formatDateTime: (iso) =>
        safe(
          () =>
            new Date(iso).toLocaleString(locale, {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
          new Date(iso).toISOString().slice(0, 16).replace('T', ' '),
        ),
      formatAgo: (iso) => {
        const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
        if (minutes < 1) return t('just_now');
        if (minutes < 60) return t('minutes_ago', { n: minutes });
        const hours = Math.round(minutes / 60);
        if (hours < 24) return t('hours_ago', { n: hours });
        return t('days_ago', { n: Math.round(hours / 24) });
      },
      formatMoney: (amount, currency) => {
        const n = Number(amount);
        const digits = Number.isInteger(n) ? 0 : 2;
        const text = safe(
          () => n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: 2 }),
          n.toFixed(digits),
        );
        return `${text} ${currency}`;
      },
    };
  }, [language, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n outside I18nProvider');
  return value;
}
