import { Link, Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ErrorText, Loading, Notice, Txt } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import { categoryOf } from '@/lib/categories';
import { rupiah } from '@/lib/format';
import { color, MAX_WIDTH } from '@/lib/theme';
import type { VendorDetail } from '@/lib/types';
import { useLocation } from '@/state/location';
import { useSession } from '@/state/session';
import { useVendors } from '@/state/vendors';

export default function Selling() {
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { me } = useLocation();
  const { revision, selling, startSelling, stopSelling, connected } = useVendors();
  const [stall, setStall] = useState<VendorDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const vendorId = user?.vendorId;

  const load = useCallback(async () => {
    if (!vendorId) return;
    try {
      setStall(await api<VendorDetail>('GET', `/vendors/${vendorId}`));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [vendorId]);
  useEffect(() => {
    load();
  }, [load, revision]);

  if (!vendorId) return <Redirect href="/akun" />;
  if (!stall)
    return error ? (
      <View style={{ paddingTop: insets.top }}>
        <Notice title="Lapak belum bisa dimuat" text={error} action={<Button label="Coba lagi" onPress={load} />} />
      </View>
    ) : (
      <Loading />
    );

  return (
    <ScrollView style={{ backgroundColor: color.paper }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[s.top, { backgroundColor: selling ? color.orange : color.navy, paddingTop: insets.top + 24 }]}>
        <View style={[s.inner, { gap: 10 }]}>
          <Txt as="title" accessibilityRole="header" style={{ color: selling ? color.navy : color.paper, fontSize: 44, lineHeight: 48 }}>
            {selling ? categoryOf(stall.category).sound : stall.name}
          </Txt>
          <Txt aria-live="polite" style={{ color: selling ? color.navy : '#C9D2E6' }}>
            {!selling
              ? 'Kamu belum tampil di peta. Mulai keliling supaya pembeli bisa menemukanmu.'
              : !me
                ? 'Mencari lokasimu…'
                : !connected
                  ? 'Sambungan putus. Posisimu dikirim lagi begitu tersambung.'
                  : 'Kamu tampil di peta. Biarkan aplikasi terbuka selama keliling.'}
          </Txt>
          <Button
            kind={selling ? 'dark' : 'primary'}
            label={selling ? 'Berhenti keliling' : 'Mulai keliling'}
            onPress={async () => {
              if (selling) return stopSelling();
              setBlocked(!(await startSelling()));
            }}
          />
          {blocked && !selling ? (
            <Txt as="bold" style={{ color: color.paper }}>
              Izinkan akses lokasi di pengaturan HP, lalu coba lagi.
            </Txt>
          ) : null}
        </View>
      </View>

      <View style={[s.inner, { padding: 20, gap: 14 }]}>
        <Txt as="heading" accessibilityRole="header">
          Menu kamu
        </Txt>
        <ErrorText>{error}</ErrorText>
        {stall.products.length ? (
          <View>
            {stall.products.map((p) => (
              <Link key={p.id} href={{ pathname: '/menu', params: { id: p.id } }} asChild>
                <Pressable accessibilityLabel={`Ubah ${p.name}`} style={StyleSheet.flatten([s.row])}>
                  <Txt as="bold" style={{ flex: 1 }}>
                    {p.name}
                  </Txt>
                  <Txt style={{ color: p.available ? color.navy : color.danger }}>
                    {p.available ? rupiah(p.price) : 'Habis'}
                  </Txt>
                </Pressable>
              </Link>
            ))}
          </View>
        ) : (
          <Txt style={{ color: color.slate }}>Masih kosong. Pembeli biasanya cek menu dan harga sebelum nyamperin.</Txt>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button grow label="Tambah menu" onPress={() => router.push('/menu')} kind={selling ? 'primary' : 'dark'} />
          <Button grow kind="quiet" label="Ubah lapak" onPress={() => router.push('/lapak')} />
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  top: { paddingHorizontal: 20, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
