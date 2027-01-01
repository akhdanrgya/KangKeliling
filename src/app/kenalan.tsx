import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, ErrorText, Field, FormScreen, Txt } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import type { User } from '@/lib/types';
import { useSession } from '@/state/session';

export default function Introduction() {
  const { user, setUser } = useSession();
  const [name, setName] = useState(user?.name ?? '');
  const [sells, setSells] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return setError('Tulis namamu dulu.');
    setBusy(true);
    try {
      setUser(await api<User>('PATCH', '/me', { name }));
      if (sells) router.replace('/lapak');
      else router.dismissTo('/');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <Txt as="title" accessibilityRole="header">
        Kenalan dulu
      </Txt>
      <Field label="Nama panggilan" value={name} onChangeText={setName} autoComplete="name" maxLength={60} />
      <View style={{ gap: 8 }}>
        <Txt as="bold">Di sini kamu mau apa?</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Choice label="Jajan" selected={!sells} onPress={() => setSells(false)} />
          <Choice label="Jualan keliling" selected={sells} onPress={() => setSells(true)} />
        </View>
        <Txt as="small">Kalau nanti mau jualan, lapak bisa dibuka dari tab Akun.</Txt>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button label={sells ? 'Lanjut buka lapak' : 'Mulai cari jajanan'} onPress={submit} busy={busy} />
    </FormScreen>
  );
}
