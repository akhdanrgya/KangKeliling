import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Choice, Loading, Notice, Txt } from '@/components/ui';
import { CATEGORIES, categoryOf } from '@/lib/categories';
import { meters, rupiah } from '@/lib/format';
import { distance } from '@/lib/geo';
import { color, font, MAX_WIDTH } from '@/lib/theme';
import type { Point, Vendor } from '@/lib/types';
import { useLocation } from '@/state/location';
import { useVendors } from '@/state/vendors';

export default function Catalog() {
  const insets = useSafeAreaInsets();
  const { vendors, loading, error, reload } = useVendors();
  const { me } = useLocation();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const away = (v: Vendor) => (v.position ? (me ? distance(me, v.position) : 0) : Infinity);
    return vendors
      .filter((v) => !category || v.category === category)
      .filter((v) => {
        const text = [v.name, categoryOf(v.category).label, ...v.productNames].join(' ').toLowerCase();
        return words.every((w) => text.includes(w));
      })
      .sort((a, b) => {
        const [x, y] = [away(a), away(b)];
        return x === y ? a.name.localeCompare(b.name) : x - y;
      });
  }, [vendors, query, category, me]);

  const used = CATEGORIES.filter((c) => vendors.some((v) => v.category === c.id));

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <View style={s.headerInner}>
          <Txt as="title" accessibilityRole="header" style={{ color: color.paper }}>
            Mau jajan apa?
          </Txt>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cari bakso, sate, atau nama abang"
            placeholderTextColor={color.slate}
            accessibilityLabel="Cari pedagang atau menu"
            returnKeyType="search"
            style={s.search}
          />
        </View>
      </View>
      <FlatList
        data={results}
        keyExtractor={(v) => v.id}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            <Choice label="Semua" selected={!category} onPress={() => setCategory(null)} />
            {used.map((c) => (
              <Choice
                key={c.id}
                label={c.label}
                selected={category === c.id}
                onPress={() => setCategory(category === c.id ? null : c.id)}
              />
            ))}
          </ScrollView>
        }
        renderItem={({ item }) => <Row vendor={item} me={me} />}
        ListEmptyComponent={
          loading ? (
            <Loading />
          ) : error ? (
            <Notice title="Katalog belum bisa dimuat" text={error} action={<Button label="Coba lagi" onPress={reload} />} />
          ) : vendors.length ? (
            <Notice
              title="Tidak ada yang cocok"
              text="Coba kata yang lebih pendek, atau tampilkan semua jenis."
              action={
                <Button
                  kind="quiet"
                  label="Hapus pencarian"
                  onPress={() => {
                    setQuery('');
                    setCategory(null);
                  }}
                />
              }
            />
          ) : (
            <Notice title="Belum ada lapak" text="Kamu berjualan keliling? Buka lapak pertama dari tab Akun." />
          )
        }
      />
    </View>
  );
}

function Row({ vendor, me }: { vendor: Vendor; me: Point | null }) {
  const category = categoryOf(vendor.category);
  const live = vendor.position;
  return (
    <Link href={{ pathname: '/pedagang/[id]', params: { id: vendor.id } }} asChild>
      <Pressable style={StyleSheet.flatten([s.row])}>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt as="heading">{vendor.name}</Txt>
          <Txt as="small" numberOfLines={1}>
            {vendor.productNames.length ? vendor.productNames.join(', ') : category.label}
          </Txt>
          <Txt as="small" style={{ fontFamily: font.bold, color: live ? color.live : color.slate }}>
            {live ? `Lagi keliling${me ? `, ${meters(distance(me, live))}` : ''}` : 'Belum keliling'}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4, maxWidth: '38%' }}>
          <Txt as="sound" style={{ color: live ? color.orangeDark : color.slate, textAlign: 'right' }}>
            {category.sound}
          </Txt>
          {vendor.priceFrom !== null ? <Txt as="small">mulai {rupiah(vendor.priceFrom)}</Txt> : null}
          {vendor.rating ? <Txt as="small">★ {vendor.rating.toFixed(1).replace('.', ',')}</Txt> : null}
        </View>
      </Pressable>
    </Link>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 20, paddingBottom: 18 },
  headerInner: { gap: 12, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  search: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: color.paper,
    paddingHorizontal: 14,
    fontFamily: font.body,
    fontSize: 16,
    color: color.navy,
  },
  list: { paddingBottom: 32, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  chips: { paddingHorizontal: 20, paddingVertical: 14, gap: 8 },
  row: {
    flexDirection: 'row',
    gap: 14,
    marginHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
