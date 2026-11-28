/** Patient sign-in (a modal). Pharmacy, supplier and admin accounts are
 * refused by the server for this page (wrong_account_type). */
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ScrollScreen } from '@/components/screen';
import { Button, Field, Notice, type TextInputRef } from '@/components/ui';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/lib/errors';

export default function SignInScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputRef>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError(t('err_credentials'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const me = await signIn(email, password);
      router.back();
      if (me.phone_verification_pending) router.push('/verify-phone');
    } catch (e) {
      setError(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollScreen>
        <Field
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          label={t('password')}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {error ? <Notice tone="danger" text={error} /> : null}
        <Button label={t('signin')} onPress={submit} loading={busy} />
        <Button label={t('no_account')} variant="ghost" onPress={() => router.replace('/register')} />
      </ScrollScreen>
    </KeyboardAvoidingView>
  );
}
