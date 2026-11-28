/**
 * ApexRx colours, taken from the website (frontend/css/style.css), in light and
 * dark versions.
 */
import { useColorScheme } from 'react-native';

export const Colors = {
  light: {
    text: '#0f1a3d',
    textDim: 'rgba(15,26,61,0.68)',
    textFaint: 'rgba(15,26,61,0.48)',
    background: '#ffffff',
    surface: '#f1f5fb',
    surfaceStrong: '#e7eef8',
    line: 'rgba(15,26,61,0.12)',
    primary: '#1a9458',
    primaryPressed: '#157a48',
    onPrimary: '#ffffff',
    navy: '#1B2A5C',
    danger: '#c0392b',
    dangerSoft: '#fdecea',
    inStock: '#1a9458',
    inStockSoft: '#e3f4ea',
    lowStock: '#9a6400',
    lowStockSoft: '#fdf3e1',
    unavailable: '#6b7280',
    unavailableSoft: '#eef0f3',
    info: '#2a78d6',
    infoSoft: '#eaf2fd',
  },
  dark: {
    text: '#eef2fb',
    textDim: 'rgba(238,242,251,0.72)',
    textFaint: 'rgba(238,242,251,0.5)',
    background: '#0b1424',
    surface: '#142132',
    surfaceStrong: '#1c2c42',
    line: 'rgba(238,242,251,0.14)',
    primary: '#3ad07f',
    primaryPressed: '#2fb46c',
    onPrimary: '#06210f',
    navy: '#9fb4ff',
    danger: '#ff8a7a',
    dangerSoft: '#3a1c19',
    inStock: '#59dfab',
    inStockSoft: '#123a2f',
    lowStock: '#f2d694',
    lowStockSoft: '#3b2e12',
    unavailable: '#aab2bf',
    unavailableSoft: '#232f40',
    info: '#7fb6ff',
    infoSoft: '#162b47',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? Colors.dark : Colors.light;
}

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** The website's fonts (loaded in src/app/_layout.tsx): Syne for display
 * titles, Poppins for the ApexRX_Smart name. Body text uses the system font. */
export const Fonts = {
  display: 'Syne_700Bold',
  displayHeavy: 'Syne_800ExtraBold',
  brand: 'Poppins_700Bold',
} as const;
