import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, meters, rupiah, waNumber } from '../src/lib/format.ts';
import { distance } from '../src/lib/geo.ts';
import { heatCells } from '../src/lib/heat.ts';

const tebet = { lat: -6.23, lng: 106.853 };
const near = (north: number, east = 0) => ({ lat: tebet.lat + north / 111_320, lng: tebet.lng + east / 110_660 });

test('jarak Monas ke Bundaran HI sekitar 2,2 km', () => {
  const d = distance({ lat: -6.1754, lng: 106.8272 }, { lat: -6.195, lng: 106.823 });
  assert.ok(Math.abs(d - 2230) < 40, String(d));
});

test('satu pedagang, atau dua yang berjauhan, belum jadi area ramai', () => {
  assert.equal(heatCells([]).features.length, 0);
  assert.equal(heatCells([tebet]).features.length, 0);
  assert.equal(heatCells([tebet, near(1000)]).features.length, 0);
});

test('warna area naik sesuai jumlah pedagang', () => {
  const peak = (n: number) =>
    heatCells(Array.from({ length: n }, (_, i) => near(i * 10, i * 5))).features.reduce((a, b) =>
      b.properties.count > a.properties.count ? b : a,
    ).properties;
  assert.deepEqual(peak(2), { count: 2, color: '#FFD23F' });
  assert.deepEqual(peak(4), { count: 4, color: '#FF8C1A' });
  assert.deepEqual(peak(6), { count: 6, color: '#D7263D' });
});

test('kisi diam saat pedagang bergeser, dan selnya dekat pedagang', () => {
  const id = (c: any) => c.geometry.coordinates[0][0].map((n: number) => n.toFixed(7)).join();
  const before = heatCells([tebet, near(20)]).features.map(id);
  const after = new Set(heatCells([near(3), near(23)]).features.map(id));
  assert.ok(before.filter((cell) => after.has(cell)).length > before.length * 0.9);
  for (const f of heatCells([tebet, near(20)]).features)
    for (const [lng, lat] of f.geometry.coordinates[0]) assert.ok(distance(tebet, { lat, lng }) < 360);
});

test('format angka Indonesia', () => {
  assert.equal(rupiah(1500000), 'Rp1.500.000');
  assert.equal(rupiah(500), 'Rp500');
  assert.equal(meters(243), '240 m');
  assert.equal(meters(998), '1,0 km');
  assert.equal(duration(20), '1 menit');
  assert.equal(duration(3900), '1 jam 5 menit');
  assert.equal(waNumber('0812-3456'), '628123456');
  assert.equal(waNumber('+62812'), '62812');
});
