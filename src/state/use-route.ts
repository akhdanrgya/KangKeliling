import { useEffect, useRef, useState } from 'react';
import { distance } from '@/lib/geo';
import { fetchRoute, type Route, type TravelMode } from '@/lib/route';
import type { Point } from '@/lib/types';

const REFRESH_DISTANCE = 40;

/** Titik yang hanya berganti kalau sudah bergeser cukup jauh, supaya server rute tidak dibanjiri. */
function useSettled(point: Point | null) {
  const held = useRef<Point | null>(null);
  if (!point || !held.current || distance(point, held.current) > REFRESH_DISTANCE) held.current = point;
  return held.current;
}

export function useRoute(from: Point | null, to: Point | null, mode: TravelMode) {
  const start = useSettled(from);
  const end = useSettled(to);
  const [state, setState] = useState<{ data: Route | null; failed: boolean; mode: TravelMode }>({
    data: null,
    failed: false,
    mode,
  });
  const active = !!start && !!end;

  useEffect(() => {
    if (!active) setState({ data: null, failed: false, mode });
  }, [active, mode]);

  useEffect(() => {
    if (!start || !end) return;
    const abort = new AbortController();
    fetchRoute(start, end, mode, abort.signal).then(
      (data) => setState({ data, failed: false, mode }),
      // Kalau hanya gagal menyegarkan, rute lama moda yang sama tetap dipakai.
      () =>
        !abort.signal.aborted &&
        setState((old) => (old.data && old.mode === mode ? old : { data: null, failed: true, mode })),
    );
    return () => abort.abort();
  }, [start, end, mode]);

  return state.mode === mode ? state : { data: null, failed: false, mode };
}
