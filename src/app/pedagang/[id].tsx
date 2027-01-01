import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ErrorText, Loading, Notice, Txt } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import { categoryOf } from '@/lib/categories';
import { meters, rupiah, waNumber } from '@/lib/format';
import { distance } from '@/lib/geo';
import { color, font, MAX_WIDTH } from '@/lib/theme';
import type { VendorDetail } from '@/lib/types';
import { useLocation } from '@/state/location';
import { useSession } from '@/state/session';
import { useVendors } from '@/state/vendors';

export default function VendorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { me } = useLocation();
  const { vendors, revision } = useVendors();
  const [vendor, setVendor] = useState<VendorDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setVendor(await api<VendorDetail>('GET', `/vendors/${id}`));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load, revision, user?.id]);

  if (!vendor)
    return error ? (
      <Notice title="Lapak belum bisa dibuka" text={error} action={<Button label="Coba lagi" onPress={load} />} />
    ) : (
      <Loading />
    );

  const category = categoryOf(vendor.category);
  const position = vendors.find((v) => v.id === id)?.position ?? null;
  const mine = user?.vendorId === vendor.id;

  const rate = async (stars: number) => {
    if (!user) return router.push('/masuk');
    const before = vendor;
    setVendor({ ...vendor, myStars: stars });
    setRateError(null);
    try {
      await api('PUT', `/vendors/${id}/rating`, { stars });
      await load();
    } catch (e) {
      setVendor(before);
      setRateError(messageOf(e));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Stack.Screen options={{ headerStyle: { backgroundColor: color.navy }, headerTintColor: color.paper }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={s.hero}>
          <View style={s.inner}>
            <Txt as="sound" style={s.sound} adjustsFontSizeToFit numberOfLines={1}>
              {category.sound}
            </Txt>
            <Txt as="title" accessibilityRole="header" style={{ color: color.paper }}>
              {vendor.name}
            </Txt>
            <Txt style={{ color: '#C9D2E6' }}>
              {position
                ? `Lagi keliling${me ? `, ${meters(distance(me, position))} darimu` : ''}`
                : 'Belum keliling sekarang'}
            </Txt>
          </View>
        </View>

        <View style={[s.inner, { padding: 20, gap: 24 }]}>
          {vendor.description ? <Txt>{vendor.description}</Txt> : null}

          <View style={{ gap: 4 }}>
            <Txt as="heading" accessibilityRole="header">
              Menu
            </Txt>
            {vendor.products.length ? (
              vendor.products.map((p) => (
                <View key={p.id} style={[s.item, !p.available && { opacity: 0.55 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                    <Txt as="bold" style={{ flexShrink: 1, textDecorationLine: p.available ? 'none' : 'line-through' }}>
                      {p.name}
                    </Txt>
                    <View style={s.leader} />
                    <Txt as="bold">{p.available ? rupiah(p.price) : 'Habis'}</Txt>
                  </View>
                  {p.description ? <Txt as="small">{p.description}</Txt> : null}
                </View>
              ))
            ) : (
              <Txt style={{ color: color.slate }}>
                {mine ? 'Menumu masih kosong. Tambahkan dari tab Jualan.' : 'Abang ini belum menulis menunya.'}
              </Txt>
            )}
          </View>

          <View style={{ gap: 6 }}>
            <Txt as="heading" accessibilityRole="header">
              {vendor.rating
                ? `Nilai ${vendor.rating.toFixed(1).replace('.', ',')} dari ${vendor.ratingCount} orang`
                : 'Belum ada yang menilai'}
            </Txt>
            {mine ? null : (
              <>
                <Txt as="small">{vendor.myStars ? 'Nilai darimu:' : 'Pernah jajan di sini? Kasih nilai:'}</Txt>
                <View style={{ flexDirection: 'row', marginLeft: -6 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => rate(n)}
                      accessibilityRole="button"
                      accessibilityLabel={`${n} bintang`}
                      accessibilityState={{ selected: vendor.myStars === n }}
                      style={{ padding: 6 }}>
                      <MaterialCommunityIcons
                        name={n <= (vendor.myStars ?? 0) ? 'star' : 'star-outline'}
                        size={34}
                        color={n <= (vendor.myStars ?? 0) ? color.orange : color.slate}
                      />
                    </Pressable>
                  ))}
                </View>
                <ErrorText>{rateError}</ErrorText>
              </>
            )}
          </View>
        </View>
      </ScrollView>

      {position || vendor.phone ? (
        <View style={[s.actions, { paddingBottom: insets.bottom + 12 }]}>
          <View style={[s.inner, { flexDirection: 'row', gap: 10 }]}>
            {position ? (
              <Button
                grow
                label="Tunjukkan rute"
                onPress={() => router.dismissTo({ pathname: '/', params: { vendor: vendor.id, rute: '1' } })}
              />
            ) : null}
            {vendor.phone ? (
              <Button
                grow
                kind="quiet"
                label="Chat WhatsApp"
                onPress={() => Linking.openURL(`https://wa.me/${waNumber(vendor.phone)}`)}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  hero: { backgroundColor: color.navy, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24 },
  sound: { fontFamily: font.sound, fontSize: 60, lineHeight: 66 },
  item: { paddingVertical: 10, gap: 2 },
  leader: {
    flex: 1,
    minWidth: 16,
    borderBottomWidth: 2,
    borderStyle: 'dotted',
    borderColor: color.slate,
    marginBottom: 6,
  },
  actions: { paddingTop: 12, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: color.line },
});
