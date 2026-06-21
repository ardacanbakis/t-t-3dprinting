// Admin authentication: login, logout, current user, change password.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db.js';
import {
  COOKIE_NAME,
  hashPassword,
  requireAdmin,
  signToken,
  verifyPassword,
} from '../lib/auth.js';

export async function adminAuthRoutes(app: FastifyInstance) {
  app.post('/admin/api/login', async (req, reply) => {
    const schema = z.object({ email: z.string().email(), password: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid input' });

    const admin = await prisma.admin.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (!admin || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
      return reply.code(401).send({ error: 'Geçersiz e-posta veya şifre / Invalid email or password' });
    }
    const token = signToken(admin.id);
    reply.setCookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return { ok: true, admin: { id: admin.id, email: admin.email, name: admin.name } };
  });

  app.post('/admin/api/logout', async (_req, reply) => {
    reply.clearCookie(COOKIE_NAME, { path: '/' });
    return { ok: true };
  });

  app.get('/admin/api/me', { preHandler: requireAdmin }, async (req) => {
    const admin = (req as any).admin;
    return { id: admin.id, email: admin.email, name: admin.name };
  });

  app.post('/admin/api/change-password', { preHandler: requireAdmin }, async (req, reply) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Yeni şifre en az 8 karakter / New password min 8 chars' });

    const admin = (req as any).admin;
    if (!(await verifyPassword(parsed.data.currentPassword, admin.passwordHash))) {
      return reply.code(401).send({ error: 'Mevcut şifre yanlış / Current password is wrong' });
    }
    await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    });
    return { ok: true };
  });
}
