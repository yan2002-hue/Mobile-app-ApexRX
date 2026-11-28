/** Verify the account's mobile number with a 6-digit SMS code (a modal).
 * The number can be corrected here first (PATCH /auth/me). */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ScrollScreen } from '@/components/screen';
import { Button, EmptyState, Field, Loading, Notice, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { PhoneStatus } from '@/lib/types';

export default function VerifyPhoneScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState<number>(0);
  const [now, setNow] = useState(() => Date.now());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'send' | 'verify' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [sandbox, setSandbox] = useState(false);

  const apply = useCallback((s: PhoneStatus) => {
    setStatus(s);
    setPhone(s.phone ?? '');
    setSandbox(s.sandbox);
    setChallenge(s.challenge_id);
    setResendAt(s.resend_available_at ? new Date(s.resend_available_at).getTime() : 0);
    setLoadError(null);
  }, []);

  const load = useCallback(async () => {
    try {
      apply(await api.phoneStatus());
    } catch (e) {
      setLoadError(e);
    }
  }, [apply]);

  useEffect(() => {
    api.phoneStatus().then(apply).catch(setLoadError);
  }, [apply]);

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  if (loadError) return <EmptyState text={errorMessage(loadError, t)} action={t('retry')} onAction={load} />;
  if (!status) return <Loading />;

  if (status.verified) {
    return (
      <EmptyState
        title={t('verify_done')}
        text={status.phone_masked ?? ''}
        action={t('close')}
        onAction={async () => {
          await refreshUser();
          router.back();
        }}
      />
    );
  }

  const send = async () => {
    setBusy('send');
    setError(null);
    try {
      const sent = await api.sendPhoneCode();
      setChallenge(sent.challenge_id);
      setSandbox(sent.sandbox);
      setResendAt(new Date(sent.resend_available_at).getTime());
      setNow(Date.now());
    } catch (e) {
      setError(errorMessage(e, t));
    } finally {
      setBusy(null);
    }
  };

  const verify = async () => {
    if (!challenge) return;
    setBusy('verify');
    setError(null);
    try {
      await api.verifyPhoneCode(challenge, code.replace(/\s/g, ''));
      await refreshUser();
      await load();
    } catch (e) {
      setError(errorMessage(e, t));
      if (e instanceof ApiError && ['code_expired', 'code_superseded', 'too_many_attempts', 'phone_changed', 'invalid_challenge'].includes(e.code ?? '')) {
        setChallenge(null);
        setCode('');
      }
    } finally {
      setBusy(null);
    }
  };

  const savePhone = async () => {
    setBusy('save');
    setError(null);
    try {
      await api.updateMe({ phone: phone.trim() });
      await refreshUser();
      setEditing(false);
      setCode('');
      await load();
    } catch (e) {
      setError(errorMessage(e, t));
    } finally {
      setBusy(null);
    }
  };

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollScreen>
        {editing || !status.phone ? (
          <>
            <Field
              label={t('phone')}
              hint={t('phone_hint')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
            />
            {error ? <Notice tone="danger" text={error} /> : null}
            <Button label={t('verify_save')} onPress={savePhone} loading={busy === 'save'} />
          </>
        ) : (
          <>
            <Text>{t('verify_lede', { phone: status.phone_masked ?? status.phone })}</Text>
            {sandbox ? <Notice tone="warning" text={t('verify_sandbox')} /> : null}
            {!status.sms_available ? <Notice tone="warning" text={t('verify_unavailable')} /> : null}

            {challenge ? (
              <>
                <Field
                  label={t('verify_code')}
                  value={code}
                  onChangeText={(v) => setCode(v.replace(/[^\d]/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  style={{ fontSize: 24, letterSpacing: 8 }}
                  returnKeyType="done"
                  onSubmitEditing={verify}
                />
                {error ? <Notice tone="danger" text={error} /> : null}
                <Button label={t('verify_submit')} onPress={verify} loading={busy === 'verify'} disabled={code.length !== 6} />
                <Button
                  label={wait > 0 ? t('verify_resend_in', { s: wait }) : t('verify_resend')}
                  variant="secondary"
                  onPress={send}
                  disabled={wait > 0}
                  loading={busy === 'send'}
                />
              </>
            ) : (
              <>
                {error ? <Notice tone="danger" text={error} /> : null}
                <Button label={t('verify_send')} onPress={send} loading={busy === 'send'} disabled={!status.sms_available} />
              </>
            )}
            <Button label={t('verify_change')} variant="ghost" onPress={() => setEditing(true)} />
          </>
        )}
        {!status.pending ? <Button label={t('verify_later')} variant="ghost" onPress={() => router.back()} /> : null}
      </ScrollScreen>
    </KeyboardAvoidingView>
  );
}
