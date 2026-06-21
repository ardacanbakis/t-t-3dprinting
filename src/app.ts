import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { publicRoutes } from './modules/public.js';
import { adminAuthRoutes } from './modules/admin-auth.js';
import { adminApiRoutes } from './modules/admin-api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function buildApp() {
  const app = Fastify({ logger: true, bodyLimit: 20 * 1024 * 1024 });

  await app.register(cors, {
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
    credentials: true,
  });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 15 * 1024 * 1024, files: 12 } });

  // Serve uploaded images at /uploads (disk mode).
  await app.register(fastifyStatic, {
    root: path.resolve(config.uploads.dir),
    prefix: '/uploads/',
    decorateReply: false,
  });

  // Serve the admin CMS static assets at /admin.
  await app.register(fastifyStatic, {
    root: path.resolve(__dirname, '..', 'admin'),
    prefix: '/admin/',
    decorateReply: false,
  });

  app.get('/health', async () => ({ ok: true }));

  await app.register(publicRoutes);
  await app.register(adminAuthRoutes);
  await app.register(adminApiRoutes);

  return app;
}
