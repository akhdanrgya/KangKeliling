import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyError } from 'fastify';
import { migrate } from './db.ts';
import { startDemo } from './demo.ts';
import { connect, startLive } from './live.ts';
import { routes } from './routes.ts';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'warn' } });

app.setErrorHandler((error: FastifyError, _request, reply) => {
  if (error.validation) return reply.code(400).send({ message: 'Ada isian yang belum benar. Periksa lagi.' });
  const status = error.statusCode ?? 500;
  if (status === 429) return reply.code(429).send({ message: 'Terlalu sering mencoba. Tunggu satu menit.' });
  if (status >= 500) app.log.error(error);
  return reply.code(status).send({ message: status >= 500 ? 'Server bermasalah. Coba lagi.' : error.message });
});

// Autentikasi memakai header Bearer, bukan cookie, jadi origin bebas aman di sini.
await app.register(cors, { origin: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
await app.register(rateLimit, { global: false });
await app.register(websocket, { options: { maxPayload: 4096 } });
await app.register(routes);
await app.register(async (scope) => {
  scope.get('/live', { websocket: true }, (socket) => connect(socket));
});

await migrate();
await startLive((error) => app.log.error(error));
if (process.env.DEMO === '1') await startDemo();
await app.listen({ host: '0.0.0.0', port: 4000 });
console.log('KangKeliling API siap di port 4000');

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(0));
