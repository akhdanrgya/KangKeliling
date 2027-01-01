import type { Point } from './types';

const BASE = process.env.EXPO_PUBLIC_ROUTE_URL || 'https://routing.openstreetmap.de';
export type TravelMode = 'foot' | 'car';
export type Route = { coordinates: [number, number][]; distance: number; duration: number };

export async function fetchRoute(from: Point, to: Point, mode: TravelMode, signal: AbortSignal): Promise<Route> {
  const path = `${from.lng.toFixed(5)},${from.lat.toFixed(5)};${to.lng.toFixed(5)},${to.lat.toFixed(5)}`;
  const response = await fetch(
    `${BASE}/routed-${mode}/route/v1/driving/${path}?overview=full&geometries=geojson`,
    { signal },
  );
  const data = await response.json();
  const route = data.routes?.[0];
  if (!route) throw new Error('Rute tidak ditemukan');
  return { coordinates: route.geometry.coordinates, distance: route.distance, duration: route.duration };
}

export const googleMapsUrl = (to: Point, mode: TravelMode) =>
  `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=${mode === 'foot' ? 'walking' : 'driving'}`;
