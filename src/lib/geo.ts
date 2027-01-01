import type { Point } from './types';

const EARTH_RADIUS = 6_371_000;
export const METERS_PER_DEGREE = 111_320;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Jarak garis lurus dalam meter. */
export function distance(a: Point, b: Point) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}
