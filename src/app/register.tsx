/** Create a patient account (a modal), then sign in. The mobile number is used
 * for reservations and verified by SMS code when the server requires it. */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ScrollScreen } from '@/components/screen';
import { Button, Field, Notice } from '@/components/ui';
import { useI18n } from '@/i18n';
import { ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

type Errors = Partial<Record<'name' | 'email' | 'phone' | 'password' | 'form', string>>;

export default function RegisterScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const submit = async () => {
    const found: Errors = {};
    if (!name.trim()) found.name = t('err_name');
    if (!email.trim()) found.email = t('err_credentials');
    if (!phone.trim()) found.phone = t('err_phone');
    if (password.length < 8) found.password = t('err_password');
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const me = await register({ name, email, phone, password });
      router.back();
      if (me.phone_verification_pending || me.phone_verification_available) router.push('/verify-phone');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setErrors({ email: t('err_email_taken') });
      else if (e instanceof ApiError && e.code === 'invalid_phone') setErrors({ phone: e.message });
      else setErrors({ form: errorMessage(e, t) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollScreen>
        <Field label={t('name')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" error={errors.name} />
        <Field
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          error={errors.email}
        />
        <Field
          label={t('phone')}
          hint={t('phone_hint')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          error={errors.phone}
        />
        <Field
          label={t('password')}
          hint={t('password_hint')}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.password}
        />
        {errors.form ? <Notice tone="danger" text={errors.form} /> : null}
        {errors.email === t('err_email_taken') ? (
          <Button label={t('have_account')} variant="secondary" onPress={() => router.replace('/sign-in')} />
        ) : null}
        <Button label={t('register')} onPress={submit} loading={busy} />
        <Button label={t('have_account')} variant="ghost" onPress={() => router.replace('/sign-in')} />
      </ScrollScreen>
    </KeyboardAvoidingView>
  );
}
