/** Account: sign in or create an account, the patient's details, language. */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { BrandHeader } from '@/components/brand';
import { TabScreen } from '@/components/screen';
import { Button, Card, Divider, Notice, Row, Segmented, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { LANGUAGES, type Language } from '@/i18n/strings';
import { API_BASE_URL } from '@/lib/config';
import { pushPermission, registerForPush, type PushPermission } from '@/lib/push';

export default function AccountScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t, language, setLanguage } = useI18n();
  const { status, user, sessionEnded, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandHeader />
        <Text variant="title">{t('account_title')}</Text>

        {status === 'signed_in' && user ? (
          <>
            <Card>
              <Text variant="heading">{user.name}</Text>
              <Text variant="small" tone="textDim">
                {user.email}
              </Text>
              <Divider />
              <Row
                label={t('phone')}
                value={
                  <View style={{ alignItems: 'flex-end', flex: 1 }}>
                    <Text variant="smallStrong">{user.phone ?? '—'}</Text>
                    {user.phone ? (
                      <Text variant="caption" style={{ color: user.phone_verified ? theme.inStock : theme.lowStock }}>
                        {user.phone_verified ? t('phone_verified') : t('phone_unverified')}
                      </Text>
                    ) : null}
                  </View>
                }
              />
              {!user.phone_verified && (user.phone_verification_pending || user.phone_verification_available) ? (
                <Button label={t('verify_now')} variant="secondary" compact onPress={() => router.push('/verify-phone')} />
              ) : null}
            </Card>
            {user.account_type !== 'patient' ? <Notice tone="warning" text={t('err_wrong_account')} /> : null}
            {user.account_type === 'patient' ? <PushSettings /> : null}
            <Button
              label={t('signout')}
              variant="secondary"
              loading={signingOut}
              onPress={async () => {
                setSigningOut(true);
                await signOut();
                setSigningOut(false);
              }}
            />
          </>
        ) : status === 'signed_out' ? (
          <>
            {sessionEnded ? <Notice tone="warning" text={t('err_session')} /> : null}
            <Text tone="textDim">{t('account_guest')}</Text>
            <Button label={t('signin')} onPress={() => router.push('/sign-in')} />
            <Button label={t('register')} variant="secondary" onPress={() => router.push('/register')} />
          </>
        ) : null}

        <View style={{ gap: Spacing.sm, marginTop: Spacing.md }}>
          <Text variant="smallStrong">{t('language')}</Text>
          <Segmented<Language>
            value={language}
            onChange={setLanguage}
            options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
          />
        </View>

        <Text variant="caption" tone="textFaint" style={{ marginTop: Spacing.xl }}>
          {t('about_server')}: {API_BASE_URL.replace(/^https?:\/\//, '')}
        </Text>
      </ScrollView>
    </TabScreen>
  );
}

/** Reservation updates by push: on, off (with a way to turn them on), or not
 * available (Expo Go on Android, a simulator, a build without a project id). */
function PushSettings() {
  const theme = useTheme();
  const { t, language } = useI18n();
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [busy, setBusy] = useState(false);

  const check = useCallback(() => {
    pushPermission().then(setPermission);
  }, []);
  useFocusEffect(check);
  // Back from the phone's settings, where they may have been turned on.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      registerForPush({ ask: false, language, channelName: t('push_channel') }).then(setPermission);
    });
    return () => sub.remove();
  }, [language, t]);

  const enable = async () => {
    setBusy(true);
    setPermission(await registerForPush({ ask: true, language, channelName: t('push_channel') }));
    setBusy(false);
  };

  if (permission === null) return null;
  const on = permission === 'granted';
  return (
    <Card>
      <Row
        label={t('push_title')}
        value={
          <Text variant="smallStrong" style={{ color: on ? theme.inStock : theme.textDim }}>
            {permission === 'unsupported' ? '—' : on ? t('push_on') : t('push_off')}
          </Text>
        }
      />
      <Text variant="caption" tone="textDim">
        {permission === 'unsupported' ? t('push_unsupported') : permission === 'denied' ? t('push_denied') : t('push_hint')}
      </Text>
      {permission === 'undetermined' ? (
        <Button label={t('push_enable')} variant="secondary" compact loading={busy} onPress={enable} />
      ) : permission === 'denied' ? (
        <Button label={t('push_settings')} variant="secondary" compact onPress={() => Linking.openSettings()} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl * 3, gap: Spacing.lg },
});
