import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { Syne_700Bold } from '@expo-google-fonts/syne/700Bold';
import { Syne_800ExtraBold } from '@expo-google-fonts/syne/800ExtraBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Colors } from '@/constants/theme';
import { I18nProvider, useI18n } from '@/i18n';
import { configurePush, useNotificationTaps, usePushRegistration } from '@/lib/push';

SplashScreen.preventAutoHideAsync();
configurePush();

function Navigator() {
  const { status, user } = useAuth();
  const { t, language } = useI18n();
  const router = useRouter();
  // A font that fails to load falls back to the system font: never block the app.
  const [fontsLoaded, fontError] = useFonts({ Syne_700Bold, Syne_800ExtraBold, Poppins_700Bold });
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Reservation updates by push: keep this phone registered while a patient
  // is signed in, and open the reservation of a tapped notification.
  const patient = status === 'signed_in' && user?.account_type === 'patient' && !user.phone_verification_pending;
  usePushRegistration(patient, language, t('push_channel'));
  const openReservation = useCallback(
    (reference: string) => router.push({ pathname: '/reservation/[reference]', params: { reference } }),
    [router],
  );
  useNotificationTaps(ready, openReservation);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.primary, background: colors.background, card: colors.background, text: colors.text, border: colors.line },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { color: colors.text }, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="medicine/[productId]" options={{ title: t('results_title') }} />
        <Stack.Screen name="pharmacy/[locationId]" options={{ title: t('pharmacy_title') }} />
        <Stack.Screen name="reservation/[reference]" options={{ title: t('res_reference') }} />
        <Stack.Screen name="reserve" options={{ title: t('reserve_title'), presentation: 'modal' }} />
        <Stack.Screen name="sign-in" options={{ title: t('signin'), presentation: 'modal' }} />
        <Stack.Screen name="register" options={{ title: t('register'), presentation: 'modal' }} />
        <Stack.Screen name="verify-phone" options={{ title: t('verify_title'), presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <I18nProvider>
      <AuthProvider>
        <Navigator />
      </AuthProvider>
    </I18nProvider>
  );
}
