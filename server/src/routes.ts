import type { FastifyInstance, FastifyRequest } from 'fastify';
import { createSession, deleteSession, hashPassword, userIdFromToken, verifyPassword } from './auth.ts';
import { pool } from './db.ts';
import { announceChange, goOffline, positionOf } from './live.ts';

export const CATEGORIES = [
  'bakso', 'nasgor', 'sate', 'siomay', 'sayur', 'roti', 'putu', 'eskrim', 'jamu', 'kopi', 'tahu', 'lainnya',
];

const fail = (statusCode: number, message: string) => Object.assign(new Error(message), { statusCode });
const bearer = (request: FastifyRequest) => request.headers.authorization?.replace(/^Bearer /, '') ?? '';

async function requireUser(request: FastifyRequest) {
  const userId = await userIdFromToken(bearer(request));
  if (!userId) throw fail(401, 'Masuk dulu untuk melanjutkan.');
  return userId;
}

async function requireVendor(request: FastifyRequest) {
  const { rows } = await pool.query('SELECT id FROM vendors WHERE user_id = $1', [await requireUser(request)]);
  if (!rows[0]) throw fail(403, 'Buka lapak dulu sebelum mengatur menu.');
  return rows[0].id as string;
}

const VENDOR_SELECT = `
  SELECT v.id, v.name, v.category, v.description, v.phone,
    (SELECT round(avg(stars), 1)::float8 FROM ratings r WHERE r.vendor_id = v.id) AS rating,
    (SELECT count(*)::int FROM ratings r WHERE r.vendor_id = v.id) AS "ratingCount",
    (SELECT min(price) FROM products p WHERE p.vendor_id = v.id AND p.available) AS "priceFrom",
    coalesce((SELECT array_agg(p.name ORDER BY p.created_at) FROM products p WHERE p.vendor_id = v.id), '{}') AS "productNames"
  FROM vendors v`;

const withPosition = <T extends { id: string }>(vendor: T) => ({ ...vendor, position: positionOf(vendor.id) });

async function getMe(userId: string) {
  const user = (await pool.query('SELECT id, email, name FROM users WHERE id = $1', [userId])).rows[0];
  const vendor = (await pool.query('SELECT id FROM vendors WHERE user_id = $1', [userId])).rows[0];
  return { ...user, vendorId: vendor?.id ?? null };
}

const text = (min: number, max: number) => ({ type: 'string', minLength: min, maxLength: max });
const body = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  schema: { body: { type: 'object', additionalProperties: false, required, properties } },
});
const uuidParam = { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } };
const credentials = {
  ...body({ email: { ...text(5, 200), format: 'email' }, password: text(8, 200) }),
  config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
};
const productFields = {
  name: { ...text(1, 60), pattern: '\\S' },
  description: text(0, 200),
  price: { type: 'integer', minimum: 0, maximum: 10_000_000 },
  available: { type: 'boolean' },
};

type Credentials = { Body: { email: string; password: string } };
type Id = { Params: { id: string } };
type ProductBody = { Body: { name: string; description: string; price: number; available: boolean } };

export async function routes(app: FastifyInstance) {
  app.get('/health', async () => {
    await pool.query('SELECT 1');
    return { ok: true };
  });

  app.post<Credentials>('/auth/register', credentials, async (request, reply) => {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
      [request.body.email.toLowerCase(), await hashPassword(request.body.password)],
    );
    if (!rows[0]) throw fail(409, 'Email ini sudah terdaftar. Coba masuk.');
    reply.code(201);
    return { token: await createSession(rows[0].id), user: await getMe(rows[0].id) };
  });

  app.post<Credentials>('/auth/login', credentials, async (request) => {
    const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', [
      request.body.email.toLowerCase(),
    ]);
    if (!rows[0] || !(await verifyPassword(request.body.password, rows[0].password_hash)))
      throw fail(401, 'Email atau kata sandi salah.');
    return { token: await createSession(rows[0].id), user: await getMe(rows[0].id) };
  });

  app.post('/auth/logout', async (request, reply) => {
    await deleteSession(bearer(request));
    return reply.code(204).send();
  });

  app.get('/me', async (request) => getMe(await requireUser(request)));

  app.patch<{ Body: { name: string } }>(
    '/me',
    body({ name: { ...text(1, 60), pattern: '\\S' } }),
    async (request) => {
      const userId = await requireUser(request);
      await pool.query('UPDATE users SET name = $2 WHERE id = $1', [userId, request.body.name.trim()]);
      return getMe(userId);
    },
  );

  app.delete('/me', async (request, reply) => {
    const userId = await requireUser(request);
    const { rows } = await pool.query('SELECT id FROM vendors WHERE user_id = $1', [userId]);
    if (rows[0]) await goOffline(rows[0].id);
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    if (rows[0]) announceChange();
    return reply.code(204).send();
  });

  app.put<{ Body: { name: string; category: string; description: string; phone: string } }>(
    '/me/vendor',
    body({
      name: { ...text(1, 60), pattern: '\\S' },
      category: { enum: CATEGORIES },
      description: text(0, 300),
      phone: { type: 'string', pattern: '^(\\+?[0-9]{8,15})?$' },
    }),
    async (request) => {
      const userId = await requireUser(request);
      const { name, category, description, phone } = request.body;
      await pool.query(
        `INSERT INTO vendors (user_id, name, category, description, phone) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id) DO UPDATE SET name = $2, category = $3, description = $4, phone = $5`,
        [userId, name.trim(), category, description.trim(), phone],
      );
      announceChange();
      return getMe(userId);
    },
  );

  app.get('/vendors', async () => {
    const { rows } = await pool.query(`${VENDOR_SELECT} ORDER BY v.name`);
    return rows.map(withPosition);
  });

  app.get<Id>('/vendors/:id', { schema: { params: uuidParam } }, async (request) => {
    const { rows } = await pool.query(`${VENDOR_SELECT} WHERE v.id = $1`, [request.params.id]);
    if (!rows[0]) throw fail(404, 'Pedagang ini sudah tidak ada.');
    const products = await pool.query(
      'SELECT id, name, description, price, available FROM products WHERE vendor_id = $1 ORDER BY created_at',
      [request.params.id],
    );
    const userId = await userIdFromToken(bearer(request));
    const mine = await pool.query('SELECT stars FROM ratings WHERE vendor_id = $1 AND user_id = $2', [
      request.params.id,
      userId,
    ]);
    return { ...withPosition(rows[0]), products: products.rows, myStars: mine.rows[0]?.stars ?? null };
  });

  app.put<Id & { Body: { stars: number } }>(
    '/vendors/:id/rating',
    {
      schema: {
        params: uuidParam,
        ...body({ stars: { type: 'integer', minimum: 1, maximum: 5 } }).schema,
      },
    },
    async (request, reply) => {
      const userId = await requireUser(request);
      const { rows } = await pool.query('SELECT user_id FROM vendors WHERE id = $1', [request.params.id]);
      if (!rows[0]) throw fail(404, 'Pedagang ini sudah tidak ada.');
      if (rows[0].user_id === userId) throw fail(403, 'Kamu tidak bisa menilai lapak sendiri.');
      await pool.query(
        `INSERT INTO ratings (vendor_id, user_id, stars) VALUES ($1, $2, $3)
         ON CONFLICT (vendor_id, user_id) DO UPDATE SET stars = $3`,
        [request.params.id, userId, request.body.stars],
      );
      announceChange();
      return reply.code(204).send();
    },
  );

  app.post<ProductBody>('/me/products', body(productFields), async (request, reply) => {
    const vendorId = await requireVendor(request);
    const { name, description, price, available } = request.body;
    const { rows } = await pool.query(
      `INSERT INTO products (vendor_id, name, description, price, available) VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, description, price, available`,
      [vendorId, name.trim(), description.trim(), price, available],
    );
    announceChange();
    reply.code(201);
    return rows[0];
  });

  app.put<Id & ProductBody>(
    '/me/products/:id',
    { schema: { params: uuidParam, ...body(productFields).schema } },
    async (request) => {
      const vendorId = await requireVendor(request);
      const { name, description, price, available } = request.body;
      const { rows } = await pool.query(
        `UPDATE products SET name = $3, description = $4, price = $5, available = $6
         WHERE id = $1 AND vendor_id = $2 RETURNING id, name, description, price, available`,
        [request.params.id, vendorId, name.trim(), description.trim(), price, available],
      );
      if (!rows[0]) throw fail(404, 'Menu ini sudah tidak ada.');
      announceChange();
      return rows[0];
    },
  );

  app.delete<Id>('/me/products/:id', { schema: { params: uuidParam } }, async (request, reply) => {
    const vendorId = await requireVendor(request);
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1 AND vendor_id = $2', [
      request.params.id,
      vendorId,
    ]);
    if (!rowCount) throw fail(404, 'Menu ini sudah tidak ada.');
    announceChange();
    return reply.code(204).send();
  });
}
