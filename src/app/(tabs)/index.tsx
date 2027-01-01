import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KangMap } from '@/components/kang-map';
import type { Camera } from '@/components/map-html';
import { Button, Choice, Txt } from '@/components/ui';
import { CATEGORIES, categoryOf } from '@/lib/categories';
import { duration, meters } from '@/lib/format';
import { distance } from '@/lib/geo';
import { HEAT_LEVELS, HEAT_RADIUS, heatCells } from '@/lib/heat';
import { googleMapsUrl, type TravelMode } from '@/lib/route';
import { color, font, MAX_WIDTH } from '@/lib/theme';
import type { Point, Vendor } from '@/lib/types';
import { useRoute } from '@/state/use-route';
import { useLocation } from '@/state/location';
import { useVendors } from '@/state/vendors';

type LiveVendor = Vendor & { position: Point };
const isLive = (v: Vendor): v is LiveVendor & Vendor => v.position !== null;
const NEARBY = 5_000;

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ vendor?: string; rute?: string }>();
  const { vendors, error, loading, connected, reload } = useVendors();
  const { me, status, request } = useLocation();
  const [category, setCategory] = useState<string | null>(null);
  const [showHeat, setShowHeat] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routing, setRouting] = useState(false);
  const [mode, setMode] = useState<TravelMode>('foot');
  const [camera, setCamera] = useState<Camera | null>(null);
  const shot = useRef(0);

  const aim = useCallback((points: Point[], zoom?: number) => {
    setCamera({ key: String(++shot.current), points: points.map(({ lat, lng }) => ({ lat, lng })), zoom });
  }, []);

  const live = useMemo(() => vendors.filter(isLive), [vendors]);
  const shown = useMemo(() => (category ? live.filter((v) => v.category === category) : live), [live, category]);
  const available = CATEGORIES.filter((c) => live.some((v) => v.category === c.id));
  const selected = live.find((v) => v.id === selectedId) ?? null;
  const heat = useMemo(() => (showHeat && !routing ? heatCells(shown.map((v) => v.position)) : null), [shown, showHeat, routing]);
  const route = useRoute(routing ? me : null, routing ? (selected?.position ?? null) : null, mode);
  const nearest = me
    ? live.reduce<LiveVendor | null>(
        (best, v) => (!best || distance(me, v.position) < distance(me, best.position) ? v : best),
        null,
      )
    : null;
  const nobodyNear = me && nearest && distance(me, nearest.position) > NEARBY && !selected;

  // Bidikan awal: lokasi pengguna, atau semua pedagang kalau lokasi tidak diizinkan.
  const aimed = useRef(false);
  useEffect(() => {
    if (aimed.current) return;
    if (me) aim([me], 15.5);
    else if (status === 'denied' && live.length) aim(live.map((v) => v.position));
    else return;
    aimed.current = true;
  }, [me, status, live, aim]);

  // Datang dari halaman pedagang lewat tombol rute.
  const pending = params.vendor ? live.find((v) => v.id === params.vendor) : undefined;
  useEffect(() => {
    if (!pending) return;
    aimed.current = true;
    setCategory(null);
    setSelectedId(pending.id);
    setRouting(params.rute === '1');
    aim([pending.position], 16.5);
    router.setParams({ vendor: undefined, rute: undefined });
  }, [pending, params.rute, aim]);

  // Bingkai seluruh rute sekali, tiap rute baru dibuka.
  const framed = useRef('');
  useEffect(() => {
    const key = `${selectedId}-${mode}`;
    if (!routing) framed.current = '';
    else if (route.data && framed.current !== key) {
      framed.current = key;
      aim(route.data.coordinates.map(([lng, lat]) => ({ lat, lng })));
    }
  }, [route.data, routing, selectedId, mode, aim]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setRouting(false);
  }, []);

  const startRoute = async () => {
    if (await request()) setRouting(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.mist }}>
      <View style={{ flex: 1 }}>
        <KangMap
          markers={shown.map((v) => ({
            id: v.id,
            name: v.name,
            sound: categoryOf(v.category).sound,
            lat: v.position.lat,
            lng: v.position.lng,
          }))}
          selectedId={selected?.id ?? null}
          me={me}
          heat={heat}
          route={routing ? (route.data?.coordinates ?? null) : null}
          camera={camera}
          onSelect={select}
        />

        <View style={[s.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            <Choice label="Semua" selected={!category} onPress={() => setCategory(null)} />
            {available.map((c) => (
              <Choice
                key={c.id}
                label={c.label}
                selected={category === c.id}
                onPress={() => setCategory(category === c.id ? null : c.id)}
              />
            ))}
          </ScrollView>
          {error || (!connected && !loading) ? (
            <Pressable style={s.alert} onPress={reload} accessibilityRole="button">
              <Txt as="bold" style={{ color: color.paper, fontSize: 14 }}>
                {error ?? 'Sambungan putus. Posisi abang mungkin belum terbaru.'}
              </Txt>
            </Pressable>
          ) : !loading && !live.length ? (
            <View style={s.alert}>
              <Txt as="bold" style={{ color: color.paper, fontSize: 14 }}>
                Belum ada abang yang keliling. Cek lagi nanti.
              </Txt>
            </View>
          ) : nobodyNear ? (
            <Pressable
              style={s.alert}
              accessibilityRole="button"
              onPress={() => aim(live.map((v) => v.position))}>
              <Txt as="bold" style={{ color: color.paper, fontSize: 14 }}>
                Belum ada abang di sekitarmu. Lihat yang terdekat, {meters(distance(me, nearest.position))} dari sini.
              </Txt>
            </Pressable>
          ) : null}
        </View>

        <View style={s.tools} pointerEvents="box-none">
          {showHeat && !routing ? (
            <View style={s.legend}>
              <Txt as="small" style={{ color: color.navy }}>
                Pedagang dalam {HEAT_RADIUS} m
              </Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {HEAT_LEVELS.map((level) => (
                  <View key={level.min} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: level.color }} />
                    <Txt as="small" style={{ color: color.navy, fontFamily: font.bold }}>
                      {level.label}
                    </Txt>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View />
          )}
          <View style={{ gap: 10 }}>
            {routing ? null : (
              <Tool
                icon="fire"
                label={showHeat ? 'Sembunyikan area ramai' : 'Tampilkan area ramai'}
                active={showHeat}
                onPress={() => setShowHeat(!showHeat)}
              />
            )}
            <Tool
              icon="crosshairs-gps"
              label="Ke lokasiku"
              onPress={async () => {
                if (me) return aim([me], 16);
                aimed.current = false; // Bidik begitu lokasinya datang.
                if (await request()) return;
                aimed.current = true;
                if (Platform.OS !== 'web') Linking.openSettings();
              }}
            />
          </View>
        </View>
      </View>

      {selected ? (
        <View style={s.panel}>
          <View style={s.panelInner}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt as="heading" accessibilityRole="header">
                  {selected.name}
                </Txt>
                <Txt as="small" aria-live="polite">
                  {routing
                    ? route.data
                      ? `${meters(route.data.distance)}, sekitar ${duration(route.data.duration)} ${mode === 'foot' ? 'jalan kaki' : 'naik kendaraan'}`
                      : route.failed
                        ? 'Rutenya belum ketemu. Coba lewat Google Maps.'
                        : me
                          ? 'Mencari rute…'
                          : 'Menunggu lokasimu…'
                    : `${categoryOf(selected.category).label}${me ? `, ${meters(distance(me, selected.position))} darimu` : ''}`}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={() => select(null)}
                style={s.close}>
                <MaterialCommunityIcons name="close" size={22} color={color.navy} />
              </Pressable>
            </View>
            {routing ? (
              <>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Choice label="Jalan kaki" selected={mode === 'foot'} onPress={() => setMode('foot')} />
                  <Choice label="Kendaraan" selected={mode === 'car'} onPress={() => setMode('car')} />
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    grow
                    label="Buka Google Maps"
                    onPress={() => Linking.openURL(googleMapsUrl(selected.position, mode))}
                  />
                  <Button kind="quiet" label="Tutup rute" onPress={() => setRouting(false)} />
                </View>
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button grow label="Tunjukkan rute" onPress={startRoute} />
                <Button
                  grow
                  kind="quiet"
                  label="Lihat menu"
                  onPress={() => router.push({ pathname: '/pedagang/[id]', params: { id: selected.id } })}
                />
              </View>
            )}
            {status === 'denied' ? (
              <Txt as="small">Izinkan akses lokasi di pengaturan supaya jarak dan rutenya muncul.</Txt>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Tool(props: { icon: 'fire' | 'crosshairs-gps'; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={[s.tool, props.active && { backgroundColor: color.orange }]}>
      <MaterialCommunityIcons name={props.icon} size={24} color={color.navy} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: 10 },
  chips: { paddingHorizontal: 14, gap: 8 },
  alert: {
    marginHorizontal: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: color.navy,
    alignSelf: 'flex-start',
  },
  tools: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  legend: { backgroundColor: color.paper, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, gap: 5 },
  tool: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: color.paper,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: color.navy,
  },
  panel: { backgroundColor: color.paper },
  panelInner: { padding: 18, gap: 14, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  close: { width: 44, height: 44, marginTop: -8, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
});
