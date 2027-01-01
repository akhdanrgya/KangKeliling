import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { tokenStore } from './token-store';

function defaultUrl() {
  if (Platform.OS === 'web') return `http://${window.location.hostname}:4000`;
  // HP asli menjangkau API lewat IP laptop, sama seperti menjangkau Metro.
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:4000`;
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL || defaultUrl();
export const LIVE_URL = API_URL.replace(/^http/, 'ws') + '/live';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await tokenStore.get();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12_000);
  let status: number;
  let raw: string;
  try {
    const response = await fetch(API_URL + path, {
      method,
      signal: abort.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = response.status;
    raw = await response.text();
  } catch {
    throw new ApiError(0, 'Server tidak terjangkau. Cek koneksimu, lalu coba lagi.');
  } finally {
    clearTimeout(timer);
  }
  const data = raw ? JSON.parse(raw) : undefined;
  if (status >= 400) throw new ApiError(status, data?.message ?? 'Server bermasalah. Coba lagi.');
  return data as T;
}

export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ada yang tidak beres. Coba lagi.';
