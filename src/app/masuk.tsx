import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Button, ErrorText, Field, FormScreen, Txt } from '@/components/ui';
import { messageOf } from '@/lib/api';
import { useSession } from '@/state/session';

export default function SignIn() {
  const { enter } = useSession();
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Tulis email yang lengkap, misalnya nama@email.com.');
    if (password.length < 8) return setError('Kata sandi minimal 8 karakter.');
    setBusy(true);
    setError(null);
    try {
      const user = await enter(isNew ? '/auth/register' : '/auth/login', email, password);
      if (!user.name) router.replace('/kenalan');
      else if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <Txt as="title" accessibilityRole="header">
        {isNew ? 'Buat akun' : 'Masuk'}
      </Txt>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label="Kata sandi"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={isNew ? 'new-password' : 'current-password'}
        hint={isNew ? 'Minimal 8 karakter.' : undefined}
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
      <Button label={isNew ? 'Buat akun' : 'Masuk'} onPress={submit} busy={busy} />
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setIsNew(!isNew);
          setError(null);
        }}
        style={{ paddingVertical: 12, alignSelf: 'flex-start' }}>
        <Txt as="bold" style={{ textDecorationLine: 'underline' }}>
          {isNew ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Buat akun'}
        </Txt>
      </Pressable>
    </FormScreen>
  );
}
