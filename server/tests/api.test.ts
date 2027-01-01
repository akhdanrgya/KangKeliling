// Tes integrasi terhadap API yang sedang jalan: docker compose up -d, lalu npm test.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

const BASE = process.env.API_URL ?? 'http://127.0.0.1:4000';
const password = randomUUID();
let seller = '';
let buyer = '';
let vendorId = '';

async function call(method: string, path: string, token = '', body?: unknown) {
  const response = await fetch(BASE + path, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : null };
}

function open() {
  const socket = new WebSocket(BASE.replace('http', 'ws') + '/live');
  const messages: any[] = [];
  const waiting = new Set<() => void>();
  socket.onmessage = (event) => {
    messages.push(JSON.parse(event.data));
    waiting.forEach((check) => check());
  };
  const until = (match: (message: any) => boolean) =>
    new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('pesan tidak datang')), 5000);
      const check = () => {
        const found = messages.find(match);
        if (!found) return;
        clearTimeout(timer);
        waiting.delete(check);
        resolve(found);
      };
      waiting.add(check);
      check();
    });
  return { socket, messages, until, send: (m: unknown) => socket.send(JSON.stringify(m)) };
}

const register = async () =>
  (await call('POST', '/auth/register', '', { email: `${randomUUID()}@uji.test`, password })).data.token;

before(async () => {
  [seller, buyer] = [await register(), await register()];
  const me = await call('PUT', '/me/vendor', seller, { name: 'Lapak Uji', category: 'bakso', description: '', phone: '' });
  vendorId = me.data.vendorId;
});

after(async () => {
  for (const token of [seller, buyer]) assert.equal((await call('DELETE', '/me', token)).status, 204);
  assert.equal((await call('GET', `/vendors/${vendorId}`)).status, 404);
});

test('menolak login salah, email ganda, dan token palsu', async () => {
  const email = `${randomUUID()}@uji.test`;
  const made = await call('POST', '/auth/register', '', { email, password });
  assert.equal(made.status, 201);
  assert.equal((await call('POST', '/auth/register', '', { email, password })).status, 409);
  assert.equal((await call('POST', '/auth/login', '', { email, password: 'salah-banget' })).status, 401);
  assert.equal((await call('POST', '/auth/login', '', { email: email.toUpperCase(), password })).status, 200);
  assert.equal((await call('GET', '/me', 'palsu')).status, 401);
  await call('DELETE', '/me', made.data.token);
  assert.equal((await call('GET', '/me', made.data.token)).status, 401);
});

test('pedagang mengatur menu sendiri, orang lain tidak bisa', async () => {
  const item = { name: 'Bakso', description: '', price: 15000, available: true };
  const made = await call('POST', '/me/products', seller, item);
  assert.equal(made.status, 201);
  assert.equal((await call('POST', '/me/products', buyer, item)).status, 403);
  assert.equal((await call('POST', '/me/products', seller, { ...item, price: -1 })).status, 400);

  const other = await register();
  await call('PUT', '/me/vendor', other, { name: 'Lapak Lain', category: 'sate', description: '', phone: '' });
  assert.equal((await call('PUT', `/me/products/${made.data.id}`, other, item)).status, 404);
  assert.equal((await call('DELETE', `/me/products/${made.data.id}`, other)).status, 404);
  await call('DELETE', '/me', other);

  assert.equal((await call('PUT', `/me/products/${made.data.id}`, seller, { ...item, price: 17000 })).status, 200);
  const detail = await call('GET', `/vendors/${vendorId}`);
  assert.equal(detail.data.products[0].price, 17000);
  assert.equal(detail.data.priceFrom, 17000);
});

test('satu orang satu nilai, dan tidak bisa menilai lapak sendiri', async () => {
  assert.equal((await call('PUT', `/vendors/${vendorId}/rating`, buyer, { stars: 2 })).status, 204);
  assert.equal((await call('PUT', `/vendors/${vendorId}/rating`, buyer, { stars: 5 })).status, 204);
  assert.equal((await call('PUT', `/vendors/${vendorId}/rating`, seller, { stars: 5 })).status, 403);
  assert.equal((await call('PUT', `/vendors/${vendorId}/rating`, '', { stars: 5 })).status, 401);
  const { data } = await call('GET', `/vendors/${vendorId}`, buyer);
  assert.deepEqual([data.rating, data.ratingCount, data.myStars], [5, 1, 5]);
});

test('posisi pedagang sampai ke pembeli, lalu hilang saat berhenti', async () => {
  const viewer = open();
  const phone = open();
  await Promise.all([viewer.until((m) => m.type === 'snapshot'), phone.until((m) => m.type === 'snapshot')]);

  // Tanpa menunggu "ready": server harus memproses berurutan.
  phone.send({ type: 'auth', token: seller });
  phone.send({ type: 'position', lat: -6.2, lng: 106.8 });
  const update = await viewer.until((m) => m.type === 'positions' && m.positions.some((p: any) => p.vendorId === vendorId));
  assert.equal(update.positions.find((p: any) => p.vendorId === vendorId).lat, -6.2);
  assert.equal((await call('GET', `/vendors/${vendorId}`)).data.position.lng, 106.8);

  phone.send({ type: 'stop' });
  await viewer.until((m) => m.type === 'offline' && m.vendorId === vendorId);
  assert.equal((await call('GET', `/vendors/${vendorId}`)).data.position, null);
  viewer.socket.close();
  phone.socket.close();
});

test('pembeli tidak bisa mengirim posisi', async () => {
  const fake = open();
  await fake.until((m) => m.type === 'snapshot');
  fake.send({ type: 'auth', token: buyer });
  await fake.until((m) => m.type === 'denied');
  fake.send({ type: 'position', lat: 1, lng: 1 });
  fake.send('bukan objek');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.ok(!fake.messages.some((m) => m.positions?.some((p: any) => p.lat === 1)));
  fake.socket.close();
});
