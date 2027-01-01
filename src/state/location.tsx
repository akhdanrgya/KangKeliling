import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Point } from '@/lib/types';

type Status = 'unknown' | 'granted' | 'denied';
type LocationState = {
  /** Lokasi pengguna. Tetap di HP, kecuali saat minta rute atau sedang berjualan. */
  me: Point | null;
  status: Status;
  request: () => Promise<boolean>;
};
const Context = createContext<LocationState | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Point | null>(null);
  const [status, setStatus] = useState<Status>('unknown');
  const watching = useRef(false);
  const subscription = useRef<Location.LocationSubscription | null>(null);

  const request = useCallback(async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      setStatus(granted ? 'granted' : 'denied');
      if (!granted) return false;
      if (!watching.current) {
        watching.current = true;
        subscription.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 3000 },
          ({ coords }) => setMe({ lat: coords.latitude, lng: coords.longitude }),
        );
      }
      return true;
    } catch {
      watching.current = false;
      setStatus('denied');
      return false;
    }
  }, []);

  useEffect(() => {
    request();
    return () => {
      subscription.current?.remove();
      watching.current = false;
    };
  }, [request]);

  const value = useMemo(() => ({ me, status, request }), [me, status, request]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLocation() {
  const value = useContext(Context);
  if (!value) throw new Error('useLocation di luar LocationProvider');
  return value;
}
