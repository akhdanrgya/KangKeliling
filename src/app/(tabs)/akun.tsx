import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ErrorText, Txt } from '@/components/ui';
import { messageOf } from '@/lib/api';
import { color, MAX_WIDTH } from '@/lib/theme';
import { useSession } from '@/state/session';
import { useVendors } from '@/state/vendors';

export default function Account() {
  const insets = useSafeAreaInsets();
  const { user, signOut, deleteAccount } = useSession();
  const { stopSelling } = useVendors();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <ScrollView style={{ backgroundColor: color.paper }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[s.top, { paddingTop: insets.top + 24 }]}>
        <View style={s.inner}>
          <Image source={require('@/assets/images/cart.png')} style={{ width: 64, height: 63 }} accessibilityIgnoresInvertColors alt="" />
          <Txt as="title" accessibilityRole="header" style={{ color: color.paper }}>
            {user ? `Halo, ${user.name ?? 'teman jajan'}` : 'Jajan tanpa akun juga bisa'}
          </Txt>
          <Txt style={{ color: '#C9D2E6' }}>
            {user ? user.email : 'Peta, rute, dan katalog terbuka untuk semua. Akun dipakai untuk berjualan dan memberi nilai.'}
          </Txt>
        </View>
      </View>
      <View style={[s.inner, { padding: 20 }]}>
        {user ? (
          <>
            {user.vendorId ? null : (
              <View style={{ gap: 8, marginBottom: 12 }}>
                <Txt as="heading">Kamu jualan keliling?</Txt>
                <Txt>Buka lapak, tulis menunya, dan tampil di peta selama kamu keliling.</Txt>
                <Button label="Buka lapak" onPress={() => router.push('/lapak')} />
              </View>
            )}
            <Button kind="quiet" label="Ganti nama" onPress={() => router.push('/kenalan')} />
            <Button
              kind="quiet"
              label="Keluar"
              onPress={() => {
                stopSelling();
                signOut();
              }}
            />
            {confirming ? (
              <Txt>Akun, lapak, menu, dan nilai darimu dihapus permanen dan tidak bisa dikembalikan.</Txt>
            ) : null}
            <Button
              kind="danger"
              label={confirming ? 'Ya, hapus akunku' : 'Hapus akun'}
              onPress={async () => {
                if (!confirming) return setConfirming(true);
                try {
                  stopSelling();
                  await deleteAccount();
                  setConfirming(false);
                } catch (e) {
                  setError(messageOf(e));
                }
              }}
            />
            {confirming ? <Button kind="quiet" label="Batal" onPress={() => setConfirming(false)} /> : null}
            <ErrorText>{error}</ErrorText>
          </>
        ) : (
          <Button label="Masuk atau buat akun" onPress={() => router.push('/masuk')} />
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 12 },
  top: { backgroundColor: color.navy, paddingHorizontal: 20, paddingBottom: 24 },
});
