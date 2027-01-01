// Area ramai: peta dibagi jadi segi enam kecil, lalu tiap segi enam dihitung
// berapa pedagang yang sedang keliling di sekitarnya.
import { METERS_PER_DEGREE } from './geo.ts';
import type { Point } from './types';

export const HEAT_RADIUS = 300;
const HEX = 50; // jari-jari segi enam, meter

export const HEAT_LEVELS = [
  { min: 2, label: '2', color: '#FFD23F' },
  { min: 3, label: '3–4', color: '#FF8C1A' },
  { min: 5, label: '5+', color: '#D7263D' },
];

export type HeatCells = {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: { count: number; color: string };
    geometry: { type: 'Polygon'; coordinates: [number, number][][] };
  }[];
};

export function heatCells(points: Point[]): HeatCells {
  if (!points.length) return { type: 'FeatureCollection', features: [] };
  // Skala bujur dikunci per derajat lintang supaya kisi tidak bergeser saat pedagang jalan.
  const lngScale = METERS_PER_DEGREE * Math.cos((Math.round(points[0].lat) * Math.PI) / 180);
  const colStep = HEX * Math.sqrt(3);
  const rowStep = HEX * 1.5;
  const center = (col: number, row: number) => [(col + (row & 1) / 2) * colStep, row * rowStep] as const;

  const counts = new Map<string, number>();
  for (const point of points) {
    const x = point.lng * lngScale;
    const y = point.lat * METERS_PER_DEGREE;
    for (let row = Math.ceil((y - HEAT_RADIUS) / rowStep); row * rowStep <= y + HEAT_RADIUS; row++)
      for (let col = Math.floor((x - HEAT_RADIUS) / colStep) - 1; col * colStep <= x + HEAT_RADIUS; col++) {
        const [cx, cy] = center(col, row);
        if (Math.hypot(cx - x, cy - y) > HEAT_RADIUS) continue;
        const key = `${col},${row}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
  }

  const features: HeatCells['features'] = [];
  for (const [key, count] of counts) {
    const level = HEAT_LEVELS.findLast((l) => count >= l.min);
    if (!level) continue;
    const [cx, cy] = center(...(key.split(',').map(Number) as [number, number]));
    const ring = Array.from({ length: 7 }, (_, i): [number, number] => {
      const angle = ((60 * (i % 6) + 30) * Math.PI) / 180;
      return [(cx + HEX * Math.cos(angle)) / lngScale, (cy + HEX * Math.sin(angle)) / METERS_PER_DEGREE];
    });
    features.push({
      type: 'Feature',
      properties: { count, color: level.color },
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  }
  return { type: 'FeatureCollection', features };
}
