import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, messageOf } from '@/lib/api';
import { LiveConnection } from '@/lib/live';
import { tokenStore } from '@/lib/token-store';
import type { Position, Vendor } from '@/lib/types';
import { useLocation } from './location';
import { useSession } from './session';

const HEARTBEAT_MS = 30_000;

type Vendors = {
  vendors: Vendor[];
  loading: boolean;
  error: string | null;
  connected: boolean;
  /** Naik tiap kali ada lapak atau menu yang berubah. */
  revision: number;
  reload: () => Promise<void>;
  selling: boolean;
  startSelling: () => Promise<boolean>;
  stopSelling: () => void;
};
const Context = createContext<Vendors | null>(null);

export function VendorsProvider({ children }: { children: ReactNode }) {
  const { me, request } = useLocation();
  const { user } = useSession();
  const [list, setList] = useState<Vendor[]>([]);
  const [positions, setPositions] = useState<Record<string, Position>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selling, setSelling] = useState(false);
  const live = useRef<LiveConnection | null>(null);

  const reload = useCallback(async () => {
    try {
      setList(await api<Vendor[]>('GET', '/vendors'));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    let pending: ReturnType<typeof setTimeout> | undefined;
    const connection = new LiveConnection((message) => {
      if (message.type === 'snapshot') {
        setPositions(Object.fromEntries(message.positions.map((p) => [p.vendorId, p])));
        reload(); // Mengejar perubahan yang terlewat selama terputus.
      } else if (message.type === 'positions') {
        setPositions((old) => ({ ...old, ...Object.fromEntries(message.positions.map((p) => [p.vendorId, p])) }));
      } else if (message.type === 'offline') {
        setPositions(({ [message.vendorId]: _gone, ...rest }) => rest);
      } else if (message.type === 'changed') {
        clearTimeout(pending);
        pending = setTimeout(() => {
          reload();
          setRevision((n) => n + 1);
        }, 400);
      } else if (message.type === 'denied') {
        connection.stopSelling();
        setSelling(false);
      }
    }, setConnected);
    live.current = connection;
    return () => {
      clearTimeout(pending);
      connection.close();
    };
  }, [reload]);

  const stopSelling = useCallback(() => {
    live.current?.stopSelling();
    setSelling(false);
  }, []);

  const startSelling = useCallback(async () => {
    const token = await tokenStore.get();
    if (!token || !(await request())) return false;
    live.current?.startSelling(token);
    setSelling(true);
    return true;
  }, [request]);

  useEffect(() => {
    if (!selling || !me) return;
    live.current?.sendPosition(me);
    // Saat mangkal posisi tidak berubah; sinyal ini menandakan abang masih ada.
    const timer = setInterval(() => live.current?.sendPosition(me), HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [selling, me]);

  useEffect(() => {
    if (!selling) return;
    activateKeepAwakeAsync('jualan').catch(() => {});
    return () => {
      deactivateKeepAwake('jualan').catch(() => {});
    };
  }, [selling]);

  useEffect(() => {
    if (!user?.vendorId) stopSelling();
  }, [user?.vendorId, stopSelling]);

  const vendors = useMemo(() => list.map((v) => ({ ...v, position: positions[v.id] ?? null })), [list, positions]);
  const value = useMemo(
    () => ({ vendors, loading, error, connected, revision, reload, selling, startSelling, stopSelling }),
    [vendors, loading, error, connected, revision, reload, selling, startSelling, stopSelling],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useVendors() {
  const value = useContext(Context);
  if (!value) throw new Error('useVendors di luar VendorsProvider');
  return value;
}
