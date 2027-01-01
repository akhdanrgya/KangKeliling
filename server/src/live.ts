// Lokasi realtime. Posisi terakhir hidup di memori, disebar ke semua klien
// paling banyak sekali per detik, dan ditulis ke Postgres tiap 10 detik.
import type { WebSocket } from 'ws';
import { userIdFromToken } from './auth.ts';
import { pool } from './db.ts';

export type Position = { vendorId: string; lat: number; lng: number; seenAt: number };

const BROADCAST_MS = 1_000;
const FLUSH_MS = 10_000;
const STALE_MS = 3 * 60_000; // HP mati atau sinyal hilang: pedagang turun dari peta.
const PING_MS = 30_000;

const live = new Map<string, Position>();
const clients = new Map<WebSocket, { alive: boolean; vendorId: string | null }>();
const toBroadcast = new Set<string>();
const toFlush = new Set<string>();

const send = (socket: WebSocket, message: unknown) => {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
};

const broadcast = (message: unknown) => {
  const text = JSON.stringify(message);
  for (const socket of clients.keys()) if (socket.readyState === socket.OPEN) socket.send(text);
};

export const positionOf = (vendorId: string) => live.get(vendorId) ?? null;

export function setPosition(vendorId: string, lat: number, lng: number) {
  live.set(vendorId, { vendorId, lat, lng, seenAt: Date.now() });
  toBroadcast.add(vendorId);
  toFlush.add(vendorId);
}

export async function goOffline(vendorId: string) {
  toBroadcast.delete(vendorId);
  toFlush.delete(vendorId);
  if (live.delete(vendorId)) broadcast({ type: 'offline', vendorId });
  await pool.query('UPDATE vendors SET lat = NULL, lng = NULL, seen_at = NULL WHERE id = $1', [vendorId]);
}

/** Lapak atau menunya berubah; klien mengambil ulang daftarnya. */
export const announceChange = () => broadcast({ type: 'changed' });

const isCoordinate = (lat: unknown, lng: unknown): boolean =>
  typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

async function handle(socket: WebSocket, raw: string) {
  const client = clients.get(socket);
  if (!client) return;
  const message = JSON.parse(raw);

  // Token lewat pesan, bukan URL, supaya tidak tercatat di log.
  if (message.type === 'auth' && typeof message.token === 'string') {
    const userId = await userIdFromToken(message.token);
    const { rows } = await pool.query('SELECT id FROM vendors WHERE user_id = $1', [userId]);
    client.vendorId = rows[0]?.id ?? null;
    send(socket, client.vendorId ? { type: 'ready' } : { type: 'denied' });
  } else if (message.type === 'position' && client.vendorId && isCoordinate(message.lat, message.lng)) {
    setPosition(client.vendorId, message.lat, message.lng);
  } else if (message.type === 'stop' && client.vendorId) {
    await goOffline(client.vendorId);
  }
}

export function connect(socket: WebSocket) {
  const client = { alive: true, vendorId: null };
  clients.set(socket, client);
  send(socket, { type: 'snapshot', positions: [...live.values()] });

  // Diproses berurutan: "position" tidak boleh menyalip "auth" yang masih menunggu database.
  let queue = Promise.resolve();
  socket.on('message', (data) => {
    queue = queue.then(() => handle(socket, data.toString())).catch(() => send(socket, { type: 'error' }));
  });
  socket.on('pong', () => (client.alive = true));
  socket.on('close', () => clients.delete(socket));
  socket.on('error', () => socket.terminate());
}

async function flush() {
  const batch = [...toFlush].flatMap((id) => live.get(id) ?? []);
  toFlush.clear();
  if (!batch.length) return;
  await pool.query(
    `UPDATE vendors v SET lat = p.lat, lng = p.lng, seen_at = to_timestamp(p.seen / 1000.0)
     FROM unnest($1::uuid[], $2::float8[], $3::float8[], $4::float8[]) AS p(id, lat, lng, seen)
     WHERE v.id = p.id`,
    [batch.map((p) => p.vendorId), batch.map((p) => p.lat), batch.map((p) => p.lng), batch.map((p) => p.seenAt)],
  );
}

export async function startLive(onError: (error: unknown) => void) {
  const { rows } = await pool.query('SELECT id, lat, lng, seen_at FROM vendors WHERE lat IS NOT NULL');
  for (const row of rows)
    live.set(row.id, { vendorId: row.id, lat: row.lat, lng: row.lng, seenAt: row.seen_at.getTime() });

  setInterval(() => {
    const positions = [...toBroadcast].flatMap((id) => live.get(id) ?? []);
    toBroadcast.clear();
    if (positions.length) broadcast({ type: 'positions', positions });
  }, BROADCAST_MS);

  setInterval(() => {
    flush().catch(onError);
    for (const p of live.values()) if (Date.now() - p.seenAt > STALE_MS) goOffline(p.vendorId).catch(onError);
  }, FLUSH_MS);

  setInterval(() => {
    for (const [socket, client] of clients) {
      if (!client.alive) {
        socket.terminate();
        continue;
      }
      client.alive = false;
      socket.ping();
    }
  }, PING_MS);
}
